const {
    getAnalyticsSummary,
    getEndpointAnalytics,
    getTimeSeriesAnalytics,
    getEnvironmentAnalytics
} = require('../repositories/analytics.repository');

function validateDateRange(from, to) {
    const startDate = from ? new Date(from) : null;
    const endDate = to ? new Date(to) : null;

    if (from && Number.isNaN(startDate.getTime())) {
        const error = new Error("Invalid date");
        error.statusCode = 400;
        throw error;
    }

    if (to && Number.isNaN(endDate.getTime())) {
        const error = new Error("Invalid date");
        error.statusCode = 400;
        throw error;
    }

    if (startDate && endDate && startDate > endDate) {
        const error = new Error("Invalid range of date");
        error.statusCode = 400;
        throw error;
    }

    return { startDate, endDate };
}

function chooseTimeBucket(startDate, endDate) {
    if (!startDate) return 'hour';
    const endMs = endDate ? endDate.getTime() : Date.now();
    const diffHours = (endMs - startDate.getTime()) / (1000 * 60 * 60);
    if (diffHours <= 2) return 'minute';
    if (diffHours > 24 * 7) return 'day';
    return 'hour';
}

async function analyticsSummary(projectId, from, to, environment) {
    validateDateRange(from, to);

    const data = await getAnalyticsSummary(projectId, from, to, environment);
    const totalRequests = Number(data.total_requests);
    const errorCount = Number(data.error_count);

    return {
        total_requests: totalRequests,
        avg_response_time: data.avg_response_time === null ? null : Number(data.avg_response_time),
        success_count: Number(data.success_count),
        error_count: errorCount,
        error_rate: totalRequests === 0 ? 0 : (errorCount / totalRequests) * 100,
        p50_response_time: data.p50_response_time === null ? null : Number(data.p50_response_time),
        p95_response_time: data.p95_response_time === null ? null : Number(data.p95_response_time),
        p99_response_time: data.p99_response_time === null ? null : Number(data.p99_response_time),
        status_codes: {
            status_2xx: Number(data.status_2xx),
            status_3xx: Number(data.status_3xx),
            status_4xx: Number(data.status_4xx),
            status_5xx: Number(data.status_5xx)
        }
    };
}

async function endpointAnalytics(projectId, from, to, environment) {
    validateDateRange(from, to);

    const data = await getEndpointAnalytics(projectId, from, to, environment);

    return data.map((row) => {
        const totalRequests = Number(row.request_count);
        const errorCount = Number(row.error_count);
        return {
            endpoint: row.endpoint,
            request_count: totalRequests,
            avg_response_time: row.avg_response_time === null ? null : Number(row.avg_response_time),
            p95_response_time: row.p95_response_time === null ? null : Number(row.p95_response_time),
            p99_response_time: row.p99_response_time === null ? null : Number(row.p99_response_time),
            error_count: errorCount,
            error_rate: totalRequests === 0 ? 0 : (errorCount / totalRequests) * 100
        };
    });
}

async function timeSeriesAnalytics(projectId, from, to, environment) {
    const { startDate, endDate } = validateDateRange(from, to);
    const granularity = chooseTimeBucket(startDate, endDate);

    const data = await getTimeSeriesAnalytics(projectId, from, to, environment, granularity);

    return data.map((row) => ({
        time: row.time,
        granularity,
        request_count: Number(row.request_count),
        error_count: Number(row.error_count),
        avg_response_time: row.avg_response_time === null ? null : Number(row.avg_response_time)
    }));
}

async function environmentAnalytics(projectId, from, to) {
    validateDateRange(from, to);

    const data = await getEnvironmentAnalytics(projectId, from, to);

    return data.map((row) => {
        const totalRequests = Number(row.request_count);
        const errorCount = Number(row.error_count);
        return {
            environment: row.environment,
            request_count: totalRequests,
            error_count: errorCount,
            error_rate: totalRequests === 0 ? 0 : (errorCount / totalRequests) * 100,
            avg_response_time: row.avg_response_time === null ? null : Number(row.avg_response_time)
        };
    });
}

module.exports = {
    analyticsSummary,
    endpointAnalytics,
    timeSeriesAnalytics,
    environmentAnalytics,
};
