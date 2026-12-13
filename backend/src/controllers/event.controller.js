const eventService = require('../services/event.service');
const ingestService = require('../services/ingest.service');
const { resolveProjectId } = require('../utils/resolveProjectId');

async function getEvents(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const { limit, offset, search, method, statusGroup, environment } = req.query;

        const result = await eventService.getEvents(projectId, limit, offset, {
            search,
            method,
            statusGroup,
            environment,
        });

        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

async function simulateEvents(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const { scenario = 'healthy', environment = 'production' } = req.body || {};

        const result = await eventService.simulateTraffic(projectId, scenario, environment);

        return res.status(201).json({
            message: `Simulated ${result.count} events (${result.scenario})`,
            ...result,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Failed to simulate events",
        });
    }
}

async function ingestTestEvent(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const event = await ingestService.ingestEvent(projectId, req.body);

        return res.status(201).json({
            message: "Test event ingested successfully",
            event,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Failed to ingest test event",
        });
    }
}

module.exports = {
    getEvents,
    simulateEvents,
    ingestTestEvent,
};
