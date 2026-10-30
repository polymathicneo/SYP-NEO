/**
 * Express Application Configuration
 * Project: Smart Bus Transit & College Fee System
 * Student: Shubham Sedai (ID: 25028947)
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRouter from './routes/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Global Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(PUBLIC_DIR));

// API Routers
app.use('/api', apiRouter);

// Fallback to index.html for SPA routing
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

export default app;
