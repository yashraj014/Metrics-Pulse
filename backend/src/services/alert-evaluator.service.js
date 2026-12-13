const {
    evaluateErrorRateAlert,evaluateP95LatencyAlert
} = require('./alerts.service');


async function evaluateAlert(alert) {

    if (alert.type === 'error_rate') {
        return await evaluateErrorRateAlert(alert);
    }

    if (alert.type === 'p95_latency') {
        return await evaluateP95LatencyAlert(alert);
    }

    throw new Error(`Unsupported alert type: ${alert.type}`);
}

module.exports = {
    evaluateAlert
};