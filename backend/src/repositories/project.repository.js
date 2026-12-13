const pool = require("../config/database");

async function createProject(userId, name, description) {
    const query = `
        INSERT INTO projects (user_id, name, description)
        VALUES ($1, $2, $3)
        RETURNING id, user_id, name, description, created_at;
    `;
    const values = [userId, name, description];

    const result = await pool.query(query, values);

    return result.rows[0];
}

async function getProjectById(projectId, userId) {
    const query = `
        SELECT id, user_id, name, description, created_at 
        FROM projects 
        WHERE id = $1
        AND user_id = $2;
    `;

    const values = [projectId, userId];

    const result = await pool.query(query, values);

    return result.rows[0] || null;
}

async function getProjectsByUserId(userId) {
    const query = `
        SELECT id, user_id, name, description, created_at
        FROM projects
        WHERE user_id = $1
        ORDER BY created_at DESC;
    `;

    const result = await pool.query(query, [userId]);

    return result.rows;
}

async function updateProject(projectId, userId, name, description) {
    const query = `
        UPDATE projects
        SET name = COALESCE($3, name),
            description = COALESCE($4, description)
        WHERE id = $1 AND user_id = $2
        RETURNING id, user_id, name, description, created_at;
    `;

    const result = await pool.query(query, [projectId, userId, name, description]);

    return result.rows[0] || null;
}

async function deleteProject(projectId, userId) {
    const query = `
        DELETE FROM projects
        WHERE id = $1 AND user_id = $2
        RETURNING id;
    `;

    const result = await pool.query(query, [projectId, userId]);

    return result.rows[0] || null;
}

module.exports = {
    createProject,
    getProjectById,
    getProjectsByUserId,
    updateProject,
    deleteProject,
};
