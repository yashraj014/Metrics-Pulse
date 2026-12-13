const {
    createAlert,
    getAlertsByProjectId,
    getAlertById,
    toggleAlertEnabled,
    deleteAlertById,
    getErrorRateForAlert,
    getP95LatencyForAlert
} = require('../repositories/alerts.repository');
const {
    createIncidentIfNeeded,
    resolveIncidentIfNeeded
} = require('./incidents.service');

async function createAlertService(projectId, name, type, threshold, timeWindow) {
    if (!name || !name.trim()) {
        const error = new Error('Alert name is required.');
        error.statusCode = 400;
        throw error;
    }

    if (type !== 'error_rate' && type !== 'p95_latency') {
        const error = new Error('Invalid alert type. Type must be either error_rate or p95_latency.');
        error.statusCode = 400;
        throw error;
    }

    const numericThreshold = Number(threshold);
    if (!Number.isFinite(numericThreshold) || numericThreshold <= 0) {
        const error = new Error('Invalid threshold. Threshold must be greater than 0.');
        error.statusCode = 400;
        throw error;
    }

    if (!timeWindow) {
        const error = new Error('Invalid time window. Time window is required.');
        error.statusCode = 400;
        throw error;
    }

    return await createAlert(projectId, name.trim(), type, numericThreshold, timeWindow);
}

async function getAlertsService(projectId) {
    return await getAlertsByProjectId(projectId);
}

async function getAlertByIdService(projectId, alertId) {
    const alert = await getAlertById(projectId, alertId);
    if (!alert) {
        const error = new Error('Alert not found');
        error.statusCode = 404;
        throw error;
    }
    return alert;
}

async function toggleAlertService(projectId, alertId) {
    const alert = await toggleAlertEnabled(projectId, alertId);
    if (!alert) {
        const error = new Error('Alert not found');
        error.statusCode = 404;
        throw error;
    }
    return alert;
}

async function deleteAlertService(projectId, alertId) {
    const deleted = await deleteAlertById(projectId, alertId);
    if (!deleted) {
        const error = new Error('Alert not found');
        error.statusCode = 404;
        throw error;
    }
    return deleted;
}

async function evaluateErrorRateAlert(alert) {
    const result = await getErrorRateForAlert(alert.project_id, alert.time_window);
    const totalRequests = Number(result.total_requests);
    const errorCount = Number(result.error_count);

    if (totalRequests === 0) {
        return { triggered: false, errorRate: 0, incident: null };
    }

    const errorRate = (errorCount / totalRequests) * 100;
    const thresholdNum = Number(alert.threshold);
    const triggered = errorRate > thresholdNum;

    let incident = null;

    if (triggered) {
        const severity = errorRate >= 50 ? 'critical' : (errorRate >= 25 ? 'high' : 'medium');
        incident = await createIncidentIfNeeded(alert.project_id, {
            alertId: alert.id,
            severity,
            metric: 'error_rate',
            summary: `Alert '${alert.name}' triggered: Error rate reached ${errorRate.toFixed(1)}% (threshold: ${thresholdNum}%)`,
            evidence: {
                metric: 'error_rate',
                baseline: thresholdNum,
                observed: Number(errorRate.toFixed(2)),
                totalRequests,
                errorCount,
                timeWindow: alert.time_window,
                detectedAt: new Date().toISOString()
            }
        });
    } else {
        incident = await resolveIncidentIfNeeded(alert.project_id, alert.id);
    }

    return { triggered, errorRate, incident };
}

async function evaluateP95LatencyAlert(alert) {
    const result = await getP95LatencyForAlert(alert.project_id, alert.time_window);
    const p95Latency = result.p95_latency;

    if (p95Latency === null) {
        return { triggered: false, p95Latency: 0, incident: null };
    }

    const thresholdNum = Number(alert.threshold);
    const latencyNum = Number(p95Latency);
    const triggered = latencyNum > thresholdNum;

    let incident = null;

    if (triggered) {
        const severity = latencyNum >= thresholdNum * 2 ? 'high' : 'medium';
        incident = await createIncidentIfNeeded(alert.project_id, {
            alertId: alert.id,
            severity,
            metric: 'p95_latency',
            summary: `Alert '${alert.name}' triggered: P95 latency reached ${Math.round(latencyNum)}ms (threshold: ${thresholdNum}ms)`,
            evidence: {
                metric: 'p95_latency',
                baseline: thresholdNum,
                observed: Math.round(latencyNum),
                timeWindow: alert.time_window,
                detectedAt: new Date().toISOString()
            }
        });
    } else {
        incident = await resolveIncidentIfNeeded(alert.project_id, alert.id);
    }

    return { triggered, p95Latency: latencyNum, incident };
}

module.exports = {
    createAlertService,
    getAlertsService,
    getAlertByIdService,
    toggleAlertService,
    deleteAlertService,
    evaluateErrorRateAlert,
    evaluateP95LatencyAlert,
};
