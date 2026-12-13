function validateIngestPayload(payload) {
    if (!payload || typeof payload !== "object") {
        return "request body must be a valid object";
    }

    const method = payload.method;
    const endpoint = payload.endpoint;
    const statusCode = payload.status_code !== undefined ? payload.status_code : payload.statusCode;
    const responseTimeMs = payload.response_time_ms !== undefined ? payload.response_time_ms : payload.responseTime;
    const environment = payload.environment;
    const timestamp = payload.timestamp;

    if (
        typeof method !== "string" ||
        method.trim().length === 0
    ) {
        return "method is required and must be a non-empty string";
    }

    if (
        typeof endpoint !== "string" ||
        endpoint.trim().length === 0
    ) {
        return "endpoint is required and must be a non-empty string";
    }

    if (
        statusCode === undefined ||
        !Number.isInteger(statusCode) ||
        statusCode < 100 ||
        statusCode > 599
    ) {
        return "status_code (or statusCode) must be an integer between 100 and 599";
    }

    if (
        responseTimeMs === undefined ||
        !Number.isInteger(responseTimeMs) ||
        responseTimeMs < 0
    ) {
        return "response_time_ms (or responseTime) must be a non-negative integer";
    }

    if (
        typeof environment !== "string" ||
        environment.trim().length === 0
    ) {
        return "environment is required and must be a non-empty string";
    }

    if (timestamp !== undefined) {
        const parsedTimestamp = new Date(timestamp);

        if (Number.isNaN(parsedTimestamp.getTime())) {
            return "timestamp must be a valid date";
        }
    }

    return null;
}

module.exports = {
    validateIngestPayload,
};
