-- Migration 009: Enhance Incidents for Statistical Anomaly Detection & Full Lifecycle
-- Non-destructive additions to support 'acknowledged' status, evidence snapshots, and severity

-- Add 'acknowledged' to incident_status enum
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum 
        JOIN pg_type ON pg_enum.enumtypid = pg_type.oid 
        WHERE pg_type.typname = 'incident_status' AND pg_enum.enumlabel = 'acknowledged'
    ) THEN
        ALTER TYPE incident_status ADD VALUE 'acknowledged' BEFORE 'resolved';
    END IF;
END $$;

-- Allow alert_id to be NULL (for automatic anomaly detector incidents not tied to a manual alert rule)
ALTER TABLE incidents ALTER COLUMN alert_id DROP NOT NULL;

-- Add columns for structured evidence, severity, metric, endpoint, summary, and acknowledgement timestamp
ALTER TABLE incidents 
    ADD COLUMN IF NOT EXISTS severity VARCHAR(20) NOT NULL DEFAULT 'medium',
    ADD COLUMN IF NOT EXISTS endpoint TEXT,
    ADD COLUMN IF NOT EXISTS metric VARCHAR(50),
    ADD COLUMN IF NOT EXISTS summary TEXT,
    ADD COLUMN IF NOT EXISTS evidence JSONB,
    ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ;

-- Create indexes for incident queries
CREATE INDEX IF NOT EXISTS idx_incidents_project_status ON incidents(project_id, status);
CREATE INDEX IF NOT EXISTS idx_incidents_project_started ON incidents(project_id, started_at DESC);
