/**
 * Database Configuration & Connection Pool
 */
const mysql = require("mysql2/promise");
require("dotenv").config();

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "exam_portal",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: "utf8mb4",
  timezone: "+00:00",
  // NOTE: do NOT set bigNumberStrings:true — it converts numbers to strings
  // and breaks LIMIT/OFFSET in prepared statements
};

// Create connection pool
const pool = mysql.createPool(dbConfig);

/**
 * Test database connectivity on startup
 */
const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    console.log("✅ Database connected successfully");
    console.log(`   Host: ${dbConfig.host}:${dbConfig.port} | DB: ${dbConfig.database}`);
    connection.release();
  } catch (error) {
    console.error("\n❌ Database connection failed!");
    if (error.code === "ECONNREFUSED") {
      console.error("   → MySQL is not running. Start MySQL service and try again.");
    } else if (error.code === "ER_ACCESS_DENIED_ERROR") {
      console.error("   → Wrong username/password. Check DB_USER and DB_PASSWORD in .env");
    } else if (error.code === "ER_BAD_DB_ERROR") {
      console.error(`   → Database '${dbConfig.database}' does not exist.`);
      console.error(`   → Run: mysql -u root -p -e "CREATE DATABASE ${dbConfig.database};"`);
      console.error(`   → Then: mysql -u root -p ${dbConfig.database} < config/schema.sql`);
    } else {
      console.error("   →", error.message);
    }
    console.error("");
    process.exit(1);
  }
};

/**
 * Execute a query using pool.query() (escapes params safely, avoids
 * the mysql2 prepared-statement LIMIT/OFFSET ER_WRONG_ARGUMENTS bug).
 * All params are cast to their correct JS types before execution.
 *
 * @param {string} sql    - SQL with ? placeholders
 * @param {Array}  params - Query parameters
 * @returns {Array}        - Query results
 */
const query = async (sql, params = []) => {
  // Cast every param to the right primitive type so mysql2 doesn't
  // misinterpret numbers-as-strings (caused by query-string parsing).
  const normalized = params.map((p) => {
    if (p === null || p === undefined) return p;
    if (typeof p === "boolean") return p ? 1 : 0;
    // Only convert pure numeric strings (not things like "2024-01-01")
    if (
      typeof p === "string" &&
      p.trim() !== "" &&
      /^\d+(\.\d+)?$/.test(p.trim())
    ) {
      return Number(p);
    }
    return p;
  });

  try {
    // Use pool.query (not execute) — avoids the prepared-statement
    // type restriction that rejects integers for LIMIT/OFFSET.
    const [results] = await pool.query(sql, normalized);
    return results;
  } catch (error) {
    console.error("Database query error:", error.message);
    throw error;
  }
};

/**
 * Execute a transaction with multiple queries
 * @param {Function} callback - Async function receiving connection
 */
const transaction = async (callback) => {
  const connection = await pool.getConnection();
  await connection.beginTransaction();
  try {
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

module.exports = { pool, query, transaction, testConnection };
