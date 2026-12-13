const { getEndpointBaselineComparison } = require('../repositories/analytics.repository');
const { createIncidentIfNeeded } = require('./incidents.service');
const pool = require('../config/database');

/**
 * Statistical Anomaly Detector Service
 * 
 * Uses moving baseline comparisons and statistical deviations to detect:
 * 1. P95 latency spikes (>2x baseline, minimum sample size >= 5)
 * 2. Error rate surges (>15% increase, minimum 2 errors)
 * 3. Traffic volume spikes (>3x historical 15m rate)
 */

async function detectAnomaliesForProject(projectId, options = {}) {
    const observedMinutes = options.observedMinutes || 15;
    const baselineHours = options.baselineHours || 24;
    const minObservedRequests = options.minObservedRequests !== undefined ? options.minObservedRequests : 5;
    const latencyMultiplier = options.latencyMultiplier || 2.0;
    const errorRateThreshold = options.errorRateThreshold || 15.0; // percent

    const comparisonRows = await getEndpointBaselineComparison(
        projectId,
        observedMinutes,
        baselineHours
    );

    const anomalies = [];

    for (const row of comparisonRows) {
        const endpoint = row.endpoint;
        const obsRequests = Number(row.obs_requests || 0);
        const obsErrors = Number(row.obs_errors || 0);
        const obsP95 = row.obs_p95_latency !== null ? Number(row.obs_p95_latency) : null;
        const obsAvg = row.obs_avg_latency !== null ? Number(row.obs_avg_latency) : null;

        const baseRequests = Number(row.base_requests || 0);
        const baseErrors = Number(row.base_errors || 0);
        const baseP95 = row.base_p95_latency !== null ? Number(row.base_p95_latency) : null;
        const baseAvg = row.base_avg_latency !== null ? Number(row.base_avg_latency) : null;

        // Skip endpoints with insufficient recent traffic to prevent false alarms
        if (obsRequests < minObservedRequests) {
            continue;
        }

        // 1. Latency Spike Detection
        if (obsP95 !== null) {
            // Establish baseline: use historical P95, fallback to historical avg, or a safe default of 200ms
            const baselineLatency = baseP95 || baseAvg || 200;
            const thresholdLatency = baselineLatency * latencyMultiplier;

            if (obsP95 > thresholdLatency && obsP95 >= 300) {
                const changePercent = ((obsP95 - baselineLatency) / baselineLatency) * 100;
                let severity = 'medium';
                if (changePercent >= 400 || obsP95 >= 2000) severity = 'critical';
                else if (changePercent >= 200 || obsP95 >= 1000) severity = 'high';
                else if (changePercent >= 100) severity = 'medium';
                else severity = 'low';

                anomalies.push({
                    type: 'latency_spike',
                    metric: 'p95_latency',
                    endpoint,
                    baseline: Math.round(baselineLatency),
                    observed: Math.round(obsP95),
                    changePercent: Number(changePercent.toFixed(1)),
                    sampleCount: obsRequests,
                    severity,
                    summary: `P95 latency spike on ${endpoint}: observed ${Math.round(obsP95)}ms vs baseline ${Math.round(baselineLatency)}ms (+${Math.round(changePercent)}%)`,
                    detectedAt: new Date().toISOString()
                });
            }
        }

        // 2. Error Rate Surge Detection
        if (obsErrors >= 2) {
            const obsErrorRate = (obsErrors / obsRequests) * 100;
            const baseErrorRate = baseRequests > 0 ? (baseErrors / baseRequests) * 100 : 0;
            const rateDifference = obsErrorRate - baseErrorRate;

            if (obsErrorRate >= errorRateThreshold && rateDifference >= 10) {
                let severity = 'medium';
                if (obsErrorRate >= 60) severity = 'critical';
                else if (obsErrorRate >= 30) severity = 'high';
                else if (obsErrorRate >= 15) severity = 'medium';
                else severity = 'low';

                anomalies.push({
                    type: 'error_surge',
                    metric: 'error_rate',
                    endpoint,
                    baseline: Number(baseErrorRate.toFixed(1)),
                    observed: Number(obsErrorRate.toFixed(1)),
                    changePercent: Number(rateDifference.toFixed(1)),
                    sampleCount: obsRequests,
                    errorCount: obsErrors,
                    severity,
                    summary: `Error surge on ${endpoint}: observed ${obsErrorRate.toFixed(1)}% error rate (${obsErrors}/${obsRequests} failed, baseline: ${baseErrorRate.toFixed(1)}%)`,
                    detectedAt: new Date().toISOString()
                });
            }
        }

        // 3. Traffic Surge Detection
        if (obsRequests >= 20 && baseRequests > 0) {
            // Number of 15m intervals in baseline window
            const baseline15mWindows = Math.max(1, baselineHours * 4);
            const expectedVolume = baseRequests / baseline15mWindows;

            if (expectedVolume > 0 && obsRequests > expectedVolume * 3.0) {
                const trafficSpikePercent = ((obsRequests - expectedVolume) / expectedVolume) * 100;
                const severity = obsRequests > expectedVolume * 5 ? 'high' : 'medium';

                anomalies.push({
                    type: 'traffic_spike',
                    metric: 'request_rate',
                    endpoint,
                    baseline: Math.round(expectedVolume),
                    observed: obsRequests,
                    changePercent: Number(trafficSpikePercent.toFixed(1)),
                    sampleCount: obsRequests,
                    severity,
                    summary: `Traffic spike on ${endpoint}: ${obsRequests} requests in last ${observedMinutes}m (baseline avg: ${Math.round(expectedVolume)})`,
                    detectedAt: new Date().toISOString()
                });
            }
        }
    }

    return anomalies;
}

/**
 * Runs anomaly detection for a project and automatically registers incidents
 * for new anomalies while avoiding duplicate open incidents.
 */
async function scanAndRecordAnomalies(projectId, options = {}) {
    const anomalies = await detectAnomaliesForProject(projectId, options);
    const recordedIncidents = [];

    for (const anomaly of anomalies) {
        try {
            const incident = await createIncidentIfNeeded(projectId, {
                severity: anomaly.severity,
                endpoint: anomaly.endpoint,
                metric: anomaly.metric,
                summary: anomaly.summary,
                evidence: anomaly
            });

            if (incident) {
                recordedIncidents.push(incident);
            }
        } catch (err) {
            console.error(`Failed to record incident for anomaly on ${anomaly.endpoint}:`, err.message);
        }
    }

    return {
        detectedCount: anomalies.length,
        anomalies,
        incidents: recordedIncidents
    };
}

/**
 * Global scan across all projects
 */
async function runGlobalAnomalyScan() {
    try {
        const result = await pool.query('SELECT id, name FROM projects');
        const projects = result.rows;

        for (const proj of projects) {
            try {
                await scanAndRecordAnomalies(proj.id);
            } catch (err) {
                console.error(`Error scanning anomalies for project ${proj.id}:`, err.message);
            }
        }
    } catch (err) {
        console.error('Failed to run global anomaly scan:', err.message);
    }
}

module.exports = {
    detectAnomaliesForProject,
    scanAndRecordAnomalies,
    runGlobalAnomalyScan,
};
