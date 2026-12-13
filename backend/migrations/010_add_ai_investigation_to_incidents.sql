-- Migration 010: Add AI Investigation & Summary columns to Incidents
ALTER TABLE incidents
    ADD COLUMN IF NOT EXISTS ai_summary TEXT,
    ADD COLUMN IF NOT EXISTS ai_investigation JSONB;
