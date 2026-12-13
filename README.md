# MetricsPulse

API observability, latency analytics, anomaly detection, and incident management platform built with Node.js, Express, PostgreSQL, and React.

**Live App**: https://metricspulse-blond.vercel.app  
**Backend API**: https://metricspulse-api.vercel.app

---

## Overview

MetricsPulse ingests HTTP telemetry (`method`, `endpoint`, `status_code`, `response_time_ms`, `environment`) from backend services via project-scoped API keys, computes real-time latency percentiles and error rates in PostgreSQL, detects statistical regressions against rolling baselines, and manages incidents through acknowledgement, resolution, and root-cause analysis.

```
External Services ──(POST /api/v1/ingest, Bearer mp_live_...)──▶ Express API ──▶ PostgreSQL
                                                                      │
React Dashboard ◀────────────(JWT Auth / REST API)────────────────────┘
                                                                      │
                                                          Gemini 2.5 Flash (optional)
```

---

## Features

- **Project Multi-Tenancy**: User-isolated workspaces enforced at the SQL layer (`WHERE id = $1 AND user_id = $2`).
- **API Key Authentication**: Generates `mp_live_<hex>` tokens; displays raw keys once and stores only SHA-256 hashes with `last_used_at` tracking and revocation support.
- **Event Ingestion & Filtering**: Validates `camelCase` and `snake_case` payloads, supports environment tagging, and provides searchable, paginated event logs.
- **PostgreSQL Analytics Engine**: Computes `P50`, `P95`, and `P99` response times natively via `PERCENTILE_CONT`, along with environment breakdowns and adaptive timeseries bucketing (`minute`, `hour`, `day`).
- **Anomaly Detection & Alert Rules**:
  - Background monitor (60s interval in long-running server mode) and on-demand scans compare the last 15 minutes against a 24-hour rolling baseline for P95 latency spikes, error surges, and traffic spikes.
  - Configurable per-project alert rules (`error_rate`, `p95_latency`) with enable/pause controls and duplicate incident suppression.
- **Incident Lifecycle & AI Investigation**:
  - Tracks incidents through `open` → `acknowledged` → `resolved` with immutable telemetry snapshots.
  - Generates structured postmortems and answers natural-language analytics queries (`Ask MetricsPulse`) via whitelisted read-only SQL operations, with an automatic deterministic fallback when `GEMINI_API_KEY` is omitted.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend** | Node.js 22, Express 5, PostgreSQL (`pg`), Argon2, JWT, `@google/genai` |
| **Frontend** | React 19, Vite, Tailwind CSS v4, Recharts, Axios |

---

## Project Structure

```
MetricsPulse/
├── backend/
│   ├── migrations/        # SQL migration history
│   ├── src/
│   │   ├── config/        # PostgreSQL pool & idempotent schema initializer (initDb.js)
│   │   ├── controllers/   # HTTP request/response handlers
│   │   ├── middleware/    # JWT user auth & SHA-256 API key auth
│   │   ├── repositories/  # Parameterized PostgreSQL queries
│   │   ├── routes/        # Express route definitions
│   │   ├── services/      # Analytics, anomaly detection, alerts, AI investigation
│   │   ├── utils/         # Hashing, JWT, project access helper
│   │   ├── validators/    # Ingestion payload validation
│   │   ├── app.js         # Express app & lazy serverless DB initialization
│   │   ├── index.js       # Vercel Express serverless entrypoint
│   │   └── server.js      # Local / Render HTTP server & 60s monitoring loop
│   └── tests/             # End-to-end integration suite (37 tests)
├── frontend/
│   ├── src/
│   │   ├── components/    # AppLayout, CreateProjectModal, AI drawer & modal
│   │   ├── context/       # AuthContext & ProjectContext
│   │   ├── pages/         # Dashboard, Endpoints, Events, Incidents, ApiKeys, Settings
│   │   └── services/      # Axios client & ingest URL helpers
│   └── vercel.json        # SPA rewrite configuration
├── examples/              # Sample event generator script
└── render.yaml            # Render Blueprint (Web Service + PostgreSQL)
```

---

## Local Development

### Prerequisites
- Node.js 20+
- PostgreSQL 15+

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
# Configure DATABASE_URL and JWT_SECRET in .env
npm run db:init
npm test
npm run dev
```

The API server listens on `http://localhost:5000`.

### 2. Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The dashboard runs on `http://localhost:5173`.

---

## Telemetry Ingestion

Send request metrics from any service using a project API key:

```bash
curl -X POST https://metricspulse-api.vercel.app/api/v1/ingest \
  -H "Authorization: Bearer mp_live_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "endpoint": "/api/v1/checkout",
    "method": "POST",
    "statusCode": 200,
    "responseTime": 145,
    "environment": "production"
  }'
```

### Express Middleware Example

```javascript
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    fetch("https://metricspulse-api.vercel.app/api/v1/ingest", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.METRICSPULSE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        endpoint: req.route?.path || req.path,
        method: req.method,
        statusCode: res.statusCode,
        responseTime: Date.now() - start,
        environment: process.env.NODE_ENV || "production",
      }),
    }).catch(console.error);
  });
  next();
});
```

---

## Deployment

### Vercel (Frontend + Backend)
- **Backend (`metricspulse-api`)**: Deployed from `backend/` using Vercel's Express preset (`src/index.js`). Required environment variables: `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, and optionally `GEMINI_API_KEY`. Schema tables are created automatically on the first request via `initDb()`.
- **Frontend (`metricspulse`)**: Deployed from `frontend/` (`vite` + `frontend/vercel.json` SPA rewrites) with `VITE_API_URL` pointing to the backend `/api` base URL.

### Render (Alternative Backend + PostgreSQL)
`render.yaml` defines both a managed PostgreSQL instance (`metricspulse-db`) and a Node web service (`metricspulse-api`) running `src/server.js` (including the 60-second background monitoring loop). Connect the repository via **New → Blueprint** and set `FRONTEND_URL` (and optionally `GEMINI_API_KEY`).
