# MetricsPulse — API Observability & AI Incident Vault

MetricsPulse is a full-stack API monitoring, statistical anomaly detection, and incident postmortem platform built with **Node.js + Express**, **PostgreSQL**, **React 19**, and **Gemini AI** (with a deterministic fallback when no AI key is configured).

---

## How It Works (Interview Walkthrough)

If you are explaining MetricsPulse in a technical interview, you can break it down into **five clear steps**:

1. **Layered Backend (`routes -> controllers -> services -> repositories`)**:
   - **Routes** map HTTP paths and attach auth middleware (`authenticateUser` for dashboard JWTs, `authenticateApiKey` for external ingestion).
   - **Controllers** parse request params/query/body and return HTTP status codes.
   - **Services** hold business rules (date validation, statistical anomaly detection, AI prompt grounding).
   - **Repositories** run parameterized PostgreSQL queries (`$1, $2, ...`) to prevent SQL injection.

2. **Two Separate Auth Paths**:
   - **Dashboard Users**: Argon2 password hashing + 7-day JWT (`Authorization: Bearer <jwt>`). Every project-scoped route enforces ownership (`WHERE id = $1 AND user_id = $2`).
   - **External Services**: API keys formatted as `mp_live_<hex>`. The raw key is shown once at creation; only its **SHA-256 hash** is stored in `api_keys`.

3. **Event Ingestion & PostgreSQL Analytics**:
   - External apps send `POST /api/v1/ingest` (or you can simulate live traffic directly from the UI via `POST /api/projects/:projectId/events/simulate`).
   - Analytics queries calculate **P50, P95, and P99 latencies** directly inside PostgreSQL using `PERCENTILE_CONT(...) WITHIN GROUP (ORDER BY response_time_ms)` and dynamically bucket timeseries charts by `minute`, `hour`, or `day`.

4. **Statistical Anomaly Detection & Alert Rules**:
   - Every 60 seconds (or on demand via **Detect Anomalies**), the backend compares the **last 15 minutes** of each endpoint against its **24-hour rolling baseline**:
     - **Latency Spike**: P95 > 2x baseline (and >= 300ms).
     - **Error Surge**: Error rate >= 15% and +10% above baseline.
     - **Traffic Spike**: > 3x historical 15-minute volume.
   - Users can also configure custom threshold **Alert Rules** (`error_rate` or `p95_latency`). Duplicate open incidents for the same endpoint + metric are automatically suppressed.

5. **Evidence-Grounded AI (`Ask MetricsPulse` & Incident Postmortem)**:
   - **Natural Language Analytics**: Instead of letting an LLM write raw SQL (which is unsafe), the backend classifies the question into one of **6 approved read-only intents**, runs the parameterized PostgreSQL query, and summarizes the real returned numbers.
   - **Deterministic Fallback**: If `GEMINI_API_KEY` is omitted or unavailable, a rule-based analyzer generates grounded summaries and hypotheses automatically.

---

## Tech Stack

- **Backend**: Node.js 22, Express 5, PostgreSQL (`pg`), Argon2, JWT, `@google/genai`
- **Frontend**: React 19, Vite, Tailwind CSS v4, Recharts, Axios
- **UI Design**: Minimal Obsidian-inspired dark workspace (`#0d0e12` canvas, `#161820` surfaces, `#8b5cf6` violet accent, tabular monospace metrics)

---

## Local Setup

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
# Update DATABASE_URL and JWT_SECRET in .env
npm run db:init
npm test
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. Register an account, create a project, and click **Simulate -> Healthy / Latency Spike / Error Surge** on the Overview page to see live metrics and anomaly detection immediately.

---

## Deploying to Render (Backend + Postgres) & Vercel (Frontend)

### Backend + PostgreSQL on Render
1. Push this repository to GitHub.
2. In Render, click **New -> Blueprint** and select this repository (`render.yaml` is included at the root).
3. Render provisions both `metricspulse-db` (PostgreSQL) and `metricspulse-api` (Node Web Service). On startup, `initDb()` automatically creates all tables and indexes.
4. Optionally add `GEMINI_API_KEY` in the Render service environment variables, and set `FRONTEND_URL` to your Vercel domain.

### Frontend on Vercel
1. In Vercel, import the same GitHub repository and set **Root Directory** to `frontend`.
2. Add environment variable:
   - `VITE_API_URL=https://<your-render-service>.onrender.com/api`
3. Deploy (`frontend/vercel.json` handles SPA routing rewrites automatically).
