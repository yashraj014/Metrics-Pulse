const express = require('express');
const apiKeyController = require('../controllers/apiKey.controller');
const { authenticateUser } = require('../middleware/auth.middleware');
const { authenticateApiKey } = require('../middleware/apiKey.middleware');

const router = express.Router();

router.post("/projects/:projectId/keys", authenticateUser, apiKeyController.createApiKey);
router.get("/projects/:projectId/keys", authenticateUser, apiKeyController.getApiKeys);
router.delete("/projects/:projectId/keys/:keyId", authenticateUser, apiKeyController.revokeApiKey);
router.post("/projects/:projectId/keys/:keyId/revoke", authenticateUser, apiKeyController.revokeApiKey);

router.get(
    "/test-api-key",
    authenticateApiKey,
    (req, res) => {
        res.json({
            message: "API key is valid",
            projectId: req.projectId,
        });
    }
);

module.exports = router;
