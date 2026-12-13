const eventRepository = require('../repositories/event.repository');
const ingestService = require('./ingest.service');

const DEMO_ROUTES = [
    { endpoint: '/api/v1/products', method: 'GET', baseMs: 42 },
    { endpoint: '/api/v1/users/me', method: 'GET', baseMs: 30 },
    { endpoint: '/api/v1/auth/login', method: 'POST', baseMs: 115 },
    { endpoint: '/api/v1/orders', method: 'GET', baseMs: 85 },
    { endpoint: '/api/v1/checkout', method: 'POST', baseMs: 190 },
];

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function getEvents(projectId, limit, offset, filters = {}) {
    const actualLimit = limit === undefined ? 25 : Number(limit);
    const actualOffset = offset === undefined ? 0 : Number(offset);

    if (!Number.isInteger(actualLimit) || actualLimit < 1 || actualLimit > 100) {
        const error = new Error("Please provide a valid limit value");
        error.statusCode = 400;
        throw error;
    }

    if (!Number.isInteger(actualOffset) || actualOffset < 0) {
        const error = new Error("Please provide a valid offset value");
        error.statusCode = 400;
        throw error;
    }

    const result = await eventRepository.getEventsByProjectId(
        projectId,
        actualLimit,
        actualOffset,
        filters
    );

    return {
        events: result.events,
        pagination: {
            limit: actualLimit,
            offset: actualOffset,
            total: result.total
        }
    };
}

/**
 * Generates realistic telemetry events directly from the dashboard
 * so users and interviewers can immediately see charts, anomaly detection,
 * and AI investigations in action without external scripts.
 */
async function simulateTraffic(projectId, scenario = 'healthy', environment = 'production') {
    const env = environment && environment !== 'all' ? environment : 'production';
    const eventsToCreate = [];
    const now = Date.now();

    if (scenario === 'latency_spike') {
        for (let i = 0; i < 8; i++) {
            eventsToCreate.push({
                endpoint: '/api/v1/checkout',
                method: 'POST',
                statusCode: i % 4 === 0 ? 504 : 200,
                responseTime: randomInt(1100, 2400),
                environment: env,
                timestamp: new Date(now - randomInt(0, 120) * 1000).toISOString(),
            });
        }
        for (let i = 0; i < 4; i++) {
            const route = DEMO_ROUTES[i % DEMO_ROUTES.length];
            eventsToCreate.push({
                endpoint: route.endpoint,
                method: route.method,
                statusCode: 200,
                responseTime: randomInt(25, 110),
                environment: env,
                timestamp: new Date(now - randomInt(0, 180) * 1000).toISOString(),
            });
        }
    } else if (scenario === 'error_surge') {
        for (let i = 0; i < 8; i++) {
            eventsToCreate.push({
                endpoint: '/api/v1/payments/charge',
                method: 'POST',
                statusCode: i % 2 === 0 ? 500 : 503,
                responseTime: randomInt(220, 680),
                environment: env,
                timestamp: new Date(now - randomInt(0, 120) * 1000).toISOString(),
            });
        }
        for (let i = 0; i < 4; i++) {
            eventsToCreate.push({
                endpoint: '/api/v1/products',
                method: 'GET',
                statusCode: 200,
                responseTime: randomInt(30, 80),
                environment: env,
                timestamp: new Date(now - randomInt(0, 180) * 1000).toISOString(),
            });
        }
    } else {
        for (let i = 0; i < 12; i++) {
            const route = DEMO_ROUTES[i % DEMO_ROUTES.length];
            const isClientErr = i === 11;
            eventsToCreate.push({
                endpoint: route.endpoint,
                method: route.method,
                statusCode: isClientErr ? 404 : (route.method === 'POST' ? 201 : 200),
                responseTime: Math.max(12, route.baseMs + randomInt(-15, 35)),
                environment: env,
                timestamp: new Date(now - randomInt(0, 300) * 1000).toISOString(),
            });
        }
    }

    const created = await Promise.all(
        eventsToCreate.map((evt) => ingestService.ingestEvent(projectId, evt))
    );

    return {
        scenario,
        count: created.length,
        events: created,
    };
}

module.exports = {
    getEvents,
    simulateTraffic,
};
