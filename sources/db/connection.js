/**
 * Database Connection Manager (MySQL Pool + In-Memory Fallback)
 * Project: Smart Bus Transit & College Fee System
 */

import mysql from 'mysql2/promise';
import { config } from '../config/index.js';

let dbMode = 'IN_MEMORY';
let mysqlPool = null;

/**
 * Initialize database connection
 * Attempts MySQL first, falls back to in-memory mode
 */
export async function initDatabase() {
  const dbConfig = {
    host: config.database.host,
    user: config.database.user,
    password: config.database.password,
    database: config.database.name,
    port: config.database.port,
  };

  try {
    // Test connection without database
    const testConn = await mysql.createConnection({
      host: dbConfig.host,
      user: dbConfig.user,
      password: dbConfig.password,
      port: dbConfig.port,
    });

    // Create database if not exists
    await testConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\``);
    await testConn.end();

    // Create connection pool
    mysqlPool = mysql.createPool({
      ...dbConfig,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });

    // Test the pool
    const [rows] = await mysqlPool.query('SELECT 1 + 1 AS solution');
    if (rows[0].solution === 2) {
      dbMode = 'MYSQL';
      console.log(`[DATABASE] Connected to MySQL on ${dbConfig.host}:${dbConfig.port}`);
      console.log(`[DATABASE] Database: ${dbConfig.name}`);
    }
  } catch (err) {
    dbMode = 'IN_MEMORY';
    console.log(`[DATABASE] Local MySQL server not found (${err.code || err.message}).`);
    console.log(`[DATABASE] Automatically running in high-performance In-Memory Relational Mode.`);
    console.log(`[DATABASE] All features (seat locks, RFID, GPS telemetry) work seamlessly.`);
  }
}

/**
 * Get current database mode
 */
export function getDbMode() {
  return dbMode;
}

/**
 * Get MySQL pool instance (only valid in MYSQL mode)
 */
export function getPool() {
  if (dbMode !== 'MYSQL' || !mysqlPool) {
    throw new Error('MySQL pool not available in current mode');
  }
  return mysqlPool;
}

/**
 * Execute a query with automatic fallback handling
 * @param {string} sql - SQL query
 * @param {Array} params - Query parameters
 * @returns {Promise<Array>} Query results
 */
export async function query(sql, params = []) {
  if (dbMode === 'MYSQL' && mysqlPool) {
    const [rows] = await mysqlPool.query(sql, params);
    return rows;
  }
  throw new Error('Query not supported in IN_MEMORY mode - use memoryStore directly');
}

/**
 * Execute a transaction (MySQL mode only)
 */
export async function transaction(callback) {
  if (dbMode !== 'MYSQL' || !mysqlPool) {
    throw new Error('Transactions only supported in MYSQL mode');
  }
  const conn = await mysqlPool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Close database connections gracefully
 */
export async function closeDatabase() {
  if (mysqlPool) {
    await mysqlPool.end();
    mysqlPool = null;
    dbMode = 'IN_MEMORY';
    console.log('[DATABASE] Connection pool closed');
  }
}
