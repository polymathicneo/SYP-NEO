/**
 * Administration Queries
 * Project: Smart Bus Transit & College Fee System
 *
 * Every function has an in-memory implementation and a MySQL implementation so
 * the administration dashboard behaves identically in both database modes.
 */

import { query, getDbMode } from '../connection.js';
import { memoryStore } from '../memoryStore.js';
import { listUsers } from './users.js';
import { getBuses, getStops } from './buses.js';

function localDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function todayKey() {
  return localDateKey(new Date());
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Get all routes with their stops and assigned buses for the admin screen.
 */
export async function getAdminRoutes() {
  let routes;
  let buses;
  let stops;

  if (getDbMode() === 'MYSQL') {
    routes = await query('SELECT * FROM routes ORDER BY id ASC');
    buses = await getBuses();
    stops = await getStops();
  } else {
    routes = [...memoryStore.routes].sort((a, b) => a.id - b.id);
    buses = await getBuses();
    stops = await getStops();
  }

  return routes.map(route => {
    const routeStops = stops
      .filter(stop => Number(stop.route_id) === Number(route.id))
      .sort((a, b) => a.sequence_order - b.sequence_order);
    const routeBuses = buses.filter(bus => Number(bus.route_id) === Number(route.id));

    return {
      ...route,
      is_active: route.is_active !== false,
      status: route.is_active === false ? 'INACTIVE' : 'ACTIVE',
      stops: routeStops,
      stop_count: routeStops.length,
      buses: routeBuses,
      bus_count: routeBuses.length,
    };
  });
}

/**
 * List transactions for the administration ledger.
 */
export async function getAdminTransactions({
  search = '',
  type = '',
  status = '',
  limit = 100,
} = {}) {
  const searchTerm = String(search || '')
    .trim()
    .toLowerCase();
  const typeFilter = String(type || '')
    .trim()
    .toUpperCase();
  const statusFilter = String(status || '')
    .trim()
    .toUpperCase();
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 5000);

  if (getDbMode() === 'MYSQL') {
    let sql = `
      SELECT t.*, u.full_name, u.email, u.student_id
      FROM transactions t
      LEFT JOIN users u ON t.user_id = u.id
      WHERE 1 = 1
    `;
    const params = [];

    if (searchTerm) {
      sql += ` AND (
        LOWER(t.transaction_reference) LIKE ? OR
        LOWER(COALESCE(t.remarks, '')) LIKE ? OR
        LOWER(COALESCE(u.full_name, '')) LIKE ? OR
        LOWER(COALESCE(u.email, '')) LIKE ?
      )`;
      const like = `%${searchTerm}%`;
      params.push(like, like, like, like);
    }

    if (typeFilter) {
      sql += ' AND t.transaction_type = ?';
      params.push(typeFilter);
    }

    if (statusFilter) {
      sql += ' AND t.status = ?';
      params.push(statusFilter);
    }

    sql += ` ORDER BY t.id DESC LIMIT ${safeLimit}`;
    return query(sql, params);
  }

  return memoryStore.transactions
    .map(transaction => {
      const user = memoryStore.users.find(item => item.id === transaction.user_id);
      return {
        ...transaction,
        full_name: user ? user.full_name : 'Unknown User',
        email: user ? user.email : 'n/a',
        student_id: user ? user.student_id : null,
      };
    })
    .filter(transaction => {
      if (typeFilter && String(transaction.transaction_type).toUpperCase() !== typeFilter) {
        return false;
      }
      if (statusFilter && String(transaction.status).toUpperCase() !== statusFilter) {
        return false;
      }
      if (!searchTerm) {
        return true;
      }

      return [
        transaction.transaction_reference,
        transaction.remarks,
        transaction.full_name,
        transaction.email,
        transaction.student_id,
      ]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(searchTerm));
    })
    .sort((a, b) => b.id - a.id)
    .slice(0, safeLimit);
}

/**
 * Revenue grouped by the last N calendar days.
 */
export async function getDailyRevenue(days = 7) {
  const dayCount = Math.min(Math.max(parseInt(days, 10) || 7, 1), 31);
  const transactions = await getAdminTransactions({ limit: 5000 });
  const buckets = [];

  for (let offset = dayCount - 1; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    buckets.push({
      date: localDateKey(date),
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      amount: 0,
      count: 0,
    });
  }

  const bucketMap = new Map(buckets.map(bucket => [bucket.date, bucket]));

  for (const transaction of transactions) {
    if (String(transaction.status).toUpperCase() !== 'SUCCESS') {
      continue;
    }
    const bucket = bucketMap.get(localDateKey(transaction.created_at));
    if (!bucket) {
      continue;
    }
    bucket.amount += toNumber(transaction.amount);
    bucket.count += 1;
  }

  return buckets.map(bucket => ({
    ...bucket,
    amount: Number(bucket.amount.toFixed(2)),
  }));
}

/**
 * Get dashboard statistics and the small data sets shown on the overview.
 */
export async function getAdminOverview() {
  const users = await listUsers();
  const routes = await getAdminRoutes();
  const transactions = await getAdminTransactions({ limit: 5000 });
  const dailyRevenue = await getDailyRevenue(7);

  let bookingCount = 0;
  let activePasses = 0;

  if (getDbMode() === 'MYSQL') {
    try {
      const bookingRows = await query(
        "SELECT COUNT(*) AS total FROM bookings WHERE status IN ('CONFIRMED', 'COMPLETED')"
      );
      bookingCount = Number(bookingRows[0]?.total || 0);

      const passRows = await query(
        "SELECT COUNT(*) AS total FROM college_bus_passes WHERE status = 'ACTIVE'"
      );
      activePasses = Number(passRows[0]?.total || 0);
    } catch (err) {
      console.warn('[ADMIN_OVERVIEW_COUNT_WARNING]', err.message);
    }
  } else {
    bookingCount = memoryStore.bookings.filter(booking =>
      ['CONFIRMED', 'COMPLETED'].includes(String(booking.status).toUpperCase())
    ).length;
    activePasses = memoryStore.college_bus_passes.filter(
      pass => String(pass.status).toUpperCase() === 'ACTIVE'
    ).length;
  }

  const successfulTransactions = transactions.filter(
    transaction => String(transaction.status).toUpperCase() === 'SUCCESS'
  );
  const today = todayKey();
  const start = startOfToday();
  const todayTransactions = successfulTransactions.filter(transaction => {
    const created = new Date(transaction.created_at);
    return !Number.isNaN(created.getTime()) && created >= start;
  });

  const totalRevenue = successfulTransactions.reduce(
    (sum, transaction) => sum + toNumber(transaction.amount),
    0
  );
  const paymentsToday = todayTransactions.reduce(
    (sum, transaction) => sum + toNumber(transaction.amount),
    0
  );

  const passengers = users.filter(user => user.role === 'PASSENGER').length;
  const drivers = users.filter(user => user.role === 'DRIVER').length;
  const admins = users.filter(user => user.role === 'ADMIN').length;
  const activeUsers = users.filter(user => user.is_active !== false).length;
  const activeRoutes = routes.filter(route => route.is_active !== false).length;
  const activeBuses = routes.reduce(
    (sum, route) => sum + route.buses.filter(bus => bus.is_active !== false).length,
    0
  );

  return {
    stats: {
      totalUsers: users.length,
      passengers,
      drivers,
      admins,
      activeUsers,
      activeRoutes,
      totalRoutes: routes.length,
      totalBuses: routes.reduce((sum, route) => sum + route.bus_count, 0),
      activeBuses,
      paymentsToday: Number(paymentsToday.toFixed(2)),
      transactionsToday: todayTransactions.length,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalTransactions: successfulTransactions.length,
      bookingCount,
      activePasses,
      successRate:
        transactions.length > 0
          ? Number(((successfulTransactions.length / transactions.length) * 100).toFixed(1))
          : 0,
      date: today,
    },
    recentUsers: [...users].sort((a, b) => b.id - a.id).slice(0, 5),
    routes,
    recentTransactions: transactions.slice(0, 5),
    dailyRevenue,
  };
}

/* --------------------------------------------------------------------------
   Seat & reservation administration
   -------------------------------------------------------------------------- */

const BOOKING_STATUSES = ['LOCKED', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'COMPLETED'];

function toIsoOrNull(value) {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function bookingAvailability(booking) {
  if (!booking) {
    return 'AVAILABLE';
  }
  return String(booking.status).toUpperCase() === 'CONFIRMED' ? 'BOOKED' : 'LOCKED';
}

function isActiveBooking(booking, now = new Date()) {
  const status = String(booking.status || '').toUpperCase();
  if (status === 'CONFIRMED') {
    return true;
  }
  if (status !== 'LOCKED') {
    return false;
  }
  const lockedUntil = new Date(booking.locked_until);
  return !Number.isNaN(lockedUntil.getTime()) && lockedUntil > now;
}

async function findActiveBookingForSeat(seatId, travelDate, excludeBookingId = null) {
  const now = new Date();
  if (getDbMode() === 'MYSQL') {
    const rows = await query(
      `
      SELECT * FROM bookings
      WHERE seat_id = ? AND travel_date = ?
        AND status IN ('LOCKED', 'CONFIRMED')
        AND (status = 'CONFIRMED' OR locked_until > ?)
      ORDER BY id DESC
      `,
      [seatId, travelDate, now]
    );
    return rows.find(booking => Number(booking.id) !== Number(excludeBookingId)) || null;
  }

  return (
    memoryStore.bookings.find(
      booking =>
        Number(booking.seat_id) === Number(seatId) &&
        booking.travel_date === travelDate &&
        Number(booking.id) !== Number(excludeBookingId) &&
        isActiveBooking(booking, now)
    ) || null
  );
}

async function getBookingWithDetails(bookingId) {
  if (getDbMode() === 'MYSQL') {
    const rows = await query(
      `
      SELECT b.*, u.full_name, u.email, u.student_id,
        bs.stop_name AS boarding_stop, ds.stop_name AS drop_stop
      FROM bookings b
      LEFT JOIN users u ON b.user_id = u.id
      LEFT JOIN bus_stops bs ON b.boarding_stop_id = bs.id
      LEFT JOIN bus_stops ds ON b.drop_stop_id = ds.id
      WHERE b.id = ?
      `,
      [bookingId]
    );
    return rows[0] || null;
  }

  const booking = memoryStore.bookings.find(item => Number(item.id) === Number(bookingId));
  if (!booking) {
    return null;
  }
  const user = memoryStore.users.find(item => item.id === booking.user_id);
  const boardingStop = memoryStore.bus_stops.find(item => item.id === booking.boarding_stop_id);
  const dropStop = memoryStore.bus_stops.find(item => item.id === booking.drop_stop_id);

  return {
    ...booking,
    full_name: user ? user.full_name : 'Unknown User',
    email: user ? user.email : 'n/a',
    student_id: user ? user.student_id : null,
    boarding_stop: boardingStop ? boardingStop.stop_name : null,
    drop_stop: dropStop ? dropStop.stop_name : null,
  };
}

/**
 * List seats with their active reservation (if any) for administration.
 */
export async function getAdminSeatMap({
  busId = '',
  travelDate = '',
  status = '',
  search = '',
} = {}) {
  const targetDate = travelDate || todayKey();
  const targetBusId = busId ? parseInt(busId, 10) : null;
  const statusFilter = String(status || '')
    .trim()
    .toUpperCase();
  const searchTerm = String(search || '')
    .trim()
    .toLowerCase();
  const now = new Date();

  const buses = await getBuses();
  const users = await listUsers();
  const stops = await getStops();

  let seats;
  let bookings;

  if (getDbMode() === 'MYSQL') {
    seats = await query('SELECT * FROM seats ORDER BY bus_id ASC, seat_number ASC');
    bookings = await query(
      `
      SELECT b.*, u.full_name, u.email, u.student_id,
        bs.stop_name AS boarding_stop, ds.stop_name AS drop_stop
      FROM bookings b
      LEFT JOIN users u ON b.user_id = u.id
      LEFT JOIN bus_stops bs ON b.boarding_stop_id = bs.id
      LEFT JOIN bus_stops ds ON b.drop_stop_id = ds.id
      WHERE b.travel_date = ?
        AND b.status IN ('LOCKED', 'CONFIRMED')
        AND (b.status = 'CONFIRMED' OR b.locked_until > ?)
      ORDER BY b.id DESC
      `,
      [targetDate, now]
    );
  } else {
    seats = [...memoryStore.seats].sort((a, b) => {
      if (Number(a.bus_id) !== Number(b.bus_id)) {
        return Number(a.bus_id) - Number(b.bus_id);
      }
      return String(a.seat_number).localeCompare(String(b.seat_number), undefined, {
        numeric: true,
      });
    });

    bookings = memoryStore.bookings
      .filter(booking => booking.travel_date === targetDate && isActiveBooking(booking, now))
      .sort((a, b) => Number(b.id) - Number(a.id))
      .map(booking => {
        const user = memoryStore.users.find(item => item.id === booking.user_id);
        const boardingStop = memoryStore.bus_stops.find(
          item => item.id === booking.boarding_stop_id
        );
        const dropStop = memoryStore.bus_stops.find(item => item.id === booking.drop_stop_id);
        return {
          ...booking,
          full_name: user ? user.full_name : 'Unknown User',
          email: user ? user.email : 'n/a',
          student_id: user ? user.student_id : null,
          boarding_stop: boardingStop ? boardingStop.stop_name : null,
          drop_stop: dropStop ? dropStop.stop_name : null,
        };
      });
  }

  const bookingsBySeat = new Map();
  for (const booking of bookings) {
    if (!bookingsBySeat.has(Number(booking.seat_id))) {
      bookingsBySeat.set(Number(booking.seat_id), booking);
    }
  }

  const busById = new Map(buses.map(bus => [Number(bus.id), bus]));

  const mappedSeats = seats
    .filter(seat => !targetBusId || Number(seat.bus_id) === targetBusId)
    .map(seat => {
      const bus = busById.get(Number(seat.bus_id)) || null;
      const booking = bookingsBySeat.get(Number(seat.id)) || null;
      return {
        ...seat,
        bus_number: bus ? bus.bus_number : '—',
        license_plate: bus ? bus.license_plate : null,
        route_id: bus ? bus.route_id : null,
        route_number: bus ? bus.route_number : null,
        availability: bookingAvailability(booking),
        booking: booking || null,
      };
    })
    .filter(seat => {
      if (statusFilter) {
        const availability = String(seat.availability).toUpperCase();
        const matchesStatus =
          availability === statusFilter ||
          (statusFilter === 'CONFIRMED' && availability === 'BOOKED');
        if (!matchesStatus) {
          return false;
        }
      }

      if (!searchTerm) {
        return true;
      }

      return [
        seat.seat_number,
        seat.bus_number,
        seat.route_number,
        seat.booking?.booking_reference,
        seat.booking?.full_name,
        seat.booking?.email,
        seat.booking?.student_id,
      ]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(searchTerm));
    });

  return {
    travelDate: targetDate,
    seats: mappedSeats,
    buses,
    users,
    stops,
  };
}

/**
 * Create a reservation from the administration dashboard.
 */
export async function createAdminBooking(bookingData) {
  const seatId = parseInt(bookingData.seatId, 10);
  const userId = parseInt(bookingData.userId, 10);
  const travelDate = bookingData.travelDate || todayKey();
  const status = String(bookingData.status || 'LOCKED').toUpperCase();

  if (!Number.isInteger(seatId) || !Number.isInteger(userId)) {
    return { success: false, message: 'A valid seat and passenger are required.' };
  }
  if (!BOOKING_STATUSES.includes(status) || !['LOCKED', 'CONFIRMED'].includes(status)) {
    return { success: false, message: 'New reservations must be LOCKED or CONFIRMED.' };
  }

  let seat;
  let user;
  let busId;
  if (getDbMode() === 'MYSQL') {
    const seatRows = await query('SELECT * FROM seats WHERE id = ?', [seatId]);
    seat = seatRows[0];
    const userRows = await query(
      'SELECT id, full_name, email, student_id, is_active FROM users WHERE id = ?',
      [userId]
    );
    user = userRows[0];
    busId = seat ? seat.bus_id : null;
  } else {
    seat = memoryStore.seats.find(item => Number(item.id) === seatId);
    user = memoryStore.users.find(item => Number(item.id) === userId);
    busId = seat ? seat.bus_id : null;
  }

  if (!seat) {
    return { success: false, message: 'Seat not found.' };
  }
  if (!user) {
    return { success: false, message: 'Passenger not found.' };
  }
  if (user.is_active === false || user.is_active === 0) {
    return { success: false, message: 'The selected passenger account is disabled.' };
  }

  const existing = await findActiveBookingForSeat(seatId, travelDate);
  if (existing) {
    return {
      success: false,
      message: 'This seat already has an active reservation for that date.',
    };
  }

  const boardingStopId = parseInt(bookingData.boardingStopId, 10) || null;
  const dropStopId = parseInt(bookingData.dropStopId, 10) || null;
  let fare = Number(bookingData.fareAmount);

  if (!Number.isFinite(fare) || fare < 0) {
    fare = 50;
    if (getDbMode() === 'MYSQL') {
      if (boardingStopId && dropStopId) {
        const stopRows = await query(
          'SELECT id, fare_from_origin FROM bus_stops WHERE id IN (?, ?)',
          [boardingStopId, dropStopId]
        );
        if (stopRows.length === 2) {
          fare = Math.abs(
            Number(stopRows[1].fare_from_origin) - Number(stopRows[0].fare_from_origin)
          );
        }
      }
    } else {
      const boardingStop = memoryStore.bus_stops.find(stop => stop.id === boardingStopId);
      const dropStop = memoryStore.bus_stops.find(stop => stop.id === dropStopId);
      if (boardingStop && dropStop) {
        fare = Math.abs(dropStop.fare_from_origin - boardingStop.fare_from_origin);
      }
    }
  }

  const now = new Date();
  const lockedUntil =
    toIsoOrNull(bookingData.lockedUntil) ||
    new Date(
      now.getTime() + (status === 'LOCKED' ? 10 * 60 * 1000 : 24 * 60 * 60 * 1000)
    ).toISOString();
  const bookingReference = `BK-ADMIN-${Date.now()}`;

  if (getDbMode() === 'MYSQL') {
    const result = await query(
      `
      INSERT INTO bookings (
        booking_reference, user_id, bus_id, seat_id,
        boarding_stop_id, drop_stop_id, travel_date,
        fare_amount, status, locked_until
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        bookingReference,
        userId,
        busId,
        seatId,
        boardingStopId,
        dropStopId,
        travelDate,
        fare,
        status,
        lockedUntil,
      ]
    );
    return {
      success: true,
      booking: await getBookingWithDetails(result.insertId),
    };
  }

  const nextId =
    memoryStore.bookings.reduce((max, booking) => Math.max(max, Number(booking.id) || 0), 0) + 1;
  const booking = {
    id: nextId,
    booking_reference: bookingReference,
    user_id: userId,
    bus_id: busId,
    seat_id: seatId,
    boarding_stop_id: boardingStopId,
    drop_stop_id: dropStopId,
    travel_date: travelDate,
    fare_amount: Number(fare.toFixed(2)),
    status,
    locked_until: lockedUntil,
    created_at: new Date().toISOString(),
  };
  memoryStore.bookings.unshift(booking);

  return { success: true, booking: await getBookingWithDetails(nextId) };
}

/**
 * Edit an existing reservation, including its status or lock expiry.
 */
export async function updateAdminBooking(bookingId, updates = {}) {
  const idNum = parseInt(bookingId, 10);
  if (!Number.isInteger(idNum)) {
    return { success: false, message: 'Invalid booking id.' };
  }

  const existing = await getBookingWithDetails(idNum);
  if (!existing) {
    return { success: false, message: 'Reservation not found.' };
  }

  const status = updates.status ? String(updates.status).toUpperCase() : existing.status;
  if (!BOOKING_STATUSES.includes(status)) {
    return { success: false, message: 'Invalid reservation status.' };
  }

  const travelDate = updates.travelDate || existing.travel_date;
  const seatId = updates.seatId ? parseInt(updates.seatId, 10) : existing.seat_id;
  const activeStatus = ['LOCKED', 'CONFIRMED'].includes(status);

  if (activeStatus) {
    const conflict = await findActiveBookingForSeat(seatId, travelDate, idNum);
    if (conflict) {
      return {
        success: false,
        message: 'Another active reservation already uses that seat and date.',
      };
    }
  }

  const now = new Date();
  let lockedUntil = toIsoOrNull(updates.lockedUntil) || existing.locked_until;
  if (status === 'LOCKED') {
    if (!lockedUntil || new Date(lockedUntil) <= now) {
      lockedUntil = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
    }
  } else if (status === 'CONFIRMED') {
    if (!lockedUntil || new Date(lockedUntil) <= now) {
      lockedUntil = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    }
  }

  const fields = {
    user_id: updates.userId ? parseInt(updates.userId, 10) : existing.user_id,
    seat_id: seatId,
    travel_date: travelDate,
    boarding_stop_id:
      updates.boardingStopId !== undefined
        ? parseInt(updates.boardingStopId, 10) || null
        : existing.boarding_stop_id,
    drop_stop_id:
      updates.dropStopId !== undefined
        ? parseInt(updates.dropStopId, 10) || null
        : existing.drop_stop_id,
    fare_amount:
      updates.fareAmount !== undefined && Number.isFinite(Number(updates.fareAmount))
        ? Number(updates.fareAmount)
        : existing.fare_amount,
    status,
    locked_until: lockedUntil,
  };

  if (getDbMode() === 'MYSQL') {
    await query(
      `
      UPDATE bookings
      SET user_id = ?, seat_id = ?, travel_date = ?, boarding_stop_id = ?,
          drop_stop_id = ?, fare_amount = ?, status = ?, locked_until = ?
      WHERE id = ?
      `,
      [
        fields.user_id,
        fields.seat_id,
        fields.travel_date,
        fields.boarding_stop_id,
        fields.drop_stop_id,
        fields.fare_amount,
        fields.status,
        fields.locked_until,
        idNum,
      ]
    );
  } else {
    const booking = memoryStore.bookings.find(item => Number(item.id) === idNum);
    if (!booking) {
      return { success: false, message: 'Reservation not found.' };
    }
    Object.assign(booking, fields);
  }

  return {
    success: true,
    booking: await getBookingWithDetails(idNum),
    previousSeatId: existing.seat_id,
    previousTravelDate: existing.travel_date,
  };
}

/**
 * Create a route and its two terminal stops.
 */
export async function createAdminRoute(routeData) {
  const routeNumber = String(routeData.routeNumber || '')
    .trim()
    .toUpperCase();
  const origin = String(routeData.origin || '').trim();
  const destination = String(routeData.destination || '').trim();
  const distanceKm = toNumber(routeData.distanceKm);
  const baseFare = toNumber(routeData.baseFare, 20);
  const originLatitude = toNumber(routeData.originLatitude, 27.700769);
  const originLongitude = toNumber(routeData.originLongitude, 85.30014);
  const destinationLatitude = toNumber(routeData.destinationLatitude, 27.7289);
  const destinationLongitude = toNumber(routeData.destinationLongitude, 85.3421);

  if (getDbMode() === 'MYSQL') {
    const result = await query(
      `
      INSERT INTO routes (route_number, origin, destination, total_distance_km, base_fare, is_active)
      VALUES (?, ?, ?, ?, ?, TRUE)
      `,
      [routeNumber, origin, destination, distanceKm, baseFare]
    );
    const routeId = result.insertId;

    await query(
      `
      INSERT INTO bus_stops
        (route_id, stop_name, sequence_order, latitude, longitude, fare_from_origin)
      VALUES
        (?, ?, 1, ?, ?, 0),
        (?, ?, 2, ?, ?, ?)
      `,
      [
        routeId,
        origin,
        originLatitude,
        originLongitude,
        routeId,
        destination,
        destinationLatitude,
        destinationLongitude,
        baseFare,
      ]
    );

    return {
      id: routeId,
      route_number: routeNumber,
      origin,
      destination,
      total_distance_km: distanceKm,
      base_fare: baseFare,
      is_active: true,
      status: 'ACTIVE',
      stop_count: 2,
      bus_count: 0,
      stops: [
        {
          route_id: routeId,
          stop_name: origin,
          sequence_order: 1,
          latitude: originLatitude,
          longitude: originLongitude,
          fare_from_origin: 0,
        },
        {
          route_id: routeId,
          stop_name: destination,
          sequence_order: 2,
          latitude: destinationLatitude,
          longitude: destinationLongitude,
          fare_from_origin: baseFare,
        },
      ],
      buses: [],
    };
  }

  const nextRouteId =
    memoryStore.routes.reduce((max, route) => Math.max(max, Number(route.id) || 0), 0) + 1;
  const route = {
    id: nextRouteId,
    route_number: routeNumber,
    origin,
    destination,
    total_distance_km: distanceKm,
    base_fare: baseFare,
    is_active: true,
    created_at: new Date().toISOString(),
  };
  memoryStore.routes.push(route);

  const nextStopId =
    memoryStore.bus_stops.reduce((max, stop) => Math.max(max, Number(stop.id) || 0), 0) + 1;
  const stops = [
    {
      id: nextStopId,
      route_id: nextRouteId,
      stop_name: origin,
      sequence_order: 1,
      latitude: originLatitude,
      longitude: originLongitude,
      fare_from_origin: 0,
    },
    {
      id: nextStopId + 1,
      route_id: nextRouteId,
      stop_name: destination,
      sequence_order: 2,
      latitude: destinationLatitude,
      longitude: destinationLongitude,
      fare_from_origin: baseFare,
    },
  ];
  memoryStore.bus_stops.push(...stops);

  return {
    ...route,
    status: 'ACTIVE',
    stop_count: stops.length,
    bus_count: 0,
    stops,
    buses: [],
  };
}
