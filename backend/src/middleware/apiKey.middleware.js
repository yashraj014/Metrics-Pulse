const apiKeyRepository = require("../repositories/apiKey.repository");
const { hashApiKey } = require("../utils/apiKey");

async function authenticateApiKey(req, res, next) {
    const authorization = req.headers.authorization;

    if (!authorization) {
        return res.status(401).json({
            message: "API key required",
        });
    }

    const [scheme, rawKey] = authorization.trim().split(/\s+/);

    if (
        scheme?.toLowerCase() !== "bearer" ||
        !rawKey
    ) {
        return res.status(401).json({
            message: "Invalid API key format",
        });
    }

    try {
        const keyHash = hashApiKey(rawKey);

        const apiKey =
            await apiKeyRepository.findActiveApiKeyByHash(keyHash);

        if (!apiKey) {
            return res.status(401).json({
                message: "Invalid or revoked API key",
            });
        }

        req.apiKey = apiKey;
        req.projectId = apiKey.project_id;

        return next();
    } catch (error) {
        console.error("API key authentication error:", error);

        return res.status(500).json({
            message: "API key authentication failed",
        });
    }
}

module.exports = {
    authenticateApiKey,
};