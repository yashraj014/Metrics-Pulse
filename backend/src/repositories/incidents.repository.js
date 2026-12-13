const pool = require('../config/database');

async function createIncident(projectId, alertIdOrData, maybeAlertId) {
    // Handle both legacy (projectId, alertId) and enhanced (projectId, { alertId, severity, endpoint, metric, summary, evidence })
    let alertId = null;
    let severity = 'medium';
    let endpoint = null;
    let metric = null;
    let summary = null;
    let evidence = null;

    if (alertIdOrData && typeof alertIdOrData === 'object') {
        alertId = alertIdOrData.alertId || null;
        severity = alertIdOrData.severity || 'medium';
        endpoint = alertIdOrData.endpoint || null;
        metric = alertIdOrData.metric || null;
        summary = alertIdOrData.summary || null;
        evidence = alertIdOrData.evidence ? (typeof alertIdOrData.evidence === 'string' ? alertIdOrData.evidence : JSON.stringify(alertIdOrData.evidence)) : null;
    } else {
        alertId = alertIdOrData || null;
    }

    const query = `
        INSERT INTO incidents (
            project_id,
            alert_id,
            status,
            severity,
            endpoint,
            metric,
            summary,
            evidence
        )
        VALUES ($1, $2, 'open', $3, $4, $5, $6, $7)
        RETURNING *;
    `;

    const result = await pool.query(query, [
        projectId,
        alertId,
        severity,
        endpoint,
        metric,
        summary,
        evidence,
    ]);

    return result.rows[0];
}

async function getOpenIncident(projectId, alertId) {
    const query = `
        SELECT *
        FROM incidents
        WHERE project_id = $1
        AND alert_id = $2
        AND status IN ('open', 'acknowledged')
        LIMIT 1;
    `;

    const result = await pool.query(query, [
        projectId,
        alertId
    ]);

    return result.rows[0] || null;
}

async function getOpenIncidentForAnomaly(projectId, metric, endpoint) {
    const query = `
        SELECT *
        FROM incidents
        WHERE project_id = $1
        AND metric = $2
        AND (endpoint = $3 OR ($3 IS NULL AND endpoint IS NULL))
        AND status IN ('open', 'acknowledged')
        LIMIT 1;
    `;

    const result = await pool.query(query, [
        projectId,
        metric,
        endpoint || null,
    ]);

    return result.rows[0] || null;
}

async function acknowledgeIncident(projectId, incidentId) {
    const query = `
        UPDATE incidents
        SET
            status = 'acknowledged',
            acknowledged_at = NOW()
        WHERE project_id = $1
        AND id = $2
        AND status = 'open'
        RETURNING *;
    `;

    const result = await pool.query(query, [
        projectId,
        incidentId,
    ]);

    return result.rows[0] || null;
}

async function resolveIncident(projectId, alertId) {
    const query = `
        UPDATE incidents
        SET
            status = 'resolved',
            resolved_at = NOW()
        WHERE project_id = $1
        AND alert_id = $2
        AND status IN ('open', 'acknowledged')
        RETURNING *;
    `;

    const result = await pool.query(query, [
        projectId,
        alertId
    ]);

    return result.rows[0] || null;
}

async function resolveIncidentById(projectId, incidentId) {
    const query = `
        UPDATE incidents
        SET
            status = 'resolved',
            resolved_at = NOW()
        WHERE project_id = $1
        AND id = $2
        AND status IN ('open', 'acknowledged')
        RETURNING *;
    `;

    const result = await pool.query(query, [
        projectId,
        incidentId,
    ]);

    return result.rows[0] || null;
}

async function getIncidentsByProjectId(projectId, options = {}) {
    const status = options.status || null;
    const severity = options.severity || null;
    const limit = options.limit ? Math.min(Number(options.limit), 100) : 50;
    const offset = options.offset ? Math.max(Number(options.offset), 0) : 0;

    let query = `
        SELECT 
            i.*,
            a.name AS alert_name,
            a.type AS alert_type
        FROM incidents i
        LEFT JOIN alerts a ON i.alert_id = a.id
        WHERE i.project_id = $1
    `;
    const params = [projectId];

    if (status) {
        params.push(status);
        query += ` AND i.status = $${params.length}`;
    }

    if (severity) {
        params.push(severity);
        query += ` AND i.severity = $${params.length}`;
    }

    query += ` ORDER BY i.started_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);
    return result.rows;
}

async function getIncidentById(projectId, incidentId) {
    const query = `
        SELECT 
            i.*,
            a.name AS alert_name,
            a.type AS alert_type,
            a.threshold AS alert_threshold,
            a.time_window AS alert_time_window
        FROM incidents i
        LEFT JOIN alerts a ON i.alert_id = a.id
        WHERE i.project_id = $1
        AND i.id = $2;
    `;

    const result = await pool.query(query, [
        projectId,
        incidentId
    ]);

    return result.rows[0] || null;
}

module.exports = {
    createIncident,
    getOpenIncident,
    getOpenIncidentForAnomaly,
    acknowledgeIncident,
    resolveIncident,
    resolveIncidentById,
    getIncidentsByProjectId,
    getIncidentById,
};
