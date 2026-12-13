const express = require('express');
const {
    createAlertController,
    getAlertsController,
    getAlertByIdController,
    toggleAlertController,
    deleteAlertController,
    evaluateErrorRateAlertController,
    evaluateP95LatencyAlertController
} = require('../controllers/alerts.controller');
const { authenticateUser } = require('../middleware/auth.middleware');

const router = express.Router();

router.post('/projects/:projectId/alerts', authenticateUser, createAlertController);
router.get('/projects/:projectId/alerts', authenticateUser, getAlertsController);
router.post('/projects/:id/alerts', authenticateUser, createAlertController);
router.get('/projects/:id/alerts', authenticateUser, getAlertsController);

router.get('/projects/:projectId/alerts/:alertId', authenticateUser, getAlertByIdController);
router.patch('/projects/:projectId/alerts/:alertId/toggle', authenticateUser, toggleAlertController);
router.delete('/projects/:projectId/alerts/:alertId', authenticateUser, deleteAlertController);
router.get('/projects/:projectId/alerts/:alertId/evaluate', authenticateUser, evaluateErrorRateAlertController);
router.get('/projects/:projectId/alerts/:alertId/evaluate-p95', authenticateUser, evaluateP95LatencyAlertController);

module.exports = router;
