/**
 * Users Routes
 * Project: Smart Bus Transit & College Fee System
 */

import express from 'express';
import { getUsers, getUserById } from '../db/queries/transactions.js';
import { getUserByRfid } from '../db/queries/users.js';

const router = express.Router();

// GET /api/users - Retrieve user accounts
router.get('/', async (req, res) => {
  try {
    const users = await getUsers();
    return res.json(users);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/users/:id - Get user by ID
router.get('/:id', async (req, res) => {
  try {
    const user = await getUserById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.json(user);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/users/rfid/:rfidUid - Get user by RFID UID
router.get('/rfid/:rfidUid', async (req, res) => {
  try {
    const user = await getUserByRfid(req.params.rfidUid);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.json(user);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
