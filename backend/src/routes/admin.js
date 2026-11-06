/**
 * Administration Routes
 * Project: Smart Bus Transit & College Fee System
 *
 * All endpoints are protected by requireAuth + requireAdmin.
 */

import express from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import {
  createUser,
  getUserByEmail,
  getUserByPhone,
  getUserByRfid,
  getUserById,
  listUsers,
  setUserActive,
  updateUser,
} from '../db/queries/users.js';
import {
  createAdminBooking,
  createAdminRoute,
  getAdminOverview,
  getAdminRoutes,
  getAdminSeatMap,
  getAdminTransactions,
  getDailyRevenue,
  updateAdminBooking,
} from '../db/queries/admin.js';
import { getIo } from '../services/socketService.js';
import { emitSeatStatus } from '../services/notificationService.js';

const router = express.Router();
const VALID_ROLES = ['PASSENGER', 'DRIVER', 'ADMIN'];

router.use(requireAuth, requireAdmin);

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normaliseRole(value) {
  return cleanString(value).toUpperCase();
}

function normaliseRfid(value) {
  const rfid = cleanString(value).toUpperCase();
  return rfid || null;
}

function parseBoolean(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function emitAdminUpdate(entity) {
  const io = getIo();
  if (io) {
    io.emit('admin_dashboard_updated', {
      entity,
      at: new Date().toISOString(),
    });
  }
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * GET /api/admin/overview
 */
router.get('/overview', async (req, res) => {
  try {
    const overview = await getAdminOverview();
    return res.json({ success: true, ...overview });
  } catch (err) {
    console.error('[ADMIN_OVERVIEW_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to load the administration overview.',
      error: err.message,
    });
  }
});

/**
 * GET /api/admin/users
 */
router.get('/users', async (req, res) => {
  try {
    const users = await listUsers({
      search: req.query.search,
      role: req.query.role,
      status: req.query.status,
    });
    return res.json({ success: true, users, total: users.length });
  } catch (err) {
    console.error('[ADMIN_USERS_LIST_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to load users.',
      error: err.message,
    });
  }
});

/**
 * GET /api/admin/users/:id
 */
router.get('/users/:id', async (req, res) => {
  try {
    const user = await getUserById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.json({ success: true, user });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Unable to load the user.',
      error: err.message,
    });
  }
});

/**
 * POST /api/admin/users
 */
router.post('/users', async (req, res) => {
  try {
    const fullName = cleanString(req.body.fullName);
    const email = cleanString(req.body.email).toLowerCase();
    const phone = cleanString(req.body.phone);
    const password = cleanString(req.body.password);
    const role = normaliseRole(req.body.role) || 'PASSENGER';
    const studentId = cleanString(req.body.studentId) || null;
    const collegeName = cleanString(req.body.collegeName) || null;
    const rfidUid = normaliseRfid(req.body.rfidUid);
    const walletBalance = Number(req.body.walletBalance || 0);

    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, phone and password are required.',
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid user role.' });
    }

    if (!Number.isFinite(walletBalance) || walletBalance < 0) {
      return res.status(400).json({
        success: false,
        message: 'Wallet balance must be a positive number.',
      });
    }

    if (await getUserByEmail(email)) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    if (await getUserByPhone(phone)) {
      return res.status(409).json({
        success: false,
        message: 'An account with this phone number already exists.',
      });
    }

    if (rfidUid && (await getUserByRfid(rfidUid))) {
      return res.status(409).json({
        success: false,
        message: 'This RFID card is already linked to another account.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await createUser({
      fullName,
      email,
      phone,
      passwordHash,
      role,
      studentId,
      collegeName,
      rfidUid,
      walletBalance,
    });

    emitAdminUpdate('users');
    return res.status(201).json({
      success: true,
      message: 'User account created successfully.',
      user,
    });
  } catch (err) {
    console.error('[ADMIN_USER_CREATE_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to create the user account.',
      error: err.message,
    });
  }
});

/**
 * PATCH /api/admin/users/:id
 */
router.patch('/users/:id', async (req, res) => {
  try {
    const targetId = parseInt(req.params.id, 10);
    const existing = await getUserById(targetId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const updates = {};
    const fullName = cleanString(req.body.fullName);
    const email = cleanString(req.body.email).toLowerCase();
    const phone = cleanString(req.body.phone);
    const password = cleanString(req.body.password);
    const role = normaliseRole(req.body.role);
    const studentId = cleanString(req.body.studentId);
    const collegeName = cleanString(req.body.collegeName);
    const rfidUid = normaliseRfid(req.body.rfidUid);
    const walletBalance = Number(req.body.walletBalance);

    if (req.body.fullName !== undefined) {
      if (!fullName) {
        return res.status(400).json({ success: false, message: 'Full name cannot be empty.' });
      }
      updates.fullName = fullName;
    }

    if (req.body.email !== undefined) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
      }
      const duplicate = await getUserByEmail(email);
      if (duplicate && Number(duplicate.id) !== targetId) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists.',
        });
      }
      updates.email = email;
    }

    if (req.body.phone !== undefined) {
      if (!phone) {
        return res.status(400).json({ success: false, message: 'Phone cannot be empty.' });
      }
      const duplicate = await getUserByPhone(phone);
      if (duplicate && Number(duplicate.id) !== targetId) {
        return res.status(409).json({
          success: false,
          message: 'An account with this phone number already exists.',
        });
      }
      updates.phone = phone;
    }

    if (req.body.role !== undefined) {
      if (!VALID_ROLES.includes(role)) {
        return res.status(400).json({ success: false, message: 'Invalid user role.' });
      }
      if (Number(req.user.id) === targetId && role !== 'ADMIN') {
        return res.status(400).json({
          success: false,
          message: 'You cannot remove your own administrator access.',
        });
      }
      updates.role = role;
    }

    if (req.body.studentId !== undefined) {
      updates.studentId = studentId || null;
    }
    if (req.body.collegeName !== undefined) {
      updates.collegeName = collegeName || null;
    }

    if (req.body.rfidUid !== undefined) {
      if (rfidUid) {
        const duplicate = await getUserByRfid(rfidUid);
        if (duplicate && Number(duplicate.id) !== targetId) {
          return res.status(409).json({
            success: false,
            message: 'This RFID card is already linked to another account.',
          });
        }
      }
      updates.rfidUid = rfidUid;
    }

    if (req.body.walletBalance !== undefined) {
      if (!Number.isFinite(walletBalance) || walletBalance < 0) {
        return res.status(400).json({
          success: false,
          message: 'Wallet balance must be a positive number.',
        });
      }
      updates.walletBalance = walletBalance;
    }

    if (password) {
      if (password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 6 characters long.',
        });
      }
      updates.passwordHash = await bcrypt.hash(password, 10);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No changes were supplied.',
      });
    }

    const result = await updateUser(targetId, updates);
    if (!result.success) {
      return res.status(400).json(result);
    }

    emitAdminUpdate('users');
    return res.json({
      success: true,
      message: 'User account updated successfully.',
      user: result.user,
    });
  } catch (err) {
    console.error('[ADMIN_USER_UPDATE_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to update the user account.',
      error: err.message,
    });
  }
});

/**
 * PATCH /api/admin/users/:id/status
 */
router.patch('/users/:id/status', async (req, res) => {
  try {
    const targetId = parseInt(req.params.id, 10);
    const target = await getUserById(targetId);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (req.body.isActive === undefined) {
      return res.status(400).json({ success: false, message: 'isActive is required.' });
    }

    const isActive = parseBoolean(req.body.isActive);

    if (!isActive && Number(req.user.id) === targetId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot disable your own administrator account.',
      });
    }

    if (!isActive && target.role === 'ADMIN') {
      const admins = await listUsers({ role: 'ADMIN' });
      const activeAdmins = admins.filter(admin => admin.is_active !== false);
      if (activeAdmins.length <= 1) {
        return res.status(400).json({
          success: false,
          message: 'At least one active administrator account is required.',
        });
      }
    }

    const result = await setUserActive(targetId, isActive);
    if (!result.success) {
      return res.status(400).json(result);
    }

    emitAdminUpdate('users');
    return res.json({
      success: true,
      message: isActive ? 'User account enabled.' : 'User account disabled.',
      user: result.user,
    });
  } catch (err) {
    console.error('[ADMIN_USER_STATUS_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to change the user status.',
      error: err.message,
    });
  }
});

/**
 * GET /api/admin/seats
 * Seat inventory with active lock/reservation details.
 */
router.get('/seats', async (req, res) => {
  try {
    const data = await getAdminSeatMap({
      busId: req.query.busId,
      travelDate: req.query.date,
      status: req.query.status,
      search: req.query.search,
    });
    return res.json({ success: true, ...data, total: data.seats.length });
  } catch (err) {
    console.error('[ADMIN_SEATS_LIST_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to load the seat inventory.',
      error: err.message,
    });
  }
});

/**
 * POST /api/admin/seats/:seatId/reserve
 * Create a lock or confirmed reservation on behalf of a passenger.
 */
router.post('/seats/:seatId/reserve', async (req, res) => {
  try {
    const result = await createAdminBooking({
      seatId: req.params.seatId,
      userId: req.body.userId,
      travelDate: req.body.travelDate,
      boardingStopId: req.body.boardingStopId,
      dropStopId: req.body.dropStopId,
      fareAmount: req.body.fareAmount,
      status: req.body.status,
      lockedUntil: req.body.lockedUntil,
    });

    if (!result.success) {
      return res.status(400).json(result);
    }

    emitSeatStatus({
      seatId: result.booking.seat_id,
      status: result.booking.status,
      lockedUntil: result.booking.locked_until,
      bookingReference: result.booking.booking_reference,
    });
    emitAdminUpdate('seats');

    return res.status(201).json({
      success: true,
      message: 'Reservation created successfully.',
      booking: result.booking,
    });
  } catch (err) {
    console.error('[ADMIN_SEAT_RESERVE_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to create the reservation.',
      error: err.message,
    });
  }
});

/**
 * PATCH /api/admin/bookings/:id
 * Edit a reservation, release a lock or cancel a confirmed booking.
 */
router.patch('/bookings/:id', async (req, res) => {
  try {
    const result = await updateAdminBooking(req.params.id, {
      userId: req.body.userId,
      status: req.body.status,
      travelDate: req.body.travelDate,
      seatId: req.body.seatId,
      boardingStopId: req.body.boardingStopId,
      dropStopId: req.body.dropStopId,
      fareAmount: req.body.fareAmount,
      lockedUntil: req.body.lockedUntil,
    });

    if (!result.success) {
      return res.status(400).json(result);
    }

    if (Number(result.previousSeatId) !== Number(result.booking.seat_id)) {
      emitSeatStatus({
        seatId: result.previousSeatId,
        status: 'AVAILABLE',
        travelDate: result.previousTravelDate,
      });
    }

    emitSeatStatus({
      seatId: result.booking.seat_id,
      status: result.booking.status,
      lockedUntil: result.booking.locked_until,
      bookingReference: result.booking.booking_reference,
    });
    emitAdminUpdate('seats');

    return res.json({
      success: true,
      message:
        String(result.booking.status).toUpperCase() === 'CANCELLED'
          ? 'Reservation released.'
          : 'Reservation updated successfully.',
      booking: result.booking,
    });
  } catch (err) {
    console.error('[ADMIN_BOOKING_UPDATE_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to update the reservation.',
      error: err.message,
    });
  }
});

/**
 * GET /api/admin/routes
 */
router.get('/routes', async (req, res) => {
  try {
    const routes = await getAdminRoutes();
    return res.json({ success: true, routes, total: routes.length });
  } catch (err) {
    console.error('[ADMIN_ROUTES_LIST_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to load routes.',
      error: err.message,
    });
  }
});

/**
 * POST /api/admin/routes
 */
router.post('/routes', async (req, res) => {
  try {
    const routeNumber = cleanString(req.body.routeNumber).toUpperCase();
    const origin = cleanString(req.body.origin);
    const destination = cleanString(req.body.destination);
    const distanceKm = Number(req.body.distanceKm || 0);
    const baseFare = Number(req.body.baseFare || 20);

    if (!routeNumber || !origin || !destination) {
      return res.status(400).json({
        success: false,
        message: 'Route number, origin and destination are required.',
      });
    }

    if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Distance must be a positive number.',
      });
    }

    if (!Number.isFinite(baseFare) || baseFare < 0) {
      return res.status(400).json({
        success: false,
        message: 'Base fare must be a positive number.',
      });
    }

    const routes = await getAdminRoutes();
    if (routes.some(route => String(route.route_number).toUpperCase() === routeNumber)) {
      return res.status(409).json({
        success: false,
        message: 'A route with this route number already exists.',
      });
    }

    const route = await createAdminRoute({
      routeNumber,
      origin,
      destination,
      distanceKm,
      baseFare,
      originLatitude: req.body.originLatitude,
      originLongitude: req.body.originLongitude,
      destinationLatitude: req.body.destinationLatitude,
      destinationLongitude: req.body.destinationLongitude,
    });

    emitAdminUpdate('routes');
    return res.status(201).json({
      success: true,
      message: 'Route created successfully.',
      route,
    });
  } catch (err) {
    console.error('[ADMIN_ROUTE_CREATE_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to create the route.',
      error: err.message,
    });
  }
});

/**
 * GET /api/admin/reports
 */
router.get('/reports', async (req, res) => {
  try {
    const [overview, transactions, dailyRevenue] = await Promise.all([
      getAdminOverview(),
      getAdminTransactions({
        search: req.query.search,
        type: req.query.type,
        status: req.query.status,
        limit: req.query.limit || 200,
      }),
      getDailyRevenue(7),
    ]);

    return res.json({
      success: true,
      summary: overview.stats,
      dailyRevenue,
      transactions,
      total: transactions.length,
    });
  } catch (err) {
    console.error('[ADMIN_REPORTS_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to load reports.',
      error: err.message,
    });
  }
});

/**
 * GET /api/admin/reports/export
 * Download the filtered transaction ledger as CSV.
 */
router.get('/reports/export', async (req, res) => {
  try {
    const transactions = await getAdminTransactions({
      search: req.query.search,
      type: req.query.type,
      status: req.query.status,
      limit: 5000,
    });

    const header = [
      'Reference',
      'User',
      'Email',
      'Student ID',
      'Type',
      'Amount (NPR)',
      'Method',
      'Provider',
      'Status',
      'Date',
    ];
    const rows = transactions.map(transaction => [
      transaction.transaction_reference,
      transaction.full_name,
      transaction.email,
      transaction.student_id,
      transaction.transaction_type,
      transaction.amount,
      transaction.payment_method,
      transaction.gateway_provider,
      transaction.status,
      transaction.created_at,
    ]);
    const csv = [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
    const stamp = new Date().toISOString().slice(0, 10);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="transit-report-${stamp}.csv"`);
    return res.send(`\uFEFF${csv}`);
  } catch (err) {
    console.error('[ADMIN_REPORT_EXPORT_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to export the report.',
      error: err.message,
    });
  }
});

export default router;
