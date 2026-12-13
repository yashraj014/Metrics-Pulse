const pool = require("../config/database");

async function createApiKey(projectId, keyHash, name) {
    const query = `
        INSERT INTO api_keys (project_id, key_hash, name)
        VALUES ($1, $2, $3)
        RETURNING id, project_id, name, created_at, last_used_at, revoked_at;
    `;

    const values = [projectId, keyHash, name];

    const result = await pool.query(query, values);

    return result.rows[0];
}

async function findActiveApiKeyByHash(keyHash) {
    const query = `
        SELECT id, project_id, name, created_at, last_used_at, revoked_at
        FROM api_keys
        WHERE key_hash = $1
          AND revoked_at IS NULL;
    `;

    const result = await pool.query(query, [keyHash]);

    return result.rows[0] || null;
}

async function getApiKeysByProjectId(projectId) {
    const query = `
        SELECT id, project_id, name, created_at, last_used_at, revoked_at
        FROM api_keys
        WHERE project_id = $1
        ORDER BY created_at DESC;
    `;

    const result = await pool.query(query, [projectId]);

    return result.rows;
}

async function revokeApiKey(projectId, keyId) {
    const query = `
        UPDATE api_keys
        SET revoked_at = NOW()
        WHERE id = $1
          AND project_id = $2
          AND revoked_at IS NULL
        RETURNING id, project_id, name, created_at, last_used_at, revoked_at;
    `;

    const result = await pool.query(query, [keyId, projectId]);

    return result.rows[0] || null;
}

async function touchLastUsed(keyId) {
    const query = `
        UPDATE api_keys
        SET last_used_at = NOW()
        WHERE id = $1;
    `;

    await pool.query(query, [keyId]);
}

module.exports = {
    createApiKey,
    findActiveApiKeyByHash,
    getApiKeysByProjectId,
    revokeApiKey,
    touchLastUsed,
};
