const {
    createAlertService,
    getAlertsService,
    getAlertByIdService,
    toggleAlertService,
    deleteAlertService,
    evaluateErrorRateAlert,
    evaluateP95LatencyAlert
} = require('../services/alerts.service');
const { resolveProjectId } = require('../utils/resolveProjectId');

async function createAlertController(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const { name, type, threshold, time_window } = req.body;
        const result = await createAlertService(projectId, name, type, threshold, time_window);
        return res.status(201).json(result);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

async function getAlertsController(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const alerts = await getAlertsService(projectId);
        return res.status(200).json(alerts);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

async function getAlertByIdController(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const alert = await getAlertByIdService(projectId, req.params.alertId);
        return res.status(200).json(alert);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Something went wrong'
        });
    }
}

async function toggleAlertController(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const alert = await toggleAlertService(projectId, req.params.alertId);
        return res.status(200).json(alert);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Something went wrong'
        });
    }
}

async function deleteAlertController(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        await deleteAlertService(projectId, req.params.alertId);
        return res.status(200).json({ message: 'Alert rule deleted successfully' });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Something went wrong'
        });
    }
}

async function evaluateErrorRateAlertController(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const alert = await getAlertByIdService(projectId, req.params.alertId);

        if (alert.type !== 'error_rate') {
            return res.status(400).json({ message: 'This alert is not an error_rate alert' });
        }

        const result = await evaluateErrorRateAlert(alert);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Something went wrong'
        });
    }
}

async function evaluateP95LatencyAlertController(req, res) {
    try {
        const projectId = await resolveProjectId(req);
        const alert = await getAlertByIdService(projectId, req.params.alertId);

        if (alert.type !== 'p95_latency') {
            return res.status(400).json({ message: 'This alert is not a p95_latency alert' });
        }

        const result = await evaluateP95LatencyAlert(alert);
        return res.status(200).json(result);
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || 'Something went wrong'
        });
    }
}

module.exports = {
    createAlertController,
    getAlertsController,
    getAlertByIdController,
    toggleAlertController,
    deleteAlertController,
    evaluateErrorRateAlertController,
    evaluateP95LatencyAlertController,
};
