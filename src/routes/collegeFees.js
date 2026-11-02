/**
 * College Bus Fees & Student Transit Passes Routes
 * Project: Smart Bus Transit & College Fee System
 * Student: Shubham Sedai (ID: 25028947)
 */

import express from 'express';
import { getStudentProfile, payCollegeFee } from '../db/queries/collegeFees.js';
import { emitCollegeFee } from '../services/notificationService.js';
import { optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// GET /api/college-fees/profile - Fetch profile for authenticated user (or fallback default)
router.get('/profile', optionalAuth, async (req, res) => {
  try {
    const targetUserId = req.user ? req.user.id : 3;
    const profile = await getStudentProfile(targetUserId);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Student user not found.' });
    }
    return res.json({ success: true, ...profile });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/college-fees/profile/:userId - Fetch student profile, active pass & fee options
router.get('/profile/:userId', async (req, res) => {
  try {
    const profile = await getStudentProfile(req.params.userId);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Student user not found.' });
    }
    return res.json({ success: true, ...profile });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/college-fees/pay - Process semester fee or wallet top-up (eSewa / Khalti / Stripe / Razorpay)
router.post('/pay', optionalAuth, async (req, res) => {
  const { userId, feeOptionId, paymentGateway, customAmount } = req.body;
  const effectiveUserId = req.user ? req.user.id : userId || 3;

  try {
    const result = await payCollegeFee({
      userId: effectiveUserId,
      feeOptionId,
      paymentGateway,
      customAmount,
    });

    if (!result.success) {
      return res.status(result.status || 400).json(result);
    }

    emitCollegeFee({
      studentName: result.studentName,
      studentId: result.studentId,
      amount: result.amountPaid,
      feeOption: result.feeOption,
      gateway: result.gatewayProvider,
      newWalletBalance: result.newWalletBalance,
      passToken: result.pass ? result.pass.pass_token : null,
      timestamp: new Date().toLocaleTimeString(),
    });

    return res.status(201).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
