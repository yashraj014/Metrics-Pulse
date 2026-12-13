require("dotenv").config({ path: __dirname + "/../.env" });
const app = require("../src/app");
const pool = require("../src/config/database");

let server;
let baseUrl;

async function request(path, options = {}) {
    const url = `${baseUrl}${path}`;
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };

    const res = await fetch(url, {
        method: options.method || "GET",
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const status = res.status;
    let data;
    try {
        data = await res.json();
    } catch {
        data = null;
    }

    return { status, data };
}

function assert(condition, message) {
    if (!condition) {
        throw new Error(`Assertion failed: ${message}`);
    }
}

async function runTests() {
    console.log("Starting MetricsPulse Backend Integration Tests...\n");

    // Start server on ephemeral port
    await new Promise((resolve) => {
        server = app.listen(0, () => {
            const port = server.address().port;
            baseUrl = `http://localhost:${port}`;
            resolve();
        });
    });

    console.log(`Test server running at ${baseUrl}`);

    try {
        // 1. Health check
        console.log("Test 1: Health check");
        const health = await request("/health");
        assert(health.status === 200, "Health check should return 200");
        assert(health.data.status === "OK", "Health status should be OK");
        console.log("  PASSED");

        // 2. User registration
        console.log("Test 2: User registration");
        const testEmail = `test_${Date.now()}@example.com`;
        const reg = await request("/api/auth/register", {
            method: "POST",
            body: {
                name: "Test Engineer",
                email: testEmail,
                password: "password123",
            },
        });
        assert(reg.status === 201, `Registration should return 201, got ${reg.status}: ${JSON.stringify(reg.data)}`);
        assert(reg.data.user.email === testEmail, "Registered email matches");
        const registeredUserId = reg.data.user.id;
        console.log("  PASSED");

        // 3. Duplicate registration check
        console.log("Test 3: Duplicate registration rejection");
        const dupReg = await request("/api/auth/register", {
            method: "POST",
            body: {
                name: "Test Engineer Duplicate",
                email: testEmail,
                password: "password123",
            },
        });
        assert(dupReg.status === 409, `Duplicate registration should return 409, got ${dupReg.status}`);
        console.log("  PASSED");

        // 4. User login
        console.log("Test 4: User login");
        const login = await request("/api/auth/login", {
            method: "POST",
            body: {
                email: testEmail,
                password: "password123",
            },
        });
        assert(login.status === 200, "Login should return 200");
        assert(!!login.data.token, "Login should return JWT token");
        assert(login.data.user.email === testEmail, "Login should return user info");
        const token = login.data.token;
        console.log("  PASSED");

        // 5. Wrong password login
        console.log("Test 5: Incorrect password rejection");
        const badLogin = await request("/api/auth/login", {
            method: "POST",
            body: {
                email: testEmail,
                password: "wrongpassword",
            },
        });
        assert(badLogin.status === 401, `Wrong password should return 401, got ${badLogin.status}`);
        console.log("  PASSED");

        // 6. Current user /me
        console.log("Test 6: Get current user profile (/api/auth/me)");
        const me = await request("/api/auth/me", {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(me.status === 200, `Current user profile should return 200, got ${me.status}`);
        assert(me.data.user.id === registeredUserId, "User ID matches");
        assert(me.data.user.name === "Test Engineer", "User name matches");
        assert(me.data.user.plan === "developer", "Default plan should be developer");
        console.log("  PASSED");

        // 6b. Update profile & upgrade plan
        console.log("Test 6b: Update profile & upgrade plan tier (/api/auth/profile)");
        const updateProf = await request("/api/auth/profile", {
            method: "PUT",
            headers: { Authorization: `Bearer ${token}` },
            body: {
                name: "Lead Test Architect",
                plan: "pro"
            }
        });
        assert(updateProf.status === 200, `Profile update should return 200, got ${updateProf.status}`);
        assert(updateProf.data.user.name === "Lead Test Architect", "Name updated");
        assert(updateProf.data.user.plan === "pro", "Plan upgraded to pro");
        console.log("  PASSED");

        // 7. Create project
        console.log("Test 7: Create project");
        const projectRes = await request("/api/projects", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: {
                name: "Test E2E Project",
                description: "Automated test project",
            },
        });
        assert(projectRes.status === 201, `Create project should return 201, got ${projectRes.status}`);
        const project = projectRes.data.project;
        assert(project.name === "Test E2E Project", "Project name matches");
        const projectId = project.id;
        console.log("  PASSED");

        // 8. List projects
        console.log("Test 8: List user projects");
        const projectsList = await request("/api/projects", {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(projectsList.status === 200, "List projects should return 200");
        assert(projectsList.data.projects.some((p) => p.id === projectId), "Created project exists in list");
        console.log("  PASSED");

        // 9. Update project
        console.log("Test 9: Update project");
        const updatedProject = await request(`/api/projects/${projectId}`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${token}` },
            body: {
                name: "Updated Test Project",
                description: "Updated description",
            },
        });
        assert(updatedProject.status === 200, "Update project should return 200");
        assert(updatedProject.data.project.name === "Updated Test Project", "Project name was updated");
        console.log("  PASSED");

        // 10. Generate API key
        console.log("Test 10: Generate API key");
        const keyRes = await request(`/api/projects/${projectId}/keys`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: {
                name: "Test Automation Key",
            },
        });
        assert(keyRes.status === 201, `Generate key should return 201, got ${keyRes.status}`);
        assert(!!keyRes.data.key, "Response contains raw key");
        assert(keyRes.data.key.startsWith("mp_live_"), "Key format is mp_live_...");
        const rawKey = keyRes.data.key;
        const keyId = keyRes.data.apiKey.id;
        console.log("  PASSED");

        // 11. List API keys
        console.log("Test 11: List API keys for project");
        const keysList = await request(`/api/projects/${projectId}/keys`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(keysList.status === 200, "List keys should return 200");
        assert(keysList.data.keys.some((k) => k.id === keyId), "Generated key appears in list");
        assert(keysList.data.keys.every((k) => k.key_hash === undefined), "Key hash is NOT exposed in response");
        console.log("  PASSED");

        // 12. Test API key auth
        console.log("Test 12: Validate active API key");
        const keyAuth = await request("/api/test-api-key", {
            headers: { Authorization: `Bearer ${rawKey}` },
        });
        assert(keyAuth.status === 200, `Active key should authenticate, got ${keyAuth.status}`);
        assert(keyAuth.data.projectId === projectId, "Key belongs to expected project");
        console.log("  PASSED");

        // 13. Ingest event with camelCase payload
        console.log("Test 13: Ingest event (camelCase support)");
        const ingestCamel = await request("/api/v1/ingest", {
            method: "POST",
            headers: { Authorization: `Bearer ${rawKey}` },
            body: {
                endpoint: "/api/test-endpoint",
                method: "POST",
                statusCode: 201,
                responseTime: 135,
                environment: "testing",
            },
        });
        assert(ingestCamel.status === 201, `Ingest with camelCase should return 201, got ${ingestCamel.status}`);
        assert(ingestCamel.data.event.response_time_ms === 135, "Response time correctly saved");
        console.log("  PASSED");

        // 14. Ingest event with snake_case payload
        console.log("Test 14: Ingest event (snake_case support)");
        const ingestSnake = await request("/api/v1/ingest", {
            method: "POST",
            headers: { Authorization: `Bearer ${rawKey}` },
            body: {
                endpoint: "/api/test-endpoint",
                method: "GET",
                status_code: 500,
                response_time_ms: 450,
                environment: "testing",
            },
        });
        assert(ingestSnake.status === 201, `Ingest with snake_case should return 201, got ${ingestSnake.status}`);
        console.log("  PASSED");

        // 15. Ingestion with invalid event
        console.log("Test 15: Ingestion validation rejection (invalid status code)");
        const badIngest = await request("/api/v1/ingest", {
            method: "POST",
            headers: { Authorization: `Bearer ${rawKey}` },
            body: {
                endpoint: "/api/test",
                method: "GET",
                statusCode: 999, // invalid status code
                responseTime: 100,
                environment: "testing",
            },
        });
        assert(badIngest.status === 400, `Bad ingest should return 400, got ${badIngest.status}`);
        console.log("  PASSED");

        // 16. Verify API key last_used_at updated
        console.log("Test 16: Verify API key last_used_at is updated");
        await new Promise((r) => setTimeout(r, 200));
        const updatedKeysList = await request(`/api/projects/${projectId}/keys`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        const keyRecord = updatedKeysList.data.keys.find((k) => k.id === keyId);
        assert(keyRecord && keyRecord.last_used_at !== null, "last_used_at was updated");
        console.log("  PASSED");

        // 17. Project-scoped Analytics Summary via User JWT
        console.log("Test 17: User JWT analytics summary");
        const summary = await request(`/api/projects/${projectId}/analytics/summary`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(summary.status === 200, `Analytics summary should return 200, got ${summary.status}`);
        assert(summary.data.total_requests >= 2, `Total requests should be at least 2, got ${summary.data.total_requests}`);
        assert(summary.data.error_count >= 1, `Error count should be at least 1, got ${summary.data.error_count}`);
        assert(summary.data.error_rate > 0, `Error rate should be > 0, got ${summary.data.error_rate}`);
        console.log("  PASSED");

        // 18. Project-scoped Endpoint Analytics via User JWT
        console.log("Test 18: User JWT endpoint analytics");
        const epAnalytics = await request(`/api/projects/${projectId}/analytics/endpoint`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(epAnalytics.status === 200, "Endpoint analytics should return 200");
        assert(epAnalytics.data.some((e) => e.endpoint === "/api/test-endpoint"), "Endpoint appears in analytics");
        console.log("  PASSED");

        // 19. Project-scoped Event Stream via User JWT
        console.log("Test 19: User JWT project events listing");
        const eventsList = await request(`/api/projects/${projectId}/events`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(eventsList.status === 200, "Events list should return 200");
        assert(eventsList.data.events.length >= 2, "Events list has ingested events");
        console.log("  PASSED");

        // 20. Ingest anomaly traffic for Statistical Anomaly Detection
        console.log("Test 20: Ingest anomalous events for /api/checkout (latency spike + error surge)");
        for (let i = 0; i < 6; i++) {
            await request("/api/v1/ingest", {
                method: "POST",
                headers: { Authorization: `Bearer ${rawKey}` },
                body: {
                    endpoint: "/api/checkout",
                    method: "POST",
                    statusCode: 503,
                    responseTime: 1850, // severe latency spike
                    environment: "production",
                },
            });
        }
        console.log("  PASSED");

        // 21. Trigger Statistical Anomaly Detection Scan
        console.log("Test 21: Trigger on-demand anomaly detection scan");
        const anomalyScan = await request(`/api/projects/${projectId}/anomalies/detect`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: {
                observedMinutes: 15,
                minObservedRequests: 5,
            },
        });
        assert(anomalyScan.status === 200, `Anomaly scan should return 200, got ${anomalyScan.status}`);
        assert(anomalyScan.data.detectedCount >= 1, `Should detect at least 1 anomaly, got ${anomalyScan.data.detectedCount}`);
        const foundAnomaly = anomalyScan.data.anomalies.find((a) => a.endpoint === "/api/checkout");
        assert(foundAnomaly !== undefined, "Detected anomaly on /api/checkout");
        assert(foundAnomaly.severity === "critical" || foundAnomaly.severity === "high", "Anomaly severity is high/critical");
        assert(foundAnomaly.baseline !== undefined && foundAnomaly.observed !== undefined, "Anomaly has baseline and observed metrics");
        console.log("  PASSED");

        // 22. List Incidents generated from Anomalies
        console.log("Test 22: List project incidents");
        const incidentsList = await request(`/api/projects/${projectId}/incidents`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(incidentsList.status === 200, `List incidents should return 200, got ${incidentsList.status}`);
        assert(incidentsList.data.count >= 1, `Incidents count should be at least 1, got ${incidentsList.data.count}`);
        const activeIncident = incidentsList.data.incidents.find((inc) => inc.endpoint === "/api/checkout");
        assert(activeIncident !== undefined, "Incident on /api/checkout exists");
        assert(activeIncident.status === "open", "Incident is in 'open' status");
        assert(activeIncident.evidence !== null, "Incident contains structured evidence snapshot");
        const incidentId = activeIncident.id;
        console.log("  PASSED");

        // 23. Get Incident by ID
        console.log("Test 23: Retrieve incident details");
        const incidentDetail = await request(`/api/projects/${projectId}/incidents/${incidentId}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(incidentDetail.status === 200, `Get incident detail should return 200, got ${incidentDetail.status}`);
        assert(incidentDetail.data.id === incidentId, "Incident ID matches");
        assert(incidentDetail.data.severity === activeIncident.severity, "Incident severity matches");
        console.log("  PASSED");

        // 24. Acknowledge Incident
        console.log("Test 24: Acknowledge incident");
        const ackRes = await request(`/api/projects/${projectId}/incidents/${incidentId}/acknowledge`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(ackRes.status === 200, `Acknowledge incident should return 200, got ${ackRes.status}`);
        assert(ackRes.data.incident.status === "acknowledged", "Status updated to 'acknowledged'");
        assert(ackRes.data.incident.acknowledged_at !== null, "acknowledged_at timestamp is set");
        console.log("  PASSED");

        // 25. Duplicate Anomaly Scan Protection
        console.log("Test 25: Duplicate anomaly protection (does not spawn duplicate incident)");
        const beforeRescan = await request(`/api/projects/${projectId}/incidents`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        const countBefore = beforeRescan.data.incidents.length;

        await request(`/api/projects/${projectId}/anomalies/detect`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: { observedMinutes: 15, minObservedRequests: 5 },
        });

        const afterRescan = await request(`/api/projects/${projectId}/incidents`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        const countAfter = afterRescan.data.incidents.length;
        assert(countAfter === countBefore, `Rescan should not create duplicate incidents (before: ${countBefore}, after: ${countAfter})`);
        console.log("  PASSED");

        // 26. Resolve Incident
        console.log("Test 26: Resolve incident");
        const resolveRes = await request(`/api/projects/${projectId}/incidents/${incidentId}/resolve`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(resolveRes.status === 200, `Resolve incident should return 200, got ${resolveRes.status}`);
        assert(resolveRes.data.incident.status === "resolved", "Status updated to 'resolved'");
        assert(resolveRes.data.incident.resolved_at !== null, "resolved_at timestamp is set");
        console.log("  PASSED");

        // 27. Filter Incidents by Status
        console.log("Test 27: Filter incidents by status=resolved");
        const resolvedList = await request(`/api/projects/${projectId}/incidents?status=resolved`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(resolvedList.status === 200, "Filter resolved incidents should return 200");
        assert(resolvedList.data.incidents.every((inc) => inc.status === "resolved"), "All returned incidents are resolved");
        console.log("  PASSED");

        // 28. AI-Powered Incident Investigation
        console.log("Test 28: AI Incident Investigation");
        const aiInvRes = await request(`/api/projects/${projectId}/incidents/${incidentId}/investigate`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(aiInvRes.status === 200, `AI Investigation should return 200, got ${aiInvRes.status}`);
        const inv = aiInvRes.data.investigation;
        assert(typeof inv.summary === "string" && inv.summary.length > 0, "Investigation contains summary");
        assert(typeof inv.whatHappened === "string", "Investigation contains whatHappened");
        assert(typeof inv.whenHappened === "string", "Investigation contains whenHappened");
        assert(Array.isArray(inv.affectedEndpoints), "Investigation contains affectedEndpoints array");
        assert(Array.isArray(inv.hypotheses) && inv.hypotheses.length > 0, "Investigation contains hypotheses");
        assert(Array.isArray(inv.investigationSteps) && inv.investigationSteps.length > 0, "Investigation contains investigationSteps");
        assert(Array.isArray(inv.remediation) && inv.remediation.length > 0, "Investigation contains remediation");
        assert(typeof inv.uncertaintyDisclaimer === "string", "Investigation contains uncertaintyDisclaimer");
        assert(inv.source !== undefined, "Investigation reports source");

        // Verify investigation is cached on the incident in DB
        const refreshedIncident = await request(`/api/projects/${projectId}/incidents/${incidentId}`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(refreshedIncident.data.ai_summary !== null, "Incident has cached ai_summary in DB");
        assert(refreshedIncident.data.ai_investigation !== null, "Incident has cached ai_investigation in DB");
        console.log("  PASSED");

        // 29. Natural Language Analytics: Highest Error Rate Question
        console.log("Test 29: Natural Language Analytics (error query)");
        const nlErrorRes = await request(`/api/projects/${projectId}/analytics/ask`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: {
                question: "Which endpoint had the highest error rate?",
            },
        });
        assert(nlErrorRes.status === 200, `NL Analytics should return 200, got ${nlErrorRes.status}`);
        assert(nlErrorRes.data.intent === "get_highest_error_endpoints", "Correct intent classified");
        assert(nlErrorRes.data.groundedInMetrics === true, "Marked as grounded in metrics");
        assert(typeof nlErrorRes.data.answer === "string" && nlErrorRes.data.answer.length > 0, "Returns non-empty narrative answer");
        console.log("  PASSED");

        // 30. Natural Language Analytics: Slowest Endpoint Question
        console.log("Test 30: Natural Language Analytics (latency query)");
        const nlSlowRes = await request(`/api/projects/${projectId}/analytics/ask`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: {
                question: "What was our slowest endpoint?",
            },
        });
        assert(nlSlowRes.status === 200, `NL Slowest should return 200, got ${nlSlowRes.status}`);
        assert(nlSlowRes.data.intent === "get_slowest_endpoints", "Correct intent classified");
        assert(nlSlowRes.data.metrics.length > 0, "Returns real endpoint metrics array");
        console.log("  PASSED");

        // 31. Natural Language Analytics: Empty Question Validation
        console.log("Test 31: Natural Language Analytics (empty question validation)");
        const nlBadRes = await request(`/api/projects/${projectId}/analytics/ask`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: {
                question: "   ",
            },
        });
        assert(nlBadRes.status === 400, `Empty question should return 400, got ${nlBadRes.status}`);
        console.log("  PASSED");

        // 32. Revoke API key
        console.log("Test 32: Revoke API key");
        const revokeRes = await request(`/api/projects/${projectId}/keys/${keyId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(revokeRes.status === 200, `Revoke key should return 200, got ${revokeRes.status}`);
        console.log("  PASSED");

        // 33. Verify revoked API key is rejected
        console.log("Test 33: Verify revoked API key rejection on ingest");
        const revokedIngest = await request("/api/v1/ingest", {
            method: "POST",
            headers: { Authorization: `Bearer ${rawKey}` },
            body: {
                endpoint: "/api/test",
                method: "GET",
                statusCode: 200,
                responseTime: 100,
                environment: "testing",
            },
        });
        assert(revokedIngest.status === 401, `Revoked key ingest should return 401, got ${revokedIngest.status}`);
        console.log("  PASSED");

        // 34. Cross-user project access & NL analytics isolation
        console.log("Test 34: Cross-user project access prevention");
        const user2Email = `other_${Date.now()}@example.com`;
        const user2Reg = await request("/api/auth/register", {
            method: "POST",
            body: {
                name: "Other User",
                email: user2Email,
                password: "password123",
            },
        });
        const user2Login = await request("/api/auth/login", {
            method: "POST",
            body: {
                email: user2Email,
                password: "password123",
            },
        });
        const user2Token = user2Login.data.token;

        const unauthorizedGet = await request(`/api/projects/${projectId}`, {
            headers: { Authorization: `Bearer ${user2Token}` },
        });
        assert(unauthorizedGet.status === 404, `User 2 should NOT access User 1 project (got ${unauthorizedGet.status})`);

        const unauthorizedIncident = await request(`/api/projects/${projectId}/incidents/${incidentId}`, {
            headers: { Authorization: `Bearer ${user2Token}` },
        });
        assert(unauthorizedIncident.status === 404, `User 2 should NOT access User 1 incident (got ${unauthorizedIncident.status})`);

        const unauthorizedNl = await request(`/api/projects/${projectId}/analytics/ask`, {
            method: "POST",
            headers: { Authorization: `Bearer ${user2Token}` },
            body: { question: "What are the errors?" },
        });
        assert(unauthorizedNl.status === 404, `User 2 should NOT query User 1 analytics via NL (got ${unauthorizedNl.status})`);
        console.log("  PASSED");

        // 35. Simulate traffic & filtered event query
        console.log("Test 35: Simulate traffic and filter events");
        const simRes = await request(`/api/projects/${projectId}/events/simulate`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: { scenario: "healthy", environment: "staging" },
        });
        assert(simRes.status === 201, `Simulate traffic should return 201, got ${simRes.status}`);
        assert(simRes.data.count === 12, `Expected 12 simulated events, got ${simRes.data.count}`);

        const filteredEvents = await request(`/api/projects/${projectId}/events?environment=staging&method=GET`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(filteredEvents.status === 200, "Filtered events should return 200");
        assert(
            filteredEvents.data.events.length > 0 &&
            filteredEvents.data.events.every((e) => e.environment === "staging" && e.method === "GET"),
            "All returned events match staging & GET filters"
        );
        console.log("  PASSED");

        // 36. Alert rule create, toggle, ownership check, delete
        console.log("Test 36: Alert rules CRUD & cross-tenant isolation");
        const createAlertRes = await request(`/api/projects/${projectId}/alerts`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: {
                name: "High Error Rate",
                type: "error_rate",
                threshold: 10,
                time_window: "15 minutes",
            },
        });
        assert(createAlertRes.status === 201, `Create alert should return 201, got ${createAlertRes.status}`);
        const alertId = createAlertRes.data.id;

        const unauthorizedAlert = await request(`/api/projects/${projectId}/alerts`, {
            headers: { Authorization: `Bearer ${user2Token}` },
        });
        assert(unauthorizedAlert.status === 404, `User 2 should NOT view User 1 alerts (got ${unauthorizedAlert.status})`);

        const toggleAlertRes = await request(`/api/projects/${projectId}/alerts/${alertId}/toggle`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(toggleAlertRes.status === 200 && toggleAlertRes.data.enabled === false, "Alert toggled to disabled");

        const deleteAlertRes = await request(`/api/projects/${projectId}/alerts/${alertId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(deleteAlertRes.status === 200, "Alert deleted successfully");
        console.log("  PASSED");

        // 37. Delete project cleanup
        console.log("Test 37: Delete project");
        const deleteRes = await request(`/api/projects/${projectId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
        });
        assert(deleteRes.status === 200, `Delete project should return 200, got ${deleteRes.status}`);
        console.log("  PASSED");

        console.log("\n=============================================");
        console.log("ALL 37 INTEGRATION TESTS PASSED SUCCESSFULLY!");
        console.log("=============================================\n");
    } finally {
        if (server) {
            server.close();
        }
        await pool.end();
    }
}

runTests().catch((err) => {
    console.error("\nTEST SUITE FAILED:", err);
    process.exit(1);
});
