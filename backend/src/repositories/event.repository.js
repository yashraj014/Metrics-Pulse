const pool = require("../config/database");

async function createEvent(
    projectId,
    timestamp,
    method,
    endpoint,
    statusCode,
    responseTimeMs,
    environment
) {
    const query = `
        INSERT INTO api_events (
            project_id,
            timestamp,
            method,
            endpoint,
            status_code,
            response_time_ms,
            environment
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING
            id,
            project_id,
            timestamp,
            method,
            endpoint,
            status_code,
            response_time_ms,
            environment;
    `;

    const values = [
        projectId,
        timestamp,
        method,
        endpoint,
        statusCode,
        responseTimeMs,
        environment,
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
}

async function getEventsByProjectId(projectId, limit, offset, filters = {}) {
    const conditions = ["project_id = $1"];
    const params = [projectId];

    if (filters.search) {
        params.push(`%${filters.search.trim()}%`);
        conditions.push(`endpoint ILIKE $${params.length}`);
    }

    if (filters.method && filters.method !== "ALL") {
        params.push(filters.method.trim().toUpperCase());
        conditions.push(`method = $${params.length}`);
    }

    if (filters.environment && filters.environment !== "all") {
        params.push(filters.environment.trim());
        conditions.push(`environment = $${params.length}`);
    }

    if (filters.statusGroup) {
        if (filters.statusGroup === "2xx") conditions.push("status_code BETWEEN 200 AND 299");
        else if (filters.statusGroup === "3xx") conditions.push("status_code BETWEEN 300 AND 399");
        else if (filters.statusGroup === "4xx") conditions.push("status_code BETWEEN 400 AND 499");
        else if (filters.statusGroup === "5xx") conditions.push("status_code BETWEEN 500 AND 599");
    }

    const whereClause = conditions.join(" AND ");

    const countQuery = `
        SELECT COUNT(*) AS total
        FROM api_events
        WHERE ${whereClause};
    `;

    const countResult = await pool.query(countQuery, params);

    const eventsQuery = `
        SELECT
            id,
            project_id,
            timestamp,
            method,
            endpoint,
            status_code,
            response_time_ms,
            environment
        FROM api_events
        WHERE ${whereClause}
        ORDER BY timestamp DESC
        LIMIT $${params.length + 1}
        OFFSET $${params.length + 2};
    `;

    const eventsResult = await pool.query(eventsQuery, [...params, limit, offset]);

    return {
        events: eventsResult.rows,
        total: Number(countResult.rows[0].total),
    };
}

module.exports = {
    createEvent,
    getEventsByProjectId,
};
