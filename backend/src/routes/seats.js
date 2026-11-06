/**
 * Seat Reservation & 10-Minute Lock Routes
 * Project: Smart Bus Transit & College Fee System
 */

import express from 'express';
import { getSeats, lockSeat, confirmSeat, completeTrip } from '../db/queries/seats.js';
import { emitSeatStatus, emitTripCompleted } from '../services/notificationService.js';
import { optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// GET /api/seats - Query seat inventory with 10-minute hold expiration check
router.get('/', async (req, res) => {
  const travelDate = req.query.date;
  const busId = req.query.busId;

  try {
    const data = await getSeats(busId, travelDate);
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/seats/lock - Atomic 10-minute hold reservation
router.post('/lock', optionalAuth, async (req, res) => {
  const { userId, busId, seatId, boardingStopId, dropStopId, travelDate } = req.body;
  const effectiveUserId = req.user ? req.user.id : userId || 3;

  if (!seatId) {
    return res.status(400).json({ success: false, message: 'seatId is required.' });
  }

  try {
    const result = await lockSeat({
      userId: effectiveUserId,
      busId,
      seatId,
      boardingStopId,
      dropStopId,
      travelDate,
    });

    if (!result.success) {
      return res.status(result.status || 400).json(result);
    }

    emitSeatStatus({
      seatId: result.seatId,
      status: 'LOCKED',
      lockedUntil: result.lockedUntil,
    });

    return res.status(201).json({
      success: true,
      message: 'Seat successfully locked for 10 minutes.',
      bookingReference: result.bookingReference,
      fareAmount: result.fareAmount,
      lockedUntil: result.lockedUntil,
      expiresInSeconds: result.expiresInSeconds,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/seats/confirm - Confirm ticket after payment verification
router.post('/confirm', async (req, res) => {
  const { bookingReference, paymentMethod } = req.body;

  if (!bookingReference) {
    return res.status(400).json({ success: false, message: 'bookingReference is required.' });
  }

  try {
    const result = await confirmSeat({ bookingReference, paymentMethod });
    if (!result.success) {
      return res.status(result.status || 400).json(result);
    }

    emitSeatStatus({
      seatId: result.seatId,
      status: 'CONFIRMED',
    });

    return res.json({
      success: true,
      message: 'Payment verified! Ticket confirmed.',
      bookingReference: result.bookingReference,
      transactionReference: result.transactionReference,
      seatId: result.seatId,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/seats/complete-trip - Complete the current trip and free seats
router.post('/complete-trip', optionalAuth, async (req, res) => {
  const busId = req.body.busId || req.body.bus_id || 1;
  const travelDate = req.body.travelDate || req.body.travel_date;

  try {
    const result = await completeTrip({ busId, travelDate });
    if (!result.success) {
      return res.status(400).json(result);
    }

    result.seatIds.forEach(seatId => {
      emitSeatStatus({
        seatId,
        status: 'AVAILABLE',
        travelDate: result.travelDate,
      });
    });

    emitTripCompleted({
      busId: result.busId,
      travelDate: result.travelDate,
      completedCount: result.completedCount,
      seatIds: result.seatIds,
    });

    return res.json({
      success: true,
      message:
        result.completedCount > 0
          ? `${result.completedCount} seat(s) are available for the next trip.`
          : 'No active reservations to complete.',
      ...result,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
