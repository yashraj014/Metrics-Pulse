const { getIncidentById } = require('../repositories/incidents.repository');
const { getProjectById } = require('./project.service');
const { generateStructuredJson } = require('./ai.service');
const pool = require('../config/database');

/**
 * Gathers relevant telemetry context around the incident window
 */
async function gatherIncidentContext(projectId, incident) {
    const endpoint = incident.endpoint;
    const startedAt = incident.started_at;

    let errorCodes = [];
    let sampleErrors = [];

    try {
        if (endpoint) {
            // Error code distribution
            const codesRes = await pool.query(
                `SELECT status_code, COUNT(*) AS count
                 FROM api_events
                 WHERE project_id = $1
                   AND endpoint = $2
                   AND timestamp >= ($3::timestamptz - interval '30 minutes')
                 GROUP BY status_code
                 ORDER BY count DESC`,
                [projectId, endpoint, startedAt]
            );
            errorCodes = codesRes.rows;

            // Sample error events
            const samplesRes = await pool.query(
                `SELECT timestamp, method, status_code, response_time_ms, environment
                 FROM api_events
                 WHERE project_id = $1
                   AND endpoint = $2
                   AND status_code >= 400
                   AND timestamp >= ($3::timestamptz - interval '30 minutes')
                 ORDER BY timestamp DESC
                 LIMIT 5`,
                [projectId, endpoint, startedAt]
            );
            sampleErrors = samplesRes.rows;
        }
    } catch (err) {
        console.warn('Could not fetch extra incident telemetry:', err.message);
    }

    return {
        errorCodes,
        sampleErrors,
    };
}

/**
 * Deterministic fallback analysis when Gemini API is not configured or offline
 */
function buildDeterministicAnalysis(incident, context) {
    const evidence = typeof incident.evidence === 'string'
        ? JSON.parse(incident.evidence)
        : (incident.evidence || {});

    const metric = incident.metric || evidence.metric || 'performance';
    const endpoint = incident.endpoint || 'all endpoints';
    const baseline = evidence.baseline !== undefined ? evidence.baseline : 'N/A';
    const observed = evidence.observed !== undefined ? evidence.observed : 'N/A';
    const changePercent = evidence.changePercent !== undefined ? `${evidence.changePercent}%` : 'significant change';

    const hypotheses = [];
    const investigationSteps = [];
    const remediation = [];

    if (metric === 'p95_latency' || metric === 'avg_latency') {
        hypotheses.push({
            title: "Database Query / Connection Contention",
            description: `The P95 response time degraded to ${observed}ms compared to a baseline of ${baseline}ms. This commonly indicates unindexed SQL queries under load or database connection pool exhaustion.`,
            likelihood: "high"
        });
        hypotheses.push({
            title: "Downstream Dependency Latency",
            description: "If this endpoint calls external APIs or microservices, downstream response degradation may be blocking the event loop or request worker.",
            likelihood: "medium"
        });
        investigationSteps.push(`Check PostgreSQL active queries (SELECT * FROM pg_stat_activity) and slow query logs for ${endpoint}.`);
        investigationSteps.push("Review database connection pool utilization in the application backend.");
        investigationSteps.push(`Inspect APM traces or network response times for third-party calls initiated by ${endpoint}.`);
        remediation.push("Add database query timeout limits to avoid hanging connections.");
        remediation.push("Verify database table indexes on frequently queried columns.");
        remediation.push("Scale connection pool size or add caching for read-heavy operations.");
    } else if (metric === 'error_rate') {
        hypotheses.push({
            title: "Unhandled Application Exceptions or 5xx Failures",
            description: `Error rate surged to ${observed}% (baseline: ${baseline}%). Recent errors include status codes: ${context.errorCodes.map(c => `${c.status_code} (${c.count}x)`).join(', ') || 'N/A'}.`,
            likelihood: "high"
        });
        hypotheses.push({
            title: "Third-Party Service Outage or Auth Expiry",
            description: "If requests are returning 502/503/504 or 401/403, upstream service failure or expired service tokens may be rejecting calls.",
            likelihood: "medium"
        });
        investigationSteps.push(`Search application error logs around ${new Date(incident.started_at).toISOString()} for stack traces matching ${endpoint}.`);
        investigationSteps.push("Verify availability and health endpoints of all integrated third-party services.");
        remediation.push("Implement circuit breakers to fail fast when downstream services are unavailable.");
        remediation.push("Ensure robust try-catch blocks and structured error handling around critical business logic.");
    } else {
        hypotheses.push({
            title: "Traffic Anomaly or System Load",
            description: `Observed abnormal ${metric} reading of ${observed} against baseline ${baseline}.`,
            likelihood: "medium"
        });
        investigationSteps.push("Check server CPU, memory, and network I/O usage during the incident window.");
        remediation.push("Implement rate limiting to smooth out traffic spikes.");
    }

    const summary = incident.summary || `Incident on ${endpoint}: ${metric} observed at ${observed} (baseline: ${baseline})`;

    return {
        summary,
        whatHappened: `Metric '${metric}' on endpoint '${endpoint}' changed from baseline ${baseline} to ${observed} (${changePercent}).`,
        whenHappened: `Detected at ${new Date(incident.started_at).toISOString()}. Current incident status is '${incident.status}'.`,
        affectedEndpoints: endpoint ? [endpoint] : [],
        metricChanges: [
            {
                metric,
                baseline,
                observed,
                changePercent: evidence.changePercent || 0
            }
        ],
        hypotheses,
        investigationSteps,
        remediation,
        uncertaintyDisclaimer: "These hypotheses are derived from telemetry metrics (response times and status codes) and require validation against application logs and server metrics.",
        source: "deterministic-telemetry-engine"
    };
}

/**
 * Investigates an incident using Gemini AI, with automatic fallback
 */
async function investigateIncident(projectId, incidentId, userId) {
    // 1. Verify project ownership
    await getProjectById(projectId, userId);

    // 2. Fetch incident
    const incident = await getIncidentById(projectId, incidentId);
    if (!incident) {
        const error = new Error('Incident not found');
        error.statusCode = 404;
        throw error;
    }

    // 3. Gather supporting context
    const context = await gatherIncidentContext(projectId, incident);

    // 4. Prepare structured prompt for Gemini
    const systemInstruction = `You are a Principal Site Reliability and Backend Systems Engineer.
Analyze the provided incident telemetry and produce an evidence-grounded incident investigation report in JSON format.

CRITICAL RULES:
1. Ground all findings strictly in the provided metrics. Do NOT fabricate numbers, latency, or status codes.
2. Distinguish confirmed EVIDENCE from HYPOTHESES. Never claim an unverified cause as a fact.
3. Explicitly state uncertainty when data is limited.
4. Output strictly valid JSON matching this schema:
{
  "summary": string,
  "whatHappened": string,
  "whenHappened": string,
  "affectedEndpoints": string[],
  "metricChanges": [{ "metric": string, "baseline": number, "observed": number, "changePercent": number }],
  "hypotheses": [{ "title": string, "description": string, "likelihood": "high"|"medium"|"low" }],
  "investigationSteps": string[],
  "remediation": string[],
  "uncertaintyDisclaimer": string
}`;

    const promptText = JSON.stringify({
        incident: {
            id: incident.id,
            status: incident.status,
            severity: incident.severity,
            endpoint: incident.endpoint,
            metric: incident.metric,
            summary: incident.summary,
            startedAt: incident.started_at,
            evidence: incident.evidence
        },
        telemetryContext: context
    }, null, 2);

    let investigation = await generateStructuredJson(systemInstruction, promptText);

    if (investigation && typeof investigation === 'object' && investigation.summary) {
        investigation.source = 'gemini-2.5-flash';
    } else {
        // Use deterministic telemetry analyzer
        investigation = buildDeterministicAnalysis(incident, context);
    }

    // 5. Cache the investigation report and summary on the incident in DB
    try {
        await pool.query(
            `UPDATE incidents
             SET ai_summary = $3,
                 ai_investigation = $4
             WHERE project_id = $1 AND id = $2`,
            [
                projectId,
                incidentId,
                investigation.summary,
                JSON.stringify(investigation)
            ]
        );
    } catch (err) {
        console.warn('Failed to cache AI investigation on incident:', err.message);
    }

    return investigation;
}

module.exports = {
    investigateIncident,
};
