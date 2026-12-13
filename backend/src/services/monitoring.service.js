const { getEnabledAlerts } = require('../repositories/alerts.repository');
const { evaluateAlert } = require('./alert-evaluator.service');
const { runGlobalAnomalyScan } = require('./anomaly-detector.service');

let monitoringRunning = false;

async function runMonitoringCycle() {
    if (monitoringRunning) {
        console.log('Previous monitoring cycle is still running. Skipping.');
        return;
    }

    monitoringRunning = true;

    try {
        console.log('Running monitoring cycle...');

        // 1. Evaluate configured alerts
        const alerts = await getEnabledAlerts();
        console.log(`Found ${alerts.length} enabled alerts`);

        for (const alert of alerts) {
            try {
                const result = await evaluateAlert(alert);
                console.log(`Alert ${alert.id}:`, result);
            } catch (error) {
                console.error(`Failed to evaluate alert ${alert.id}:`, error.message);
            }
        }

        // 2. Run statistical anomaly detection across projects
        await runGlobalAnomalyScan();

    } catch (error) {
        console.error('Monitoring cycle failed:', error.message);
    } finally {
        monitoringRunning = false;
    }
}

module.exports = {
    runMonitoringCycle
};
