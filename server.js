/**
 * ============================================================================
 * Integrated Smart Bus Transit System - Server Entry Point
 * Student: Shubham Sedai | University ID: 25028947
 * Tech Stack: Node.js (Express), Socket.IO, MySQL2 (with fallback), Leaflet.js
 * ============================================================================
 */

import 'dotenv/config';
import http from 'http';
import { Server } from 'socket.io';
import app from './src/app.js';
import { initDatabase, getDbMode } from './src/db/connection.js';
import { initSocket } from './src/services/socketService.js';

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);

// Initialize Socket.IO with CORS
const io = new Server(server, { cors: { origin: '*' } });
initSocket(io);

// Bootstrap database connection and start HTTP server
await initDatabase();

server.listen(PORT, () => {
  console.log('\n==================================================================');
  console.log('  SMART TRANSIT SYSTEM: NODE.JS API & REAL-TIME WEB SERVER');
  console.log('  Target: 2nd Year Semester Project (SYP) 2026');
  console.log(`  Database Storage Mode: ${getDbMode()}`);
  console.log(`  Local URL: http://localhost:${PORT}`);
  console.log('==================================================================\n');
});

export default server;
