require("dotenv").config({ quiet: true });
const pool = require("./database");

/**
 * Idempotent database schema initializer.
 * Ensures all required tables, enums, and indexes exist on startup
 * so fresh cloud deployments (Render, Neon, Supabase) work out of the box.
 */
async function initDb() {
    const schemaSql = `
        CREATE EXTENSION IF NOT EXISTS pgcrypto;

        CREATE TABLE IF NOT EXISTS users (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name VARCHAR(100) NOT NULL,
            email VARCHAR(255) NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            plan VARCHAR(50) NOT NULL DEFAULT 'developer',
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        ALTER TABLE users ADD COLUMN IF NOT EXISTS plan VARCHAR(50) NOT NULL DEFAULT 'developer';
        ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

        CREATE TABLE IF NOT EXISTS projects (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name VARCHAR(255) NOT NULL,
            description TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);

        CREATE TABLE IF NOT EXISTS api_keys (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            key_hash TEXT NOT NULL,
            name VARCHAR(255) NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            last_used_at TIMESTAMPTZ,
            revoked_at TIMESTAMPTZ
        );

        CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
        CREATE INDEX IF NOT EXISTS idx_api_keys_project ON api_keys(project_id);

        CREATE TABLE IF NOT EXISTS api_events (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
            method VARCHAR(10) NOT NULL,
            endpoint TEXT NOT NULL,
            status_code SMALLINT NOT NULL CHECK (status_code BETWEEN 100 AND 599),
            response_time_ms INTEGER NOT NULL CHECK (response_time_ms >= 0),
            environment VARCHAR(50) NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_api_events_project_timestamp
            ON api_events(project_id, timestamp);

        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'alert_type') THEN
                CREATE TYPE alert_type AS ENUM ('error_rate', 'p95_latency');
            END IF;
        END $$;

        CREATE TABLE IF NOT EXISTS alerts (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            name VARCHAR(255) NOT NULL,
            type alert_type NOT NULL,
            threshold NUMERIC NOT NULL CHECK (threshold > 0),
            time_window INTERVAL NOT NULL CHECK (time_window > INTERVAL '0 seconds'),
            enabled BOOLEAN NOT NULL DEFAULT true,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        ALTER TABLE alerts ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'incident_status') THEN
                CREATE TYPE incident_status AS ENUM ('open', 'acknowledged', 'resolved');
            ELSIF NOT EXISTS (
                SELECT 1 FROM pg_enum
                JOIN pg_type ON pg_enum.enumtypid = pg_type.oid
                WHERE pg_type.typname = 'incident_status' AND pg_enum.enumlabel = 'acknowledged'
            ) THEN
                ALTER TYPE incident_status ADD VALUE 'acknowledged' BEFORE 'resolved';
            END IF;
        END $$;

        CREATE TABLE IF NOT EXISTS incidents (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            alert_id UUID REFERENCES alerts(id) ON DELETE SET NULL,
            status incident_status NOT NULL DEFAULT 'open',
            severity VARCHAR(20) NOT NULL DEFAULT 'medium',
            endpoint TEXT,
            metric VARCHAR(50),
            summary TEXT,
            evidence JSONB,
            ai_summary TEXT,
            ai_investigation JSONB,
            started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            acknowledged_at TIMESTAMPTZ,
            resolved_at TIMESTAMPTZ
        );

        ALTER TABLE incidents ALTER COLUMN alert_id DROP NOT NULL;
        ALTER TABLE incidents
            ADD COLUMN IF NOT EXISTS severity VARCHAR(20) NOT NULL DEFAULT 'medium',
            ADD COLUMN IF NOT EXISTS endpoint TEXT,
            ADD COLUMN IF NOT EXISTS metric VARCHAR(50),
            ADD COLUMN IF NOT EXISTS summary TEXT,
            ADD COLUMN IF NOT EXISTS evidence JSONB,
            ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS ai_summary TEXT,
            ADD COLUMN IF NOT EXISTS ai_investigation JSONB;

        CREATE INDEX IF NOT EXISTS idx_incidents_project_status ON incidents(project_id, status);
        CREATE INDEX IF NOT EXISTS idx_incidents_project_started ON incidents(project_id, started_at DESC);
    `;

    await pool.query(schemaSql);
}

if (require.main === module) {
    initDb()
        .then(() => {
            console.log("Database schema initialized successfully.");
            return pool.end();
        })
        .catch((err) => {
            console.error("Failed to initialize database schema:", err);
            process.exit(1);
        });
}

module.exports = { initDb };
