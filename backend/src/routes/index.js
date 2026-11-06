/**
 * Route Registration
 * Project: Smart Bus Transit & College Fee System
 */

import express from 'express';
import authRouter from './auth.js';
import busesRouter from './buses.js';
import seatsRouter from './seats.js';
import telemetryRouter from './telemetry.js';
import rfidRouter from './rfid.js';
import collegeFeesRouter from './collegeFees.js';
import transactionsRouter from './transactions.js';
import usersRouter from './users.js';
import adminRouter from './admin.js';

const router = express.Router();

// API Routers
router.use('/auth', authRouter);
router.use('/buses', busesRouter);
router.use('/seats', seatsRouter);
router.use('/telemetry', telemetryRouter);
router.use('/rfid', rfidRouter);
router.use('/college-fees', collegeFeesRouter);
router.use('/transactions', transactionsRouter);
router.use('/users', usersRouter);
router.use('/admin', adminRouter);

export default router;
