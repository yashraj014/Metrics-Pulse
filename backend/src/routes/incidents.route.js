const express = require('express');

const {
    createIncidentController,
    getIncidentsByProjectIdController,
    getIncidentByIdController,
    acknowledgeIncidentController,
    resolveIncidentController,
    detectAnomaliesController,
    investigateIncidentController,
} = require('../controllers/incidents.controller');

const {
    authenticateUser
} = require('../middleware/auth.middleware');

const router = express.Router();

// Project Incidents CRUD & Actions
router.post(
    '/projects/:projectId/incidents',
    authenticateUser,
    createIncidentController
);

router.get(
    '/projects/:projectId/incidents',
    authenticateUser,
    getIncidentsByProjectIdController
);

router.get(
    '/projects/:projectId/incidents/:incidentId',
    authenticateUser,
    getIncidentByIdController
);

router.patch(
    '/projects/:projectId/incidents/:incidentId/acknowledge',
    authenticateUser,
    acknowledgeIncidentController
);
router.post(
    '/projects/:projectId/incidents/:incidentId/acknowledge',
    authenticateUser,
    acknowledgeIncidentController
);

router.patch(
    '/projects/:projectId/incidents/:incidentId/resolve',
    authenticateUser,
    resolveIncidentController
);
router.post(
    '/projects/:projectId/incidents/:incidentId/resolve',
    authenticateUser,
    resolveIncidentController
);

// AI Incident Investigation
router.post(
    '/projects/:projectId/incidents/:incidentId/investigate',
    authenticateUser,
    investigateIncidentController
);

// On-demand Anomaly Detection Scan
router.post(
    '/projects/:projectId/anomalies/detect',
    authenticateUser,
    detectAnomaliesController
);

module.exports = router;
