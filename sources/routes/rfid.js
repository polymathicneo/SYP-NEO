/**
 * Contactless RFID Tap-to-Pay Routes (RC522)
 * Project: Smart Bus Transit & College Fee System
 */

import express from 'express';
import { processRfidTap } from '../db/queries/rfid.js';
import { emitRfidTap } from '../services/notificationService.js';

const router = express.Router();

// POST /api/rfid/tap - Automated fare deduction on smart card tap
router.post('/tap', async (req, res) => {
  const { rfid_uid, bus_id } = req.body;
  const cardUid = rfid_uid || 'E2806894';
  const busNum = bus_id || 'BUS-01';

  try {
    const result = await processRfidTap(cardUid, busNum);
    if (!result.success) {
      return res.status(result.status || 400).json(result);
    }

    emitRfidTap(result);

    return res.json({
      success: true,
      message: 'Tap successful!',
      ...result,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
