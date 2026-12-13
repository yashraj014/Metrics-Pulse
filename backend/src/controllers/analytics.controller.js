const {
    analyticsSummary,
    endpointAnalytics,
    timeSeriesAnalytics,
    environmentAnalytics
} = require('../services/analytics.service');
const { askMetricsPulse } = require('../services/nl-analytics.service');
const { resolveProjectId } = require('../utils/resolveProjectId');

async function getAnalytics(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const { from, to, environment } = req.query;
        const result = await analyticsSummary(projectId, from, to, environment);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

async function getEndpointAnalytics(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const { from, to, environment } = req.query;
        const result = await endpointAnalytics(projectId, from, to, environment);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

async function getTimeSeriesAnalytics(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const { from, to, environment } = req.query;
        const result = await timeSeriesAnalytics(projectId, from, to, environment);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

async function getEnvironmentAnalytics(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const { from, to } = req.query;
        const result = await environmentAnalytics(projectId, from, to);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

async function askAnalyticsController(req, res) {
    try {
        const { projectId } = req.params;
        const userId = req.user.userId;
        const { question } = req.body;
        const result = await askMetricsPulse(projectId, userId, question);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Failed to process natural language question"
        });
    }
}

module.exports = {
    getAnalytics,
    getEndpointAnalytics,
    getTimeSeriesAnalytics,
    getEnvironmentAnalytics,
    askAnalyticsController,
};
