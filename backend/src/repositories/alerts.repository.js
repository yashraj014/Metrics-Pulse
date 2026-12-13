const pool = require('../config/database');

async function createAlert(projectId, name, type, threshold, timeWindow) {
    const query = `
        INSERT INTO alerts (project_id, name, type, threshold, time_window)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *;
    `;
    const result = await pool.query(query, [projectId, name, type, threshold, timeWindow]);
    return result.rows[0];
}

async function getAlertsByProjectId(projectId) {
    const query = `
        SELECT *
        FROM alerts
        WHERE project_id = $1
        ORDER BY created_at DESC, name ASC;
    `;
    const result = await pool.query(query, [projectId]);
    return result.rows;
}

async function getAlertById(projectId, alertId) {
    const query = `
        SELECT *
        FROM alerts
        WHERE id = $1
        AND project_id = $2;
    `;
    const result = await pool.query(query, [alertId, projectId]);
    return result.rows[0];
}

async function toggleAlertEnabled(projectId, alertId) {
    const query = `
        UPDATE alerts
        SET enabled = NOT enabled
        WHERE id = $1 AND project_id = $2
        RETURNING *;
    `;
    const result = await pool.query(query, [alertId, projectId]);
    return result.rows[0] || null;
}

async function deleteAlertById(projectId, alertId) {
    // Detach any historical incidents before deleting the alert rule
    await pool.query('UPDATE incidents SET alert_id = NULL WHERE alert_id = $1 AND project_id = $2', [
        alertId,
        projectId,
    ]);

    const query = `
        DELETE FROM alerts
        WHERE id = $1 AND project_id = $2
        RETURNING id;
    `;
    const result = await pool.query(query, [alertId, projectId]);
    return result.rows[0] || null;
}

async function getErrorRateForAlert(projectId, timeWindow) {
    const query = `
        SELECT
            COUNT(*) AS total_requests,
            COUNT(*) FILTER (
                WHERE status_code >= 400
            ) AS error_count
        FROM api_events
        WHERE project_id = $1
        AND timestamp >= NOW() - $2::interval;
    `;
    const result = await pool.query(query, [projectId, timeWindow]);
    return result.rows[0];
}

async function getP95LatencyForAlert(projectId, timeWindow) {
    const query = `
        SELECT
            PERCENTILE_CONT(0.95)
            WITHIN GROUP (ORDER BY response_time_ms) AS p95_latency
        FROM api_events
        WHERE project_id = $1
        AND timestamp >= NOW() - $2::interval;
    `;
    const result = await pool.query(query, [projectId, timeWindow]);
    return result.rows[0];
}

async function getEnabledAlerts() {
    const query = `
        SELECT *
        FROM alerts
        WHERE enabled = true;
    `;
    const result = await pool.query(query);
    return result.rows;
}

module.exports = {
    createAlert,
    getAlertsByProjectId,
    getAlertById,
    toggleAlertEnabled,
    deleteAlertById,
    getErrorRateForAlert,
    getP95LatencyForAlert,
    getEnabledAlerts,
};
