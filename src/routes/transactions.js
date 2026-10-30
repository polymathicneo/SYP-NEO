/**
 * Transactions Ledger Routes
 * Project: Smart Bus Transit & College Fee System
 */

import express from 'express';
import { getTransactions } from '../db/queries/transactions.js';

const router = express.Router();

// GET /api/transactions - Retrieve latest auditable transaction logs
router.get('/', async (req, res) => {
  try {
    const list = await getTransactions();
    return res.json(list);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
