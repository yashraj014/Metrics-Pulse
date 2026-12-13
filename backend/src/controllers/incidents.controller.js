const {
    createIncidentService,
    getIncidentsByProjectIdService,
    getIncidentByIdService,
    acknowledgeIncidentService,
    resolveIncidentByIdService,
} = require('../services/incidents.service');
const {
    detectAnomaliesForProject,
    scanAndRecordAnomalies
} = require('../services/anomaly-detector.service');
const {
    investigateIncident
} = require('../services/incident-investigation.service');
const projectService = require('../services/project.service');

async function createIncidentController(req, res) {
    try {
        const { projectId } = req.params;
        const userId = req.user.userId;

        // Verify project ownership
        await projectService.getProjectById(projectId, userId);

        const { alert_id, severity, endpoint, metric, summary, evidence } = req.body;

        const incident = await createIncidentService(
            projectId,
            { alertId: alert_id, severity, endpoint, metric, summary, evidence }
        );

        return res.status(201).json(incident);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Something went wrong'
        });
    }
}

async function getIncidentsByProjectIdController(req, res) {
    try {
        const { projectId } = req.params;
        const { status, severity, limit, offset } = req.query;
        const userId = req.user.userId;

        const incidents = await getIncidentsByProjectIdService(
            projectId,
            userId,
            { status, severity, limit, offset }
        );

        return res.status(200).json({
            count: incidents.length,
            incidents
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Internal server error'
        });
    }
}

async function getIncidentByIdController(req, res) {
    try {
        const { projectId, incidentId } = req.params;
        const userId = req.user.userId;

        const incident = await getIncidentByIdService(
            projectId,
            incidentId,
            userId
        );

        return res.status(200).json(incident);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Internal server error'
        });
    }
}

async function acknowledgeIncidentController(req, res) {
    try {
        const { projectId, incidentId } = req.params;
        const userId = req.user.userId;

        const incident = await acknowledgeIncidentService(
            projectId,
            incidentId,
            userId
        );

        return res.status(200).json({
            message: 'Incident acknowledged successfully',
            incident
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Internal server error'
        });
    }
}

async function resolveIncidentController(req, res) {
    try {
        const { projectId, incidentId } = req.params;
        const userId = req.user.userId;

        const incident = await resolveIncidentByIdService(
            projectId,
            incidentId,
            userId
        );

        return res.status(200).json({
            message: 'Incident resolved successfully',
            incident
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Internal server error'
        });
    }
}

async function detectAnomaliesController(req, res) {
    try {
        const { projectId } = req.params;
        const userId = req.user.userId;

        // Verify project ownership
        await projectService.getProjectById(projectId, userId);

        const { observedMinutes, baselineHours, minObservedRequests, latencyMultiplier, errorRateThreshold } = req.body || {};

        const result = await scanAndRecordAnomalies(projectId, {
            observedMinutes: observedMinutes ? Number(observedMinutes) : undefined,
            baselineHours: baselineHours ? Number(baselineHours) : undefined,
            minObservedRequests: minObservedRequests !== undefined ? Number(minObservedRequests) : undefined,
            latencyMultiplier: latencyMultiplier ? Number(latencyMultiplier) : undefined,
            errorRateThreshold: errorRateThreshold ? Number(errorRateThreshold) : undefined,
        });

        return res.status(200).json({
            message: 'Anomaly detection scan completed',
            ...result
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Failed to detect anomalies'
        });
    }
}

async function investigateIncidentController(req, res) {
    try {
        const { projectId, incidentId } = req.params;
        const userId = req.user.userId;

        const report = await investigateIncident(
            projectId,
            incidentId,
            userId
        );

        return res.status(200).json({
            message: 'AI incident investigation completed',
            investigation: report
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Failed to investigate incident'
        });
    }
}

module.exports = {
    createIncidentController,
    getIncidentByIdController,
    getIncidentsByProjectIdController,
    acknowledgeIncidentController,
    resolveIncidentController,
    detectAnomaliesController,
    investigateIncidentController,
};
