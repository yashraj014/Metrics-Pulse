/**
 * MetricsPulse — External Backend Ingestion Demo Script
 * Demonstrates how an external microservice or backend application sends
 * telemetry events to MetricsPulse using standard fetch / HTTP POST.
 * 
 * Usage:
 *   node examples/ingest_events_demo.js <YOUR_API_KEY> [optional: http://localhost:5000]
 */

const API_KEY = process.argv[2] || process.env.METRICSPULSE_API_KEY;
const BASE_URL = process.argv[3] || 'http://localhost:5000';

if (!API_KEY) {
    console.error('Error: Please provide your MetricsPulse API key.');
    console.error('Usage: node examples/ingest_events_demo.js mp_live_your_key_here');
    process.exit(1);
}

const ENDPOINTS = [
    { path: '/api/v1/auth/login', methods: ['POST'], weight: 0.25, baseLatency: 120, errorChance: 0.05 },
    { path: '/api/v1/products', methods: ['GET'], weight: 0.40, baseLatency: 45, errorChance: 0.01 },
    { path: '/api/v1/checkout', methods: ['POST'], weight: 0.15, baseLatency: 280, errorChance: 0.08 },
    { path: '/api/v1/reports/pdf', methods: ['GET'], weight: 0.10, baseLatency: 750, errorChance: 0.02 },
    { path: '/api/v1/users/me', methods: ['GET'], weight: 0.10, baseLatency: 35, errorChance: 0.01 },
];

function pickEndpoint() {
    const r = Math.random();
    let cumulative = 0;
    for (const ep of ENDPOINTS) {
        cumulative += ep.weight;
        if (r <= cumulative) return ep;
    }
    return ENDPOINTS[0];
}

async function sendEvent(event) {
    const res = await fetch(`${BASE_URL}/api/v1/ingest`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${API_KEY}`,
        },
        body: JSON.stringify(event),
    });

    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Ingest failed (${res.status}): ${errorText}`);
    }

    return await res.json();
}

async function simulateTraffic(count = 20) {
    console.log(`Sending ${count} simulated API events to ${BASE_URL}/api/v1/ingest...`);

    let sent = 0;
    let failed = 0;

    for (let i = 0; i < count; i++) {
        const ep = pickEndpoint();
        const isError = Math.random() < ep.errorChance;
        const statusCode = isError ? (Math.random() < 0.5 ? 500 : 503) : 200;
        
        // Add random jitter to latency
        const latency = isError
            ? Math.round(ep.baseLatency * 3 + Math.random() * 500)
            : Math.round(ep.baseLatency + (Math.random() - 0.5) * (ep.baseLatency * 0.4));

        const payload = {
            endpoint: ep.path,
            method: ep.methods[0],
            statusCode,
            responseTime: Math.max(10, latency),
            environment: 'production',
            timestamp: new Date().toISOString(),
        };

        try {
            await sendEvent(payload);
            sent++;
            process.stdout.write(`\rSent ${sent}/${count} events (Success: ${statusCode})`);
        } catch (err) {
            failed++;
            console.error(`\nFailed:`, err.message);
        }

        // Small interval between requests
        await new Promise((r) => setTimeout(r, 100));
    }

    console.log(`\n\nSimulation complete! ${sent} events ingested successfully (${failed} failures).`);
}

simulateTraffic(30);
