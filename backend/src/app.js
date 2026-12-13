const express = require("express");
const cors = require("cors");
const { initDb } = require('./config/initDb');
const authRoutes = require('./routes/auth.routes');
const projectRoutes = require('./routes/project.routes');
const apiKeyRoutes = require('./routes/apiKey.routes');
const ingestRoutes = require("./routes/ingest.routes");
const eventRoutes = require('./routes/event.routes');
const analyticsRoute = require('./routes/analytics.routes');
const alertRoute = require('./routes/alerts.routes');
const incidentRoute = require('./routes/incidents.route');

const app = express();

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        if (process.env.ALLOW_VERCEL_PREVIEWS === "true" && origin.endsWith(".vercel.app")) {
            return callback(null, true);
        }
        return callback(new Error("CORS: Origin not allowed"));
    },
    credentials: true,
}));

app.use(express.json({ limit: "1mb" }));

app.get("/health", (req, res) => {
    res.status(200).json({
        status: "OK",
        databaseConfigured: Boolean(process.env.DATABASE_URL),
        timestamp: new Date().toISOString()
    });
});

// Lazily ensure schema exists on serverless cold starts when DATABASE_URL is configured
let dbInitPromise = null;
app.use(async (req, res, next) => {
    if (!process.env.DATABASE_URL) {
        return res.status(503).json({
            message: "Database not configured. Set DATABASE_URL in environment variables."
        });
    }
    if (!dbInitPromise) {
        dbInitPromise = initDb().catch((err) => {
            console.error("Database initialization failed:", err.message);
            dbInitPromise = null;
            throw err;
        });
    }
    try {
        await dbInitPromise;
        return next();
    } catch (err) {
        return res.status(500).json({
            message: "Database connection failed: " + err.message
        });
    }
});

// Authentication & Core Resources
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api', apiKeyRoutes);
app.use('/api', analyticsRoute);
app.use('/api', eventRoutes);
app.use('/api', alertRoute);
app.use('/api', incidentRoute);

// Ingestion & v1 API Routes
app.use('/api/v1', ingestRoutes);
app.use('/api/v1', eventRoutes);
app.use('/api/v1', analyticsRoute);
app.use('/api/v1', alertRoute);
app.use('/api/v1', incidentRoute);

module.exports = app;
