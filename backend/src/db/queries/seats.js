/**
 * Seat Reservation & Booking Queries
 * Project: Smart Bus Transit & College Fee System
 */

import { query, getDbMode, transaction } from '../connection.js';
import { memoryStore } from '../memoryStore.js';

/**
 * Get seats with availability for a bus on a specific date
 * Handles 10-minute lock expiration automatically
 */
export async function getSeats(busId, travelDate) {
  const targetDate = travelDate || new Date().toISOString().split('T')[0];
  const targetBusId = parseInt(busId || '1');
  const now = new Date();

  if (getDbMode() === 'MYSQL') {
    const [seats] = await query(
      `
      SELECT s.*,
        CASE
          WHEN b.id IS NOT NULL AND b.status = 'CONFIRMED' AND b.travel_date = ? THEN 'BOOKED'
          WHEN b.id IS NOT NULL AND b.status = 'LOCKED' AND b.locked_until > ? THEN 'LOCKED'
          ELSE 'AVAILABLE'
        END AS availability,
        b.booking_reference,
        b.locked_until,
        b.user_id AS booked_by_user_id
      FROM seats s
      LEFT JOIN bookings b ON s.id = b.seat_id AND b.travel_date = ?
        AND b.status IN ('LOCKED', 'CONFIRMED')
        AND (b.status = 'CONFIRMED' OR b.locked_until > ?)
      WHERE s.bus_id = ?
      ORDER BY s.seat_number
    `,
      [targetDate, now, targetDate, now, targetBusId]
    );
    return { seats, busId: targetBusId, travelDate: targetDate };
  }

  // In-memory mode
  const busSeats = memoryStore.seats.filter(s => s.bus_id === targetBusId);
  const activeBookings = memoryStore.bookings.filter(
    b =>
      b.bus_id === targetBusId &&
      b.travel_date === targetDate &&
      (b.status === 'CONFIRMED' || (b.status === 'LOCKED' && new Date(b.locked_until) > now))
  );

  const seats = busSeats.map(seat => {
    const booking = activeBookings.find(b => b.seat_id === seat.id);
    let availability = 'AVAILABLE';
    if (booking) {
      availability = booking.status === 'CONFIRMED' ? 'BOOKED' : 'LOCKED';
    }
    return {
      ...seat,
      seat_id: seat.id,
      availability,
      booking_reference: booking?.booking_reference || null,
      locked_until: booking?.locked_until || null,
      booked_by_user_id: booking?.user_id || null,
    };
  });

  return { seats, busId: targetBusId, travelDate: targetDate };
}

/**
 * Lock a seat for 10 minutes (atomic operation)
 */
export async function lockSeat({ userId, busId, seatId, boardingStopId, dropStopId, travelDate }) {
  const targetDate = travelDate || new Date().toISOString().split('T')[0];
  const targetBusId = parseInt(busId || '1');
  const targetSeatId = parseInt(seatId);
  const now = new Date();
  const lockedUntil = new Date(now.getTime() + 10 * 60 * 1000); // 10 minutes

  if (getDbMode() === 'MYSQL') {
    return transaction(async conn => {
      // Check seat availability with row lock
      const [bookings] = await conn.query(
        `
        SELECT * FROM bookings
        WHERE seat_id = ? AND travel_date = ?
          AND status IN ('LOCKED', 'CONFIRMED')
          AND (status = 'CONFIRMED' OR locked_until > ?)
        FOR UPDATE
      `,
        [targetSeatId, targetDate, now]
      );

      if (bookings.length > 0) {
        return { success: false, status: 409, message: 'Seat is currently locked or booked' };
      }

      // Get fare from stops
      const [stops] = await conn.query(
        `
        SELECT fare_from_origin FROM bus_stops WHERE id IN (?, ?)
      `,
        [boardingStopId, dropStopId]
      );

      let fare = 50.0; // default
      if (stops.length === 2) {
        fare = Math.abs(stops[1].fare_from_origin - stops[0].fare_from_origin);
      }

      // Create booking
      const bookingRef = `BK-${Date.now()}`;
      await conn.query(
        `
        INSERT INTO bookings (
          booking_reference, user_id, bus_id, seat_id,
          boarding_stop_id, drop_stop_id, travel_date,
          fare_amount, status, locked_until
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'LOCKED', ?)
      `,
        [
          bookingRef,
          userId,
          targetBusId,
          targetSeatId,
          boardingStopId,
          dropStopId,
          targetDate,
          fare,
          lockedUntil,
        ]
      );

      return {
        success: true,
        seatId: targetSeatId,
        bookingReference: bookingRef,
        fareAmount: fare,
        lockedUntil: lockedUntil.toISOString(),
        expiresInSeconds: 600,
      };
    });
  }

  // In-memory mode - atomic check and insert
  const existingBooking = memoryStore.bookings.find(
    b =>
      b.seat_id === targetSeatId &&
      b.travel_date === targetDate &&
      (b.status === 'CONFIRMED' || (b.status === 'LOCKED' && new Date(b.locked_until) > now))
  );

  if (existingBooking) {
    return { success: false, status: 409, message: 'Seat is currently locked or booked' };
  }

  // Calculate fare
  const boardingStop = memoryStore.bus_stops.find(s => s.id === boardingStopId);
  const dropStop = memoryStore.bus_stops.find(s => s.id === dropStopId);
  let fare = 50.0;
  if (boardingStop && dropStop) {
    fare = Math.abs(dropStop.fare_from_origin - boardingStop.fare_from_origin);
  }

  const bookingRef = `BK-${Date.now()}`;
  const booking = {
    id: memoryStore.bookings.length + 1,
    booking_reference: bookingRef,
    user_id: userId,
    bus_id: targetBusId,
    seat_id: targetSeatId,
    boarding_stop_id: boardingStopId,
    drop_stop_id: dropStopId,
    travel_date: targetDate,
    fare_amount: fare,
    status: 'LOCKED',
    locked_until: lockedUntil.toISOString(),
    created_at: new Date().toISOString(),
  };

  memoryStore.bookings.unshift(booking);

  return {
    success: true,
    seatId: targetSeatId,
    bookingReference: bookingRef,
    fareAmount: fare,
    lockedUntil: lockedUntil.toISOString(),
    expiresInSeconds: 600,
  };
}

/**
 * Confirm a locked seat booking after payment
 */
export async function confirmSeat({ bookingReference, paymentMethod }) {
  const now = new Date();

  if (getDbMode() === 'MYSQL') {
    return transaction(async conn => {
      const [bookings] = await conn.query(
        `
        SELECT * FROM bookings
        WHERE booking_reference = ? AND status = 'LOCKED' AND locked_until > ?
      `,
        [bookingReference, now]
      );

      if (bookings.length === 0) {
        return { success: false, status: 400, message: 'Booking expired or not found' };
      }

      const booking = bookings[0];

      // Confirm booking
      await conn.query(`UPDATE bookings SET status = 'CONFIRMED' WHERE id = ?`, [booking.id]);

      // Record transaction
      const txRef = `TX-PAY-${Date.now()}`;
      await conn.query(
        `
        INSERT INTO transactions (
          transaction_reference, user_id, booking_id, transaction_type,
          payment_method, gateway_provider, amount, status, remarks
        ) VALUES (?, ?, ?, 'TICKET_PURCHASE', 'ONLINE_GATEWAY', ?, ?, 'SUCCESS', ?)
      `,
        [
          txRef,
          booking.user_id,
          booking.id,
          paymentMethod,
          booking.fare_amount,
          `Online Ticket Purchase ${bookingReference}`,
        ]
      );

      return {
        success: true,
        seatId: booking.seat_id,
        bookingReference: booking.booking_reference,
        transactionReference: txRef,
      };
    });
  }

  // In-memory mode
  const bookingIndex = memoryStore.bookings.findIndex(
    b =>
      b.booking_reference === bookingReference &&
      b.status === 'LOCKED' &&
      new Date(b.locked_until) > now
  );

  if (bookingIndex === -1) {
    return { success: false, status: 400, message: 'Booking expired or not found' };
  }

  const booking = memoryStore.bookings[bookingIndex];
  booking.status = 'CONFIRMED';

  const txRef = `TX-PAY-${Date.now()}`;
  memoryStore.transactions.unshift({
    id: memoryStore.transactions.length + 1,
    transaction_reference: txRef,
    user_id: booking.user_id,
    booking_id: booking.id,
    transaction_type: 'TICKET_PURCHASE',
    payment_method: 'ONLINE_GATEWAY',
    gateway_provider: paymentMethod,
    amount: booking.fare_amount,
    status: 'SUCCESS',
    remarks: `Online Ticket Purchase ${bookingReference}`,
    created_at: new Date().toISOString(),
  });

  return {
    success: true,
    seatId: booking.seat_id,
    bookingReference: booking.booking_reference,
    transactionReference: txRef,
  };
}

/**
 * Get booking by reference
 */
export async function getBookingByReference(bookingReference) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query(
      `
      SELECT b.*, s.seat_number, bs.stop_name AS boarding_stop, ds.stop_name AS drop_stop
      FROM bookings b
      LEFT JOIN seats s ON b.seat_id = s.id
      LEFT JOIN bus_stops bs ON b.boarding_stop_id = bs.id
      LEFT JOIN bus_stops ds ON b.drop_stop_id = ds.id
      WHERE b.booking_reference = ?
    `,
      [bookingReference]
    );
    return rows[0];
  }

  return memoryStore.bookings.find(b => b.booking_reference === bookingReference);
}

/**
 * Mark all active bookings for a bus/date as completed so seats
 * become available for the next trip.
 */
export async function completeTrip({ busId = 1, travelDate = '' } = {}) {
  const targetBusId = parseInt(busId || 1, 10);
  const targetDate = travelDate || new Date().toISOString().split('T')[0];
  const now = new Date();

  if (getDbMode() === 'MYSQL') {
    const [bookings] = await query(
      `
      SELECT id, seat_id
      FROM bookings
      WHERE bus_id = ? AND travel_date = ?
        AND status IN ('LOCKED', 'CONFIRMED')
      `,
      [targetBusId, targetDate]
    );

    if (bookings.length > 0) {
      await query(
        `
        UPDATE bookings
        SET status = 'COMPLETED', locked_until = ?
        WHERE bus_id = ? AND travel_date = ?
          AND status IN ('LOCKED', 'CONFIRMED')
        `,
        [now, targetBusId, targetDate]
      );
    }

    return {
      success: true,
      completedCount: bookings.length,
      seatIds: bookings.map(booking => booking.seat_id),
      travelDate: targetDate,
      busId: targetBusId,
    };
  }

  const completed = memoryStore.bookings.filter(
    booking =>
      Number(booking.bus_id) === targetBusId &&
      booking.travel_date === targetDate &&
      (booking.status === 'LOCKED' || booking.status === 'CONFIRMED')
  );

  completed.forEach(booking => {
    booking.status = 'COMPLETED';
    booking.locked_until = now.toISOString();
  });

  return {
    success: true,
    completedCount: completed.length,
    seatIds: completed.map(booking => booking.seat_id),
    travelDate: targetDate,
    busId: targetBusId,
  };
}
