# MetricsPulse — Codebase Audit

**Audit Date**: November 2, 2026  
**Auditor**: Antigravity (Senior Backend & AI Engineer)  
**Repository**: `D:\MetricsPulse`

---

## 1. Executive Summary

MetricsPulse is an API monitoring, performance analytics, and AI-powered incident investigation platform. A thorough inspection of the repository was conducted across all files, configuration, database schema, and live runtime data in PostgreSQL.

### Key Takeaways:
- **Backend Foundation**: The backend has a well-structured **layered architecture** (`routes` -> `controllers` -> `services` -> `repositories`) using Node.js, Express, PostgreSQL (`pg`), Argon2, and JWT.
- **Database Status**: The PostgreSQL database (`metricspulse`) is live and operational with 6 existing tables (`users`, `projects`, `api_keys`, `api_events`, `alerts`, `incidents`) containing real test data.
- **Backend Strengths**: Authentication (registration, login), project creation/listing, API key generation (SHA-256 hashing), event ingestion validation and persistence, and SQL-level analytics aggregations (percentiles, group by) are already implemented.
- **Backend Gaps & Bugs**:
  - Missing CORS middleware (blocks frontend requests).
  - Analytics and Event read endpoints are protected only with `authenticateApiKey` instead of supporting user JWT authentication with project ownership verification. The frontend dashboard cannot query analytics or events with user credentials.
  - Project management is missing Update, Delete, and environment configurations.
  - API Key management is missing Key Listing (masked), Key Revocation, and tracking `last_used_at`.
  - Ingestion does not update `last_used_at` on the API key or support camelCase request payloads.
  - Top-level `runMonitoringCycle()` in `app.js` executes immediately upon import, interfering with testing and isolated process runs.
  - AI modules (Investigation, NL Analytics, Summaries) are not yet implemented.
- **Frontend Status**: The frontend is a clean Vite + React 19 starter with dependencies (`axios`, `lucide-react`, `react-router-dom`, `recharts`) already in `package.json`, but no product pages or dashboard components have been implemented yet.
- **Testing Status**: Zero test suites exist in the repository.

---

## 2. Current Technology Stack

| Layer | Technology | Version | Notes |
|---|---|---|---|
| **Backend Runtime** | Node.js | v22.17.0 | Located via NVM |
| **Backend Framework**| Express.js | v5.2.1 | Fast, modern Express 5 |
| **Database** | PostgreSQL | v18.0 | Local instance on port 5432 |
| **DB Client** | `pg` (node-postgres) | v8.23.0 | Direct SQL queries via connection pool |
| **Password Hashing** | Argon2 | v0.45.1 | Secure password hashing algorithm |
| **Token Auth** | `jsonwebtoken` | v9.0.3 | HMAC SHA-256 JWTs with 7d expiration |
| **Environment** | `dotenv` | v17.4.2 | Loaded in `server.js` |
| **Dev Tooling** | `nodemon` | v3.1.14 | Auto-restart for server |
| **Frontend Framework**| React | v19.3.1 | Core UI library |
| **Frontend Bundler** | Vite | v8.3.4 | Fast ESM development & build |
| **Frontend Routing** | React Router DOM | v7.18.4 | Client-side routing |
| **Frontend HTTP** | Axios | v1.20.0 | API calls |
| **Frontend Icons** | Lucide React | v1.60.0 | Icon set |
| **Frontend Charts** | Recharts | v3.10.1 | Data visualization |

---

## 3. Existing Folder Structure

```
MetricsPulse/
├── backend/
│   ├── migrations/
│   │   ├── 001_create_users.sql
│   │   ├── 002_create_api_events.sql
│   │   ├── 007_create_alerts
│   │   └── 008_create_incidents
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js
│   │   ├── controllers/
│   │   │   ├── alerts.controller.js
│   │   │   ├── analytics.controller.js
│   │   │   ├── apiKey.controller.js
│   │   │   ├── auth.controller.js
│   │   │   ├── event.controller.js
│   │   │   ├── incidents.controller.js
│   │   │   ├── ingest.controller.js
│   │   │   └── project.controller.js
│   │   ├── middleware/
│   │   │   ├── apiKey.middleware.js
│   │   │   └── auth.middleware.js
│   │   ├── repositories/
│   │   │   ├── alerts.repository.js
│   │   │   ├── analytics.repository.js
│   │   │   ├── apiKey.repository.js
│   │   │   ├── event.repository.js
│   │   │   ├── incidents.repository.js
│   │   │   ├── project.repository.js
│   │   │   └── user.repository.js
│   │   ├── routes/
│   │   │   ├── alerts.routes.js
│   │   │   ├── analytics.routes.js
│   │   │   ├── apiKey.routes.js
│   │   │   ├── auth.routes.js
│   │   │   ├── event.routes.js
│   │   │   ├── incidents.route.js
│   │   │   ├── ingest.routes.js
│   │   │   └── project.routes.js
│   │   ├── services/
│   │   │   ├── alert-evaluator.service.js
│   │   │   ├── alerts.service.js
│   │   │   ├── analytics.service.js
│   │   │   ├── apiKey.service.js
│   │   │   ├── auth.service.js
│   │   │   ├── event.service.js
│   │   │   ├── incidents.service.js
│   │   │   ├── ingest.service.js
│   │   │   ├── monitoring.service.js
│   │   │   └── project.service.js
│   │   ├── utils/
│   │   │   ├── apiKey.js
│   │   │   ├── jwt.js
│   │   │   └── password.js
│   │   ├── validators/
│   │   │   └── ingest.validator.js
│   │   ├── app.js
│   │   └── server.js
│   ├── .env
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── App.css
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── docs/
```

---

## 4. Current Application Architecture & Traces

### Authentication Flow
1. **Registration**: `POST /api/auth/register` accepts `{ name, email, password }`. Checks if email exists in `user.repository`. Hashes password with `argon2.hash`. Inserts into `users` table. Returns sanitized user `{ id, name, email, created_at }`.
2. **Login**: `POST /api/auth/login` accepts `{ email, password }`. Fetches user by email. Verifies hash with `argon2.verify`. Issues signed JWT with `{ userId }` valid for 7 days.
3. **Verification**: `authenticateUser` middleware parses `Authorization: Bearer <token>`, verifies signature with `jwt.verify`, attaches decoded payload to `req.user`.
4. **Current User**: `GET /api/auth/me` returns `{ userId }` (incomplete, needs user profile details).

### Project Flow
1. **Creation**: `POST /api/projects` requires user JWT. Inserts `(user_id, name, description)`. Returns project.
2. **List**: `GET /api/projects` fetches projects where `user_id = req.user.userId`.
3. **Get Single**: `GET /api/projects/:projectId` queries by `id` AND `user_id`, preventing cross-tenant access.

### API Key Flow
1. **Generation**: `POST /api/projects/:projectId/keys` validates project ownership. Generates a secure random 32-byte hex token prefixed with `mp_live_`. Hashes it using SHA-256 (`hashApiKey`). Inserts record into `api_keys` with `key_hash`. Returns `{ apiKey: { id, project_id, name, created_at, ... }, key: rawKey }`. The raw key is shown only on creation.
2. **Authentication**: `authenticateApiKey` middleware reads `Authorization: Bearer <key>`, hashes key with SHA-256, queries `api_keys WHERE key_hash = $1 AND revoked_at IS NULL`. Attaches `req.apiKey` and `req.projectId`.

### Event Ingestion Flow
1. **Endpoint**: `POST /api/v1/ingest` protected by `authenticateApiKey`.
2. **Validation**: `validateIngestPayload` checks `method`, `endpoint`, `status_code` (100–599), `response_time_ms` (>= 0), `environment`, and optional `timestamp`.
3. **Persistence**: Inserts event into `api_events` table indexed by `(project_id, timestamp)`.

### Analytics Flow
1. Direct SQL aggregate queries using PostgreSQL's native statistics:
   - `COUNT(*)`, `AVG(response_time_ms)`, `COUNT(*) FILTER(...)`.
   - Latency percentiles via `PERCENTILE_CONT(0.50)`, `PERCENTILE_CONT(0.95)`, `PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY response_time_ms)`.
   - Grouping by `endpoint`, `date_trunc('hour', timestamp)`, and `environment`.
   - Date range filtering via `$from` and `$to` parameters.
2. **Limitation**: Currently mapped to routes requiring `authenticateApiKey`, which prevents the web frontend user from accessing project analytics directly with their JWT token.

### Alerts & Incidents Flow
1. Rule-based alerts stored in `alerts` table for `error_rate` and `p95_latency` over an interval window.
2. Background loop `runMonitoringCycle()` in `monitoring.service.js` polls enabled alerts every 60 seconds and creates or resolves open incidents.

---

## 5. Database Schema & Relationships

### `users`
- `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
- `name` VARCHAR(100) NOT NULL
- `email` VARCHAR(255) NOT NULL UNIQUE
- `password_hash` TEXT NOT NULL
- `created_at` TIMESTAMPTZ NOT NULL DEFAULT now()

### `projects`
- `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
- `user_id` UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE
- `name` VARCHAR NOT NULL
- `description` TEXT
- `created_at` TIMESTAMPTZ NOT NULL DEFAULT now()

### `api_keys`
- `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
- `project_id` UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE
- `key_hash` TEXT NOT NULL
- `name` VARCHAR NOT NULL
- `created_at` TIMESTAMPTZ NOT NULL DEFAULT now()
- `last_used_at` TIMESTAMPTZ
- `revoked_at` TIMESTAMPTZ

### `api_events`
- `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
- `project_id` UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE
- `timestamp` TIMESTAMPTZ NOT NULL DEFAULT now()
- `method` VARCHAR(10) NOT NULL
- `endpoint` TEXT NOT NULL
- `status_code` SMALLINT NOT NULL CHECK (status_code BETWEEN 100 AND 599)
- `response_time_ms` INTEGER NOT NULL CHECK (response_time_ms >= 0)
- `environment` VARCHAR(50) NOT NULL
- **Index**: `idx_api_events_project_timestamp ON api_events(project_id, timestamp)`

### `alerts`
- `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
- `project_id` UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE
- `name` VARCHAR(255) NOT NULL
- `type` alert_type ENUM ('error_rate', 'p95_latency')
- `threshold` NUMERIC NOT NULL CHECK (threshold > 0)
- `time_window` INTERVAL NOT NULL CHECK (time_window > '0 seconds')
- `enabled` BOOLEAN NOT NULL DEFAULT true

### `incidents`
- `id` UUID PRIMARY KEY DEFAULT gen_random_uuid()
- `project_id` UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE
- `alert_id` UUID NOT NULL REFERENCES alerts(id)
- `status` incident_status ENUM ('open', 'resolved') DEFAULT 'open'
- `started_at` TIMESTAMPTZ NOT NULL DEFAULT now()
- `resolved_at` TIMESTAMPTZ

---

## 6. Feature Audit Status

| Feature / Module | Status | Notes |
|---|---|---|
| **User Registration** | COMPLETE | Argon2 hashing, unique email check, clean response |
| **User Login** | COMPLETE | Argon2 verification, JWT token issuance |
| **User Me (`/api/auth/me`)** | PARTIAL | Only returns `userId`. Needs full user profile (name, email) |
| **Project Creation & Listing** | COMPLETE | Associated with `user_id`, sorted by `created_at DESC` |
| **Project Details** | COMPLETE | Project lookup verifies `user_id = req.user.userId` |
| **Project Update & Delete** | MISSING | No routes, controllers, or repositories implemented |
| **API Key Generation & Hashing** | COMPLETE | SHA-256 hash stored, raw `mp_live_...` returned once |
| **API Key Ingestion Auth** | COMPLETE | Validates active non-revoked hash |
| **API Key Listing (Masked)** | MISSING | Dashboard cannot view existing keys for a project |
| **API Key Revocation** | MISSING | No endpoint to mark `revoked_at` |
| **API Key `last_used_at`** | MISSING | Ingestion does not touch `last_used_at` timestamp |
| **Event Ingestion Endpoint** | COMPLETE | Validates payload, normalizes timestamp, stores event |
| **Ingestion Payload Flexibility** | PARTIAL | Strictly expects snake_case (`status_code`, `response_time_ms`) |
| **Ingestion Rate Limiting** | MISSING | No rate limiting middleware on `/ingest` |
| **Analytics Engine Queries** | COMPLETE | Summary, endpoints, timeseries, environments in SQL |
| **Analytics Auth & Routing** | BROKEN | Configured with `authenticateApiKey` instead of user JWT |
| **Events Query for Dashboard** | BROKEN | Configured with `authenticateApiKey` instead of user JWT |
| **Statistical Anomaly Detection** | MISSING | Only threshold-based alerts exist; statistical baselines missing |
| **Incident Management** | PARTIAL | Open/resolve alerts exist; missing acknowledgment, evidence snapshots |
| **AI Incident Investigation** | MISSING | Not implemented |
| **AI Natural Language Analytics** | MISSING | Not implemented |
| **AI Incident Summaries** | MISSING | Not implemented |
| **Frontend Dashboard UI** | MISSING | Default Vite template; no pages or components built |
| **Automated Tests** | MISSING | Zero tests implemented |

---

## 7. Security and Architectural Concerns

1. **Missing CORS Configuration**: The backend does not use `cors` middleware. All browser-initiated cross-origin requests from the React frontend (`http://localhost:5173`) will fail with CORS errors.
2. **CORS & Token Transport**: When frontend is hooked up, cookies or Authorization header must be safely handled.
3. **Analytics Route Exposure & Authorization**: Currently, analytics routes are bound to `/api/v1/analytics/*` with API key auth. For the web UI, they must be exposed under `/api/projects/:projectId/analytics/*` protected by `authenticateUser` with strict ownership verification.
4. **Interval in `app.js`**: `runMonitoringCycle()` and `setInterval` should be cleanly separated so importing `app.js` for unit tests does not spawn perpetual background intervals or unhandled promise rejections if the DB connection is mock/closed.
5. **Payload Limits & Rate Limiting**: Event ingestion lacks rate limiting, making it vulnerable to flood requests.

---

## 8. Summary of Reusable Assets

- All existing database tables (`users`, `projects`, `api_keys`, `api_events`, `alerts`, `incidents`) and data will be strictly preserved.
- All existing repositories (`user`, `project`, `apiKey`, `event`, `analytics`, `alerts`, `incidents`) have clean queries and can be extended directly without rewriting.
- All existing security utilities (`utils/password.js`, `utils/jwt.js`, `utils/apiKey.js`) are solid and standard.
- The React setup has all key libraries pre-installed (`react-router-dom`, `recharts`, `axios`, `lucide-react`).
