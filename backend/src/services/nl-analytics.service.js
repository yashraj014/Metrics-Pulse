const { getProjectById } = require('./project.service');
const {
    getAnalyticsSummary,
    getEndpointAnalytics,
    getTimeSeriesAnalytics,
    getEnvironmentAnalytics
} = require('../repositories/analytics.repository');
const { getEventsByProjectId } = require('../repositories/event.repository');
const { generateStructuredJson, generateText } = require('./ai.service');

/**
 * Closed set of approved analytics intents to prevent arbitrary execution
 */
const APPROVED_INTENTS = [
    'get_summary',
    'get_slowest_endpoints',
    'get_highest_error_endpoints',
    'get_timeseries',
    'get_environment_breakdown',
    'get_recent_errors'
];

/**
 * Rule-based intent fallback when LLM is offline or not configured
 */
function extractIntentDeterministically(question) {
    const q = question.toLowerCase();

    if (q.includes('slow') || q.includes('latency') || q.includes('fast') || q.includes('response time')) {
        return { intent: 'get_slowest_endpoints', timeRangeHours: 24 };
    }
    if (q.includes('error') || q.includes('fail') || q.includes('500') || q.includes('400') || q.includes('exception')) {
        if (q.includes('recent') || q.includes('last') || q.includes('log')) {
            return { intent: 'get_recent_errors', limit: 10 };
        }
        return { intent: 'get_highest_error_endpoints', timeRangeHours: 24 };
    }
    if (q.includes('trend') || q.includes('traffic') || q.includes('hour') || q.includes('time series') || q.includes('volume') || q.includes('graph')) {
        return { intent: 'get_timeseries', timeRangeHours: 24 };
    }
    if (q.includes('env') || q.includes('environment') || q.includes('prod') || q.includes('dev')) {
        return { intent: 'get_environment_breakdown', timeRangeHours: 24 };
    }

    return { intent: 'get_summary', timeRangeHours: 24 };
}

/**
 * Step 1: Extracts structured intent and time range from question
 */
async function extractIntent(question) {
    const systemInstruction = `You are an AI intent classifier for an API monitoring database.
Classify the user's natural language question into one of the approved operations:
- get_summary: Overall metrics (request counts, error rate, p95 latency)
- get_slowest_endpoints: Endpoints ordered by latency
- get_highest_error_endpoints: Endpoints ordered by errors or failure rate
- get_timeseries: Traffic and latency over time
- get_environment_breakdown: Metrics grouped by environment (production, staging, dev)
- get_recent_errors: Individual recent failed API events

Respond in strict JSON:
{
  "intent": "get_summary" | "get_slowest_endpoints" | "get_highest_error_endpoints" | "get_timeseries" | "get_environment_breakdown" | "get_recent_errors",
  "timeRangeHours": number (e.g. 24, 168 for 7d),
  "limit": number (e.g. 5, 10)
}`;

    const parsed = await generateStructuredJson(systemInstruction, question);

    if (parsed && APPROVED_INTENTS.includes(parsed.intent)) {
        return {
            intent: parsed.intent,
            timeRangeHours: parsed.timeRangeHours || 24,
            limit: parsed.limit || 10
        };
    }

    return extractIntentDeterministically(question);
}

/**
 * Step 2: Executes the verified analytics function safely
 */
async function executeApprovedAnalytics(projectId, intent, options) {
    const hours = options.timeRangeHours || 24;
    const fromDate = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
    const toDate = new Date().toISOString();

    switch (intent) {
        case 'get_slowest_endpoints': {
            const endpoints = await getEndpointAnalytics(projectId, fromDate, toDate);
            // Sort by P95 response time descending
            endpoints.sort((a, b) => Number(b.p95_response_time || 0) - Number(a.p95_response_time || 0));
            return {
                data: endpoints.slice(0, options.limit || 5),
                suggestedChart: 'bar'
            };
        }
        case 'get_highest_error_endpoints': {
            const endpoints = await getEndpointAnalytics(projectId, fromDate, toDate);
            // Sort by error rate descending
            endpoints.sort((a, b) => {
                const rateA = a.request_count > 0 ? (a.error_count / a.request_count) : 0;
                const rateB = b.request_count > 0 ? (b.error_count / b.request_count) : 0;
                return rateB - rateA;
            });
            return {
                data: endpoints.slice(0, options.limit || 5),
                suggestedChart: 'bar'
            };
        }
        case 'get_timeseries': {
            const series = await getTimeSeriesAnalytics(projectId, fromDate, toDate);
            return {
                data: series,
                suggestedChart: 'area'
            };
        }
        case 'get_environment_breakdown': {
            const envs = await getEnvironmentAnalytics(projectId, fromDate, toDate);
            return {
                data: envs,
                suggestedChart: 'pie'
            };
        }
        case 'get_recent_errors': {
            const eventsRes = await getEventsByProjectId(projectId, options.limit || 10, 0);
            const errorEvents = eventsRes.events.filter(e => e.status_code >= 400);
            return {
                data: errorEvents,
                suggestedChart: 'table'
            };
        }
        case 'get_summary':
        default: {
            const summary = await getAnalyticsSummary(projectId, fromDate, toDate);
            return {
                data: summary,
                suggestedChart: 'kpi'
            };
        }
    }
}

/**
 * Step 3: Formats natural language answer grounded in real data
 */
async function formatGroundedAnswer(question, intent, analyticsResult) {
    const data = analyticsResult.data;

    // First attempt formatting with Gemini if available
    const systemInstruction = `You are MetricsPulse Copilot, a developer API analytics assistant.
Given the user's question and the real backend metrics retrieved from PostgreSQL, provide a clear, concise, 2-3 sentence answer.
CRITICAL RULES:
1. Ground all statements strictly in the supplied data. Never hallucinate numbers.
2. Quote exact numbers (e.g., "1850ms", "6 requests", "100% error rate").
3. If data is empty or zero, state that clearly.`;

    const promptText = `User Question: "${question}"\nIntent: ${intent}\nMetrics Data: ${JSON.stringify(data, null, 2)}`;
    const aiAnswer = await generateText(systemInstruction, promptText);

    if (aiAnswer && aiAnswer.trim().length > 0) {
        return {
            answer: aiAnswer.trim(),
            source: 'gemini-2.5-flash'
        };
    }

    // High quality deterministic answer generator
    let answer = "";
    if (intent === 'get_slowest_endpoints') {
        if (!data || data.length === 0) {
            answer = "No endpoint traffic recorded in the selected time range.";
        } else {
            const top = data[0];
            answer = `The slowest endpoint is ${top.endpoint} with a P95 response time of ${Math.round(top.p95_response_time || top.avg_response_time || 0)}ms across ${top.request_count} requests.`;
            if (data.length > 1) {
                answer += ` Followed by ${data[1].endpoint} (${Math.round(data[1].p95_response_time || data[1].avg_response_time || 0)}ms).`;
            }
        }
    } else if (intent === 'get_highest_error_endpoints') {
        if (!data || data.length === 0) {
            answer = "No endpoint errors recorded in the selected time range.";
        } else {
            const top = data[0];
            const errorRate = top.request_count > 0 ? Math.round((top.error_count / top.request_count) * 100) : 0;
            answer = `The endpoint with the highest error rate is ${top.endpoint} with ${errorRate}% failure rate (${top.error_count} failed out of ${top.request_count} total requests).`;
        }
    } else if (intent === 'get_recent_errors') {
        if (!data || data.length === 0) {
            answer = "No recent error events found in the event stream.";
        } else {
            answer = `Found ${data.length} recent error events. The most recent failure was a ${data[0].status_code} on ${data[0].endpoint} (${data[0].response_time_ms}ms).`;
        }
    } else if (intent === 'get_timeseries') {
        answer = `Retrieved hourly traffic trends covering ${data ? data.length : 0} time buckets.`;
    } else if (intent === 'get_environment_breakdown') {
        answer = `Traffic is distributed across ${data ? data.length : 0} environment(s): ${data ? data.map(e => `${e.environment} (${e.request_count} calls)`).join(', ') : 'none'}.`;
    } else {
        const total = Number(data?.total_requests || 0);
        const errors = Number(data?.error_count || 0);
        const errorRate = total > 0 ? ((errors / total) * 100).toFixed(1) : '0';
        const p95 = data?.p95_response_time ? `${Math.round(Number(data.p95_response_time))}ms` : 'N/A';
        answer = `Over the selected time window, your project handled ${total} total requests with a ${errorRate}% error rate (${errors} errors) and a P95 response time of ${p95}.`;
    }

    return {
        answer,
        source: 'deterministic-analytics-engine'
    };
}

/**
 * Main Ask MetricsPulse Entry Point
 */
async function askMetricsPulse(projectId, userId, question) {
    if (!question || typeof question !== 'string' || question.trim().length === 0) {
        const error = new Error('Question is required');
        error.statusCode = 400;
        throw error;
    }

    // 1. Verify project ownership
    await getProjectById(projectId, userId);

    // 2. Classify intent
    const { intent, timeRangeHours, limit } = await extractIntent(question.trim());

    // 3. Execute approved query
    const analyticsResult = await executeApprovedAnalytics(projectId, intent, { timeRangeHours, limit });

    // 4. Synthesize natural language answer
    const formatted = await formatGroundedAnswer(question.trim(), intent, analyticsResult);

    return {
        question: question.trim(),
        intent,
        answer: formatted.answer,
        metrics: analyticsResult.data,
        suggestedChart: analyticsResult.suggestedChart,
        groundedInMetrics: true,
        source: formatted.source
    };
}

module.exports = {
    askMetricsPulse,
};
