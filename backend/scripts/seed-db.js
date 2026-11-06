#!/usr/bin/env node
/**
 * Database Seed Script
 * Project: Smart Bus Transit & College Fee System
 */

import 'dotenv/config';
import mysql from 'mysql2/promise';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function seedDatabase() {
  const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    port: parseInt(process.env.DB_PORT || '3306'),
  };

  try {
    // Connect without database first
    const conn = await mysql.createConnection(dbConfig);

    // Create database
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'bus_transit_db'}\``);
    await conn.query(`USE \`${process.env.DB_NAME || 'bus_transit_db'}\``);

    // Read and execute schema
    const schemaPath = join(__dirname, '..', 'database', 'schema.sql');
    const schema = readFileSync(schemaPath, 'utf-8');

    // Split by semicolon and execute each statement
    const statements = schema
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    for (const stmt of statements) {
      if (stmt.trim()) {
        await conn.query(stmt);
      }
    }

    console.log('✅ Database seeded successfully!');
    await conn.end();
    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding failed:', err.message);
    process.exit(1);
  }
}

seedDatabase();