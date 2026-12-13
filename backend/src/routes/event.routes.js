const express = require('express');
const router = express.Router();

const { authenticateApiKey } = require('../middleware/apiKey.middleware');
const { authenticateUser } = require('../middleware/auth.middleware');
const { getEvents, simulateEvents, ingestTestEvent } = require('../controllers/event.controller');

// Dashboard user-authenticated routes
router.get('/projects/:projectId/events', authenticateUser, getEvents);
router.post('/projects/:projectId/events/simulate', authenticateUser, simulateEvents);
router.post('/projects/:projectId/events/test', authenticateUser, ingestTestEvent);

// Programmatic API key-authenticated route
router.get('/events', authenticateApiKey, getEvents);

module.exports = router;
