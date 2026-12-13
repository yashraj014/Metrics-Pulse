const { Pool } = require("pg");

const connectionString = process.env.DATABASE_URL || "";
const isLocalDb =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

const useSsl =
    process.env.DATABASE_SSL === "true" ||
    (!isLocalDb && connectionString.length > 0);

const pool = new Pool({
    connectionString,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

module.exports = pool;
