const express = require('express');
const { authenticateApiKey } = require('../middleware/apiKey.middleware');
const { authenticateUser } = require('../middleware/auth.middleware');

const {
    getAnalytics,
    getEndpointAnalytics,
    getTimeSeriesAnalytics,
    getEnvironmentAnalytics,
    askAnalyticsController,
} = require('../controllers/analytics.controller');

const router = express.Router();

// Dashboard user-authenticated routes
router.get('/projects/:projectId/analytics/summary', authenticateUser, getAnalytics);
router.get('/projects/:projectId/analytics/endpoint', authenticateUser, getEndpointAnalytics);
router.get('/projects/:projectId/analytics/timeseries', authenticateUser, getTimeSeriesAnalytics);
router.get('/projects/:projectId/analytics/environment', authenticateUser, getEnvironmentAnalytics);

// Natural Language Analytics ("Ask MetricsPulse")
router.post('/projects/:projectId/analytics/ask', authenticateUser, askAnalyticsController);

// Programmatic API key-authenticated routes
router.get('/analytics/summary', authenticateApiKey, getAnalytics);
router.get('/analytics/endpoint', authenticateApiKey, getEndpointAnalytics);
router.get('/analytics/timeseries', authenticateApiKey, getTimeSeriesAnalytics);
router.get('/analytics/environment', authenticateApiKey, getEnvironmentAnalytics);

module.exports = router;
