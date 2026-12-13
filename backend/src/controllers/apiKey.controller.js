const apiKeyService = require('../services/apiKey.service');

async function createApiKey(req, res) {
    try {
        const { projectId } = req.params;
        const userId = req.user.userId;
        const { name } = req.body;

        const result = await apiKeyService.createApiKey(
            projectId,
            userId,
            name
        );

        return res.status(201).json({
            message: "API key created successfully",
            apiKey: result.apiKey,
            key: result.rawKey,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

async function getApiKeys(req, res) {
    try {
        const { projectId } = req.params;
        const userId = req.user.userId;

        const keys = await apiKeyService.getApiKeysByProjectId(projectId, userId);

        return res.status(200).json({
            keys,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

async function revokeApiKey(req, res) {
    try {
        const { projectId, keyId } = req.params;
        const userId = req.user.userId;

        const revokedKey = await apiKeyService.revokeApiKey(projectId, keyId, userId);

        return res.status(200).json({
            message: "API key revoked successfully",
            apiKey: revokedKey,
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong",
        });
    }
}

module.exports = {
    createApiKey,
    getApiKeys,
    revokeApiKey,
};
