const eventRepository = require("../repositories/event.repository");
const {
    validateIngestPayload,
} = require("../validators/ingest.validator");

async function ingestEvent(projectId, payload) {
    const validationError = validateIngestPayload(payload);

    if (validationError) {
        const error = new Error(validationError);
        error.statusCode = 400;
        throw error;
    }

    const method = payload.method;
    const endpoint = payload.endpoint;
    const statusCode = payload.status_code !== undefined ? payload.status_code : payload.statusCode;
    const responseTimeMs = payload.response_time_ms !== undefined ? payload.response_time_ms : payload.responseTime;
    const environment = payload.environment;
    const timestamp = payload.timestamp;

    const normalizedTimestamp = timestamp
        ? new Date(timestamp).toISOString()
        : new Date().toISOString();

    const event = await eventRepository.createEvent(
        projectId,
        normalizedTimestamp,
        method.trim().toUpperCase(),
        endpoint.trim(),
        statusCode,
        responseTimeMs,
        environment.trim()
    );

    return event;
}

module.exports = {
    ingestEvent,
};
