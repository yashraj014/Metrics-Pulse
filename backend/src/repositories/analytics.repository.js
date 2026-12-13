const pool = require('../config/database');

const ALLOWED_GRANULARITIES = new Set(['minute', 'hour', 'day']);

async function getAnalyticsSummary(projectId, from, to, environment = null) {
    const envFilter = environment && environment !== 'all' ? environment : null;

    const query = `
    SELECT 
        COUNT(*) AS total_requests,
        AVG(response_time_ms) AS avg_response_time,
        COUNT(*) FILTER(
            WHERE status_code >= 200 AND status_code <= 399
        ) AS success_count,
        COUNT(*) FILTER(
            WHERE status_code >= 400
        ) AS error_count,
        COUNT(*) FILTER(
            WHERE status_code >= 200 AND status_code <= 299
        ) AS status_2xx,
        COUNT(*) FILTER(
            WHERE status_code >= 300 AND status_code <= 399
        ) AS status_3xx,
        COUNT(*) FILTER(
            WHERE status_code >= 400 AND status_code <= 499
        ) AS status_4xx,
        COUNT(*) FILTER(
            WHERE status_code >= 500 AND status_code <= 599
        ) AS status_5xx,
        PERCENTILE_CONT(0.50)
        WITHIN GROUP (ORDER BY response_time_ms) AS p50_response_time,
        PERCENTILE_CONT(0.95) 
        WITHIN GROUP (ORDER BY response_time_ms) AS p95_response_time,
        PERCENTILE_CONT(0.99)
        WITHIN GROUP (ORDER BY response_time_ms) AS p99_response_time
    FROM api_events
    WHERE project_id = $1
    AND ($2::timestamptz IS NULL OR timestamp >= $2::timestamptz)
    AND ($3::timestamptz IS NULL OR timestamp <= $3::timestamptz)
    AND ($4::text IS NULL OR environment = $4::text);
   `;

    const result = await pool.query(query, [projectId, from || null, to || null, envFilter]);
    return result.rows[0];
}

async function getEndpointAnalytics(projectId, from, to, environment = null) {
    const envFilter = environment && environment !== 'all' ? environment : null;

    const query = `
        SELECT endpoint,
        COUNT(*) AS request_count,
        AVG(response_time_ms) AS avg_response_time,
        COUNT(*) FILTER(
            WHERE status_code >= 400
        ) AS error_count,
        PERCENTILE_CONT(0.95) 
        WITHIN GROUP (ORDER BY response_time_ms) AS p95_response_time,
        PERCENTILE_CONT(0.99) 
        WITHIN GROUP (ORDER BY response_time_ms) AS p99_response_time
        FROM api_events
        WHERE project_id = $1
        AND ($2::timestamptz IS NULL OR timestamp >= $2::timestamptz)
        AND ($3::timestamptz IS NULL OR timestamp <= $3::timestamptz)
        AND ($4::text IS NULL OR environment = $4::text)
        GROUP BY endpoint;
    `;

    const result = await pool.query(query, [projectId, from || null, to || null, envFilter]);
    return result.rows;
}

async function getTimeSeriesAnalytics(projectId, from, to, environment = null, granularity = 'hour') {
    const envFilter = environment && environment !== 'all' ? environment : null;
    const safeBucket = ALLOWED_GRANULARITIES.has(granularity) ? granularity : 'hour';

    const query = `
        SELECT date_trunc('${safeBucket}', timestamp) AS time,
        COUNT(*) AS request_count,
        COUNT(*) FILTER(
            WHERE status_code >= 400
        ) AS error_count,
        AVG(response_time_ms) AS avg_response_time
        FROM api_events
        WHERE project_id = $1
        AND ($2::timestamptz IS NULL OR timestamp >= $2::timestamptz)
        AND ($3::timestamptz IS NULL OR timestamp <= $3::timestamptz)
        AND ($4::text IS NULL OR environment = $4::text)
        GROUP BY date_trunc('${safeBucket}', timestamp)
        ORDER BY time; 
    `;

    const result = await pool.query(query, [projectId, from || null, to || null, envFilter]);
    return result.rows;
}

async function getEnvironmentAnalytics(projectId, from, to) {
    const query = `
        SELECT
            environment,
            COUNT(*) AS request_count,
            COUNT(*) FILTER (WHERE status_code >= 400) AS error_count,
            AVG(response_time_ms) AS avg_response_time
        FROM api_events
        WHERE project_id = $1
        AND ($2::timestamptz IS NULL OR timestamp >= $2::timestamptz)
        AND ($3::timestamptz IS NULL OR timestamp <= $3::timestamptz)
        GROUP BY environment;
    `;

    const result = await pool.query(query, [projectId, from || null, to || null]);
    return result.rows;
}

async function getEndpointBaselineComparison(projectId, observedMinutes = 15, baselineHours = 24) {
    const query = `
        SELECT 
            endpoint,
            COUNT(*) FILTER (
                WHERE timestamp >= NOW() - ($2 || ' minutes')::interval
            ) AS obs_requests,
            COUNT(*) FILTER (
                WHERE timestamp >= NOW() - ($2 || ' minutes')::interval AND status_code >= 400
            ) AS obs_errors,
            PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms) FILTER (
                WHERE timestamp >= NOW() - ($2 || ' minutes')::interval
            ) AS obs_p95_latency,
            AVG(response_time_ms) FILTER (
                WHERE timestamp >= NOW() - ($2 || ' minutes')::interval
            ) AS obs_avg_latency,

            COUNT(*) FILTER (
                WHERE timestamp >= NOW() - ($3 || ' hours')::interval 
                  AND timestamp < NOW() - ($2 || ' minutes')::interval
            ) AS base_requests,
            COUNT(*) FILTER (
                WHERE timestamp >= NOW() - ($3 || ' hours')::interval 
                  AND timestamp < NOW() - ($2 || ' minutes')::interval 
                  AND status_code >= 400
            ) AS base_errors,
            PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms) FILTER (
                WHERE timestamp >= NOW() - ($3 || ' hours')::interval 
                  AND timestamp < NOW() - ($2 || ' minutes')::interval
            ) AS base_p95_latency,
            AVG(response_time_ms) FILTER (
                WHERE timestamp >= NOW() - ($3 || ' hours')::interval 
                  AND timestamp < NOW() - ($2 || ' minutes')::interval
            ) AS base_avg_latency
        FROM api_events
        WHERE project_id = $1
        AND timestamp >= NOW() - ($3 || ' hours')::interval
        GROUP BY endpoint;
    `;

    const result = await pool.query(query, [projectId, observedMinutes, baselineHours]);
    return result.rows;
}

module.exports = {
    getAnalyticsSummary,
    getEndpointAnalytics,
    getTimeSeriesAnalytics,
    getEnvironmentAnalytics,
    getEndpointBaselineComparison,
};
