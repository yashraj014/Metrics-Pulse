const pool = require('../config/database');

async function createUser(name, email, passwordHash) {
    const query = `
        INSERT INTO users (name, email, password_hash)
        VALUES ($1, $2, $3)
        RETURNING id, name, email, created_at;
    `;
    const values = [name, email, passwordHash];

    const result = await pool.query(query, values);

    return result.rows[0];
}

async function findUserByEmail(email) {
    const query = `
        SELECT id, name, email, password_hash, plan, created_at
        FROM users
        WHERE email = $1;
    `;

    const result = await pool.query(query, [email]);

    return result.rows[0] || null;
}

async function findUserById(id) {
    const query = `
        SELECT id, name, email, plan, created_at, updated_at
        FROM users
        WHERE id = $1;
    `;

    const result = await pool.query(query, [id]);

    return result.rows[0] || null;
}

async function updateUserProfile(id, { name, passwordHash, plan }) {
    const fields = [];
    const values = [];
    let idx = 1;

    if (name !== undefined) {
        fields.push(`name = $${idx++}`);
        values.push(name);
    }
    if (passwordHash !== undefined) {
        fields.push(`password_hash = $${idx++}`);
        values.push(passwordHash);
    }
    if (plan !== undefined) {
        fields.push(`plan = $${idx++}`);
        values.push(plan);
    }

    fields.push(`updated_at = now()`);
    values.push(id);

    const query = `
        UPDATE users
        SET ${fields.join(', ')}
        WHERE id = $${idx}
        RETURNING id, name, email, plan, created_at, updated_at;
    `;

    const result = await pool.query(query, values);
    return result.rows[0] || null;
}

module.exports = {
    createUser,
    findUserByEmail,
    findUserById,
    updateUserProfile,
};
