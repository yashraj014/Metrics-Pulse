# MetricsPulse — Implementation Roadmap

**Document Version**: 1.0.0  
**Target Architecture**: Modular Monolith (Express.js + React + PostgreSQL + AI)  
**Engineering Level**: Pragmatic Backend & AI Portfolio Project

---

## Roadmap Overview

```
Phase 1: Backend Foundation Stabilization & Route Corrections (IMMEDIATE)
  ├── 1.1 Add CORS & Body Size Limits
  ├── 1.2 Fix app.js / server.js monitoring loop separation
  ├── 1.3 Complete User Profile (/api/auth/me)
  ├── 1.4 Add Project Update & Delete with Ownership Check
  └── 1.5 Add API Key Listing, Revocation, and last_used_at Tracking

Phase 2: Ingestion & Analytics Project Scoping
  ├── 2.1 Dual-format Ingest Payload (support camelCase & snake_case)
  ├── 2.2 Ingestion Rate Limiting & Key Usage Update
  ├── 2.3 Expose Project-Scoped Analytics for Dashboard (User JWT)
  └── 2.4 Expose Project-Scoped Event Stream for Dashboard (User JWT)

Phase 3: Anomaly Detection & Enhanced Incident Management
  ├── 3.1 Statistical Anomaly Detection (Moving Average & Baseline Deviation)
  ├── 3.2 Incident Evidence Capture & Severity Classification
  └── 3.3 Incident Lifecycle: Acknowledge & Resolve Endpoints

Phase 4: AI Capabilities (Incident Investigation & Natural Language Analytics)
  ├── 4.1 AI Provider Integration Service (Gemini API with Structured JSON)
  ├── 4.2 AI Incident Investigation & Root Cause Hypotheses
  ├── 4.3 AI Incident Summaries (Generation & Caching)
  └── 4.4 Natural Language Analytics (NL -> Approved Query -> Grounded Response)

Phase 5: Frontend Dashboard & Developer SaaS UI
  ├── 5.1 Frontend Design System & Tailwind/CSS Setup
  ├── 5.2 Auth Pages (Login, Register, Session Context)
  ├── 5.3 Project Management & Project Selector UI
  ├── 5.4 Overview Dashboard (KPI Cards, Traffic & Latency Charts, Status Distribution)
  ├── 5.5 Endpoint Analytics View (Slowest, Top Hit, Error Breakdown)
  ├── 5.6 API Key Management UI (Generate, Reveal Once, Masked List, Revoke)
  ├── 5.7 Incidents & Anomaly Feed (Status Toggle, Evidence Viewer)
  ├── 5.8 AI Investigation Modal & Interactive AI Incident Copilot
  └── 5.9 Natural Language Query Bar ("Ask MetricsPulse")

Phase 6: Integration, Testing & Verification
  ├── 6.1 Backend Integration & Unit Tests (Auth, Projects, Keys, Ingest, Analytics)
  ├── 6.2 External Ingestion SDK / Script Example
  └── 6.3 End-to-End Acceptance Verification
```

---

## Detailed Feature Implementation Plans

### Phase 1: Backend Foundation Stabilization & Route Corrections

#### 1.1 Add CORS & Body Size Limits
- **Status**: BROKEN (CORS missing)
- **Files**: `backend/package.json`, `backend/src/app.js`
- **Dependencies**: `cors` package
- **Approach**: Install `cors`, configure `app.use(cors({ origin: 'http://localhost:5173', credentials: true }))`. Configure `express.json({ limit: '1mb' })`.
- **Testing**: Curl request with `Origin: http://localhost:5173` returns appropriate CORS headers.

#### 1.2 Separation of Server Startup & Monitoring Loop
- **Status**: BROKEN (Immediate execution in `app.js` breaks isolation and test runners)
- **Files**: `backend/src/app.js`, `backend/src/server.js`
- **Approach**: Move `runMonitoringCycle()` and `setInterval` from `app.js` into `server.js` (or behind a non-test runtime check).
- **Testing**: Require `app.js` in a test script without launching intervals or lingering handles.

#### 1.3 Complete User Profile Endpoint (`/api/auth/me`)
- **Status**: PARTIAL (Only returns `{ userId }`)
- **Files**: `backend/src/repositories/user.repository.js`, `backend/src/controllers/auth.controller.js`
- **Approach**: Add `findUserById(userId)` query in `user.repository.js` returning `id, name, email, created_at`. Update `getCurrentUser` controller.
- **Testing**: `GET /api/auth/me` with Bearer JWT returns `{ user: { id, name, email, created_at } }`.

#### 1.4 Project Update & Delete
- **Status**: MISSING
- **Files**: `backend/src/repositories/project.repository.js`, `backend/src/services/project.service.js`, `backend/src/controllers/project.controller.js`, `backend/src/routes/project.routes.js`
- **Approach**:
  - `updateProject(projectId, userId, { name, description })`: updates row if user owns project.
  - `deleteProject(projectId, userId)`: deletes project (cascades to api_keys, api_events, alerts, incidents).
- **Testing**: Verify ownership check prevents User B from deleting or modifying User A's project.

#### 1.5 API Key Management Completion (List, Revoke, Touch)
- **Status**: PARTIAL
- **Files**: `backend/src/repositories/apiKey.repository.js`, `backend/src/services/apiKey.service.js`, `backend/src/controllers/apiKey.controller.js`, `backend/src/routes/apiKey.routes.js`
- **Approach**:
  - Add `getApiKeysByProjectId(projectId, userId)`: returns list with masked prefix/suffix, `created_at`, `last_used_at`, `revoked_at`.
  - Add `revokeApiKey(projectId, keyId, userId)`: sets `revoked_at = NOW()`.
  - Add `updateLastUsed(keyId)` in `apiKey.repository.js`: updates `last_used_at = NOW()`.
- **Testing**: Generate key -> view in list -> revoke key -> ensure subsequent ingestion with that key returns 401.

---

### Phase 2: Ingestion & Analytics Project Scoping

#### 2.1 Ingest Flexibility & Rate Limiting
- **Status**: PARTIAL
- **Files**: `backend/src/validators/ingest.validator.js`, `backend/src/services/ingest.service.js`, `backend/src/middleware/rateLimiter.middleware.js`
- **Approach**:
  - Accept both `statusCode` / `status_code` and `responseTime` / `response_time_ms`.
  - Touch `last_used_at` asynchronously on successful authentication.
  - Simple in-memory token-bucket / window rate limiter middleware (e.g. 100 requests per minute per API key) to protect against floods.
- **Testing**: Send payload with camelCase properties, assert 201. Verify `last_used_at` updated in database.

#### 2.2 Expose Project-Scoped Analytics for Dashboard
- **Status**: BROKEN (Currently requires API key instead of User JWT)
- **Files**: `backend/src/routes/project.routes.js`, `backend/src/controllers/analytics.controller.js`
- **Approach**:
  - Add user-authenticated routes under `/api/projects/:projectId/analytics/`:
    - `GET /api/projects/:projectId/analytics/summary`
    - `GET /api/projects/:projectId/analytics/endpoints`
    - `GET /api/projects/:projectId/analytics/timeseries`
    - `GET /api/projects/:projectId/analytics/environments`
    - `GET /api/projects/:projectId/events` (paginated events table)
  - Verify `req.user.userId` owns the project before returning analytics data.
  - Retain the `/api/v1/analytics/*` with API key auth for programmatic integrations.
- **Testing**: Call with User JWT and valid project ID; assert 200 with calculated metrics. Call with non-owned project ID; assert 404 or 403.

---

### Phase 3: Anomaly Detection & Incident Management

#### 3.1 Statistical Anomaly Detection
- **Status**: MISSING
- **Files**: `backend/src/services/anomaly-detector.service.js`, `backend/src/repositories/analytics.repository.js`
- **Approach**:
  - Compare the last 15-minute observed metrics against a historical 24-hour / 7-day rolling baseline for each endpoint (or project-wide).
  - Detect latency spikes (> 2.5x baseline P95 latency with minimum sample size >= 10).
  - Detect error rate surges (> 15% increase over baseline).
  - Return structured evidence object: `{ metric, endpoint, baseline, observed, severity, detectedAt }`.
- **Testing**: Feed synthetic spike data into a test project; verify anomaly evaluator identifies high severity and generates structured evidence.

#### 3.2 Enhanced Incident Management
- **Status**: PARTIAL
- **Files**: `backend/src/repositories/incidents.repository.js`, `backend/src/services/incidents.service.js`, `backend/src/controllers/incidents.controller.js`
- **Approach**:
  - Add `acknowledged` status to incident lifecycle (`open` -> `acknowledged` -> `resolved`).
  - Store evidence / snapshot JSON with incident record so historical incident data is preserved even after metrics normalize.
  - Prevent duplicate open incidents for the same ongoing condition.
- **Testing**: Create anomaly -> incident opens -> acknowledge -> resolve -> verify status transitions.

---

### Phase 4: AI Capabilities (Grounded & Controlled)

#### 4.1 AI Provider Integration Service
- **Status**: MISSING
- **Files**: `backend/src/services/ai.service.js`, `backend/src/config/ai.js`
- **Approach**:
  - Secure integration using Gemini API with JSON output mode.
  - Strict system prompt enforcing evidence-based reasoning, preventing hallucinations, and mandating explicit uncertainty disclaimers.
  - Fallback / error handling if AI service is unreachable.
- **Testing**: Mock LLM response & test live call with structured verification.

#### 4.2 AI Incident Investigation & Summaries
- **Status**: MISSING
- **Files**: `backend/src/services/incident-investigation.service.js`, `backend/src/controllers/incidents.controller.js`, `backend/src/routes/incidents.route.js`
- **Approach**:
  - Endpoint: `POST /api/projects/:projectId/incidents/:incidentId/investigate`.
  - Gather actual incident metrics: baseline, observed, error codes distribution, affected endpoints, timeline.
  - Send structured evidence to AI prompt.
  - Return JSON: `{ summary, whatHappened, whenHappened, affectedEndpoints, metricChanges, hypotheses, investigationSteps, remediation }`.
- **Testing**: Trigger investigation on an active incident; verify all response fields are grounded in actual incident evidence.

#### 4.3 Natural Language Analytics ("Ask MetricsPulse")
- **Status**: MISSING
- **Files**: `backend/src/services/nl-analytics.service.js`, `backend/src/controllers/nl-analytics.controller.js`, `backend/src/routes/project.routes.js`
- **Approach**:
  - Two-step grounded pipeline:
    1. Intent Extraction: Map user query ("What was our slowest endpoint today?") to predefined operations (`get_slowest_endpoints`, `get_traffic_summary`, `get_error_spike`, `compare_ranges`) with sanitized date parameters.
    2. Execution: Execute verified backend analytics query with project ownership check.
    3. Explanation: Pass real database result back to LLM for concise natural language explanation and supporting chart data.
  - **Zero SQL injection risk**: LLM never writes or executes arbitrary SQL queries.
- **Testing**: Test common natural language questions; verify valid grounded metrics and query boundaries.

---

### Phase 5: Frontend Dashboard & Developer SaaS UI

#### 5.1 Design System & Theme
- **Files**: `frontend/src/index.css`, `frontend/src/components/common/*`
- **Approach**: Clean dark-mode developer UI (Inter font, neutral slate/zinc palette, emerald/amber/rose status badges, crisp border lines).

#### 5.2 Pages & Flow
1. **Auth Pages**: Login (`/login`), Register (`/register`).
2. **Dashboard Overview**: KPI cards (Total Requests, Avg Latency, P95 Latency, Error Rate), Traffic Chart, Latency Chart, Status Breakdown, Quick Incident Alert Banner.
3. **Project Management**: Switch active project from sidebar/topbar; create project modal; project settings (rename, delete).
4. **API Key Management**: Create key with one-time copy modal; view active and revoked keys; revoke button with confirmation.
5. **Endpoints Analytics**: Sortable table of all endpoints (calls, error %, avg response, p95 response); endpoint detail drilldown.
6. **Incidents & Anomalies**: Incident list with status filter (Open, Acknowledged, Resolved); incident detail drawer; "Investigate with AI" button.
7. **AI Investigation View**: Incident analysis card displaying Evidence vs. Hypotheses, suggested CLI/log commands, and action items.
8. **Natural Language Analytics ("Ask AI")**: Search-like prompt interface allowing users to ask questions in plain English and view interactive chart results.

---

### Phase 6: Testing & Verification

- Integration tests for all core flows.
- External ingestion script (`demo-app/client.js`) demonstrating real-world usage.
- Acceptance criteria validation.
