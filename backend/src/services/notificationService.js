/**
 * Notification Service - Real-time event emissions
 * Project: Smart Bus Transit & College Fee System
 */

import { getIo } from './socketService.js';

/**
 * Emit bus location update to all connected clients
 */
export function emitBusLocation(payload) {
  const io = getIo();
  if (io) {
    io.emit('bus_location_update', payload);
  }
}

/**
 * Emit seat status change to all connected clients
 */
export function emitSeatStatus(payload) {
  const io = getIo();
  if (io) {
    io.emit('seat_status_changed', payload);
  }
}

/**
 * Emit RFID tap notification to all connected clients
 */
export function emitRfidTap(payload) {
  const io = getIo();
  if (io) {
    io.emit('rfid_tap_notification', payload);
  }
}

/**
 * Emit college fee payment notification to all connected clients
 */
export function emitCollegeFee(payload) {
  const io = getIo();
  if (io) {
    io.emit('college_fee_paid', payload);
  }
}

/**
 * Emit trip completion so clients can reset seat reservations.
 */
export function emitTripCompleted(payload) {
  const io = getIo();
  if (io) {
    io.emit('trip_completed', payload);
  }
}

/**
 * Emit generic notification to specific user or all
 */
export function emitNotification(event, payload, userId = null) {
  const io = getIo();
  if (io) {
    if (userId) {
      io.to(`user:${userId}`).emit(event, payload);
    } else {
      io.emit(event, payload);
    }
  }
}
