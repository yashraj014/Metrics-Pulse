const apiKeyRepository = require('../repositories/apiKey.repository');
const projectRepository = require('../repositories/project.repository');

const {
    generateApiKey,
    hashApiKey
} = require('../utils/apiKey');

async function createApiKey(projectId, userId, name) {
    const project = await projectRepository.getProjectById(projectId, userId);

    if (!project) {
        const error = new Error('Project not found');
        error.statusCode = 404;
        throw error;
    }

    if (!name || name.trim().length === 0) {
        const error = new Error("API key name is required");
        error.statusCode = 400;
        throw error;
    }

    const rawKey = generateApiKey();
    const keyHash = hashApiKey(rawKey);

    const apiKey = await apiKeyRepository.createApiKey(projectId, keyHash, name.trim());

    return {
        apiKey,
        rawKey,
    };
}

async function getApiKeysByProjectId(projectId, userId) {
    const project = await projectRepository.getProjectById(projectId, userId);

    if (!project) {
        const error = new Error('Project not found');
        error.statusCode = 404;
        throw error;
    }

    const keys = await apiKeyRepository.getApiKeysByProjectId(projectId);

    return keys.map(k => ({
        ...k,
        isActive: k.revoked_at === null
    }));
}

async function revokeApiKey(projectId, keyId, userId) {
    const project = await projectRepository.getProjectById(projectId, userId);

    if (!project) {
        const error = new Error('Project not found');
        error.statusCode = 404;
        throw error;
    }

    const revokedKey = await apiKeyRepository.revokeApiKey(projectId, keyId);

    if (!revokedKey) {
        const error = new Error('API key not found or already revoked');
        error.statusCode = 404;
        throw error;
    }

    return revokedKey;
}

async function touchApiKeyUsage(keyId) {
    try {
        await apiKeyRepository.touchLastUsed(keyId);
    } catch (err) {
        console.error("Failed to update last_used_at on API key:", err.message);
    }
}

module.exports = {
    createApiKey,
    getApiKeysByProjectId,
    revokeApiKey,
    touchApiKeyUsage,
};
