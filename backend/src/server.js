require("dotenv").config();

const app = require("./app");
const { initDb } = require("./config/initDb");
const { runMonitoringCycle } = require("./services/monitoring.service");

const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        await initDb();
        console.log("Database schema verified.");
    } catch (err) {
        console.error("Warning: Database initialization failed:", err.message);
    }

    app.listen(PORT, () => {
        console.log(`MetricsPulse server running on port ${PORT}`);

        // Run first monitoring cycle after server starts
        runMonitoringCycle();

        // Schedule monitoring cycle every 60 seconds
        setInterval(() => {
            runMonitoringCycle();
        }, 60 * 1000);
    });
}

startServer();
