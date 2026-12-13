CREATE TABLE api_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    project_id UUID NOT NULL
        REFERENCES projects(id)
        ON DELETE CASCADE,

    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),

    method VARCHAR(10) NOT NULL,

    endpoint TEXT NOT NULL,

    status_code SMALLINT NOT NULL
        CHECK (status_code BETWEEN 100 AND 599),

    response_time_ms INTEGER NOT NULL
        CHECK (response_time_ms >= 0),

    environment VARCHAR(50) NOT NULL
);

CREATE INDEX idx_api_events_project_timestamp
ON api_events(project_id, timestamp);