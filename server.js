/**
 * ============================================================================
 * Integrated Smart Bus Transit System - Core Node.js API & Real-Time Server
 * Student: Shubham Sedai | University ID: 25028947
 * Tech Stack: Express, Socket.IO, MySQL2 (with auto-fallback), Leaflet.js
 * ============================================================================
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mysql = require('mysql2/promise');
const cors = require('cors');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 5000;
const PUBLIC_DIR = path.join(__dirname, 'public');

app.use(cors());
app.use(express.json());
app.use(express.static(PUBLIC_DIR));

// ----------------------------------------------------------------------------
// DATABASE ABSTRACTION LAYER (Dual-Mode: MySQL 8.0+ or In-Memory Relational Engine)
// ----------------------------------------------------------------------------
let dbMode = 'IN_MEMORY';
let mysqlPool = null;

// In-Memory Relational Store (Mirroring MySQL Schema)
const memoryStore = {
  users: [
    { id: 1, full_name: 'System Administrator', email: 'admin@transit.edu', phone: '+9779800000001', role: 'ADMIN', rfid_uid: null, wallet_balance: 0.00, student_id: null },
    { id: 2, full_name: 'Driver Ram Sharma', email: 'driver.ram@transit.edu', phone: '+9779800000002', role: 'DRIVER', rfid_uid: null, wallet_balance: 0.00, student_id: null },
    { id: 3, full_name: 'Shubham Sedai', email: 'student@transit.edu', phone: '+9779800000003', role: 'PASSENGER', rfid_uid: 'E2806894', wallet_balance: 425.00, student_id: 'NP05CP4A250062', college_name: 'Itahari International College / London Met' },
    { id: 4, full_name: 'Commuter Sunita', email: 'sunita@transit.edu', phone: '+9779800000004', role: 'PASSENGER', rfid_uid: 'A1B2C3D4', wallet_balance: 50.00, student_id: null }
  ],
  college_bus_passes: [
    {
      id: 1,
      user_id: 3,
      student_id: 'NP05CP4A250062',
      pass_type: 'SEMESTER',
      route_id: 1,
      route_name: 'ROUTE-101 (Central Terminal <-> University Campus)',
      valid_from: '2026-09-01',
      valid_until: '2027-02-28',
      amount_paid: 12000.00,
      status: 'ACTIVE',
      pass_token: 'PASS-NP05CP4A-SEM26',
      created_at: new Date().toISOString()
    }
  ],
  routes: [
    { id: 1, route_number: 'ROUTE-101', origin: 'Central Transit Terminal', destination: 'University Campus', total_distance_km: 12.80, base_fare: 20.00 }
  ],
  bus_stops: [
    { id: 1, route_id: 1, stop_name: 'Central Transit Terminal', sequence_order: 1, latitude: 27.700769, longitude: 85.300140, fare_from_origin: 0.00 },
    { id: 2, route_id: 1, stop_name: 'City Square Plaza', sequence_order: 2, latitude: 27.708210, longitude: 85.315480, fare_from_origin: 20.00 },
    { id: 3, route_id: 1, stop_name: 'General Hospital Gate', sequence_order: 3, latitude: 27.717520, longitude: 85.328900, fare_from_origin: 35.00 },
    { id: 4, route_id: 1, stop_name: 'University Campus Main', sequence_order: 4, latitude: 27.728900, longitude: 85.342100, fare_from_origin: 50.00 }
  ],
  buses: [
    { id: 1, bus_number: 'BUS-01', license_plate: 'BA-2-KHA-1024', route_id: 1, device_imei: '864201040001234', total_seats: 8, current_latitude: 27.700769, current_longitude: 85.300140, speed_kmh: 0.00, last_telemetry_at: new Date().toISOString() }
  ],
  seats: [
    { id: 1, bus_id: 1, seat_number: '1A', seat_type: 'WINDOW' },
    { id: 2, bus_id: 1, seat_number: '1B', seat_type: 'AISLE' },
    { id: 3, bus_id: 1, seat_number: '2A', seat_type: 'WINDOW' },
    { id: 4, bus_id: 1, seat_number: '2B', seat_type: 'AISLE' },
    { id: 5, bus_id: 1, seat_number: '3A', seat_type: 'WINDOW' },
    { id: 6, bus_id: 1, seat_number: '3B', seat_type: 'AISLE' },
    { id: 7, bus_id: 1, seat_number: '4A', seat_type: 'WINDOW' },
    { id: 8, bus_id: 1, seat_number: '4B', seat_type: 'AISLE' }
  ],
  bookings: [
    {
      id: 1,
      booking_reference: 'BK-SAMPLE-CONFIRMED',
      user_id: 4,
      bus_id: 1,
      seat_id: 7, // 4A is booked
      boarding_stop_id: 1,
      drop_stop_id: 4,
      travel_date: new Date().toISOString().split('T')[0],
      fare_amount: 50.00,
      status: 'CONFIRMED',
      locked_until: new Date(Date.now() + 86400000).toISOString(),
      created_at: new Date().toISOString()
    }
  ],
  transactions: [
    {
      id: 1,
      transaction_reference: 'TX-INIT-001',
      user_id: 4,
      booking_id: 1,
      transaction_type: 'TICKET_PURCHASE',
      payment_method: 'ONLINE_GATEWAY',
      gateway_provider: 'STRIPE',
      gateway_transaction_id: 'pi_test_12345',
      amount: 50.00,
      status: 'SUCCESS',
      remarks: 'Pre-seeded demonstration ticket purchase',
      created_at: new Date().toISOString()
    }
  ]
};

async function initDatabase() {
  const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'bus_transit_db',
    port: parseInt(process.env.DB_PORT || '3306')
  };

  try {
    const testConn = await mysql.createConnection({
      host: dbConfig.host,
      user: dbConfig.user,
      password: dbConfig.password,
      port: dbConfig.port
    });

    await testConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\``);
    await testConn.end();

    mysqlPool = mysql.createPool({
      ...dbConfig,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    // Test query
    const [rows] = await mysqlPool.query('SELECT 1 + 1 AS solution');
    if (rows[0].solution === 2) {
      dbMode = 'MYSQL';
      console.log(`[DATABASE] Successfully connected to MySQL server on ${dbConfig.host}:${dbConfig.port}`);
    }
  } catch (err) {
    dbMode = 'IN_MEMORY';
    console.log(`[DATABASE] Local MySQL server not found (${err.code || err.message}).`);
    console.log(`[DATABASE] Automatically running in high-performance In-Memory Relational Mode.`);
    console.log(`[DATABASE] All 10-minute seat locks, RFID tap-to-pay, and GPS telemetry work seamlessly!`);
  }
}

// ----------------------------------------------------------------------------
// API ROUTE 1: GET BUSES & STOPS
// ----------------------------------------------------------------------------
app.get('/api/buses', async (req, res) => {
  if (dbMode === 'MYSQL') {
    try {
      const [buses] = await mysqlPool.query(`
        SELECT b.*, r.route_number, r.origin, r.destination 
        FROM buses b LEFT JOIN routes r ON b.route_id = r.id
      `);
      return res.json(buses);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  } else {
    const buses = memoryStore.buses.map(b => {
      const route = memoryStore.routes.find(r => r.id === b.route_id);
      return {
        ...b,
        route_number: route ? route.route_number : 'ROUTE-101',
        origin: route ? route.origin : 'Origin',
        destination: route ? route.destination : 'Destination'
      };
    });
    return res.json(buses);
  }
});

app.get('/api/stops', async (req, res) => {
  if (dbMode === 'MYSQL') {
    try {
      const [stops] = await mysqlPool.query(`SELECT * FROM bus_stops ORDER BY sequence_order ASC`);
      return res.json(stops);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  } else {
    return res.json(memoryStore.bus_stops);
  }
});

// ----------------------------------------------------------------------------
// API ROUTE 2: GET SEATS WITH 10-MINUTE LOCK EXPIRATION EVALUATION
// ----------------------------------------------------------------------------
app.get('/api/seats', async (req, res) => {
  const travelDate = req.query.date || new Date().toISOString().split('T')[0];
  const busId = parseInt(req.query.busId || '1');
  const now = new Date();

  if (dbMode === 'MYSQL') {
    try {
      const [rows] = await mysqlPool.query(`
        SELECT 
          s.id AS seat_id,
          s.seat_number,
          s.seat_type,
          b.id AS booking_id,
          b.status AS booking_status,
          b.locked_until,
          b.booking_reference
        FROM seats s
        LEFT JOIN bookings b 
          ON s.id = b.seat_id 
          AND b.travel_date = ?
          AND (b.status = 'CONFIRMED' OR (b.status = 'LOCKED' AND b.locked_until > NOW()))
        WHERE s.bus_id = ?
        ORDER BY s.seat_number ASC
      `, [travelDate, busId]);

      const seats = rows.map(r => ({
        seat_id: r.seat_id,
        seat_number: r.seat_number,
        seat_type: r.seat_type,
        availability: r.booking_status === 'CONFIRMED' ? 'BOOKED' : (r.booking_status === 'LOCKED' ? 'LOCKED' : 'AVAILABLE'),
        locked_until: r.locked_until,
        booking_reference: r.booking_reference
      }));

      return res.json({ travel_date: travelDate, seats });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  } else {
    // Clean up expired locks in memory
    memoryStore.bookings.forEach(b => {
      if (b.status === 'LOCKED' && new Date(b.locked_until) <= now) {
        b.status = 'EXPIRED';
      }
    });

    const seats = memoryStore.seats.filter(s => s.bus_id === busId).map(s => {
      const activeBooking = memoryStore.bookings.find(b =>
        b.seat_id === s.id &&
        b.travel_date === travelDate &&
        (b.status === 'CONFIRMED' || (b.status === 'LOCKED' && new Date(b.locked_until) > now))
      );

      let availability = 'AVAILABLE';
      let lockedUntil = null;
      let bookingRef = null;

      if (activeBooking) {
        availability = activeBooking.status === 'CONFIRMED' ? 'BOOKED' : 'LOCKED';
        lockedUntil = activeBooking.locked_until;
        bookingRef = activeBooking.booking_reference;
      }

      return {
        seat_id: s.id,
        seat_number: s.seat_number,
        seat_type: s.seat_type,
        availability,
        locked_until: lockedUntil,
        booking_reference: bookingRef
      };
    });

    return res.json({ travel_date: travelDate, seats });
  }
});

// ----------------------------------------------------------------------------
// API ROUTE 3: TELEMETRY INGESTION (From ESP32 / SIM800L or Web Simulator)
// ----------------------------------------------------------------------------
app.post('/api/telemetry', async (req, res) => {
  const { imei, bus_id, latitude, longitude, speed } = req.body;
  const lat = parseFloat(latitude);
  const lng = parseFloat(longitude);
  const spd = parseFloat(speed || 0);

  if (isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ success: false, message: 'Valid latitude and longitude required.' });
  }

  const busIdentifier = bus_id || 'BUS-01';
  const nowIso = new Date().toISOString();

  if (dbMode === 'MYSQL') {
    try {
      await mysqlPool.query(`
        UPDATE buses 
        SET current_latitude = ?, current_longitude = ?, speed_kmh = ?, last_telemetry_at = NOW() 
        WHERE device_imei = ? OR bus_number = ?
      `, [lat, lng, spd, imei || '', busIdentifier]);
    } catch (err) {
      console.error('MySQL Telemetry Update Error:', err.message);
    }
  } else {
    const bus = memoryStore.buses.find(b => b.bus_number === busIdentifier || b.device_imei === imei);
    if (bus) {
      bus.current_latitude = lat;
      bus.current_longitude = lng;
      bus.speed_kmh = spd;
      bus.last_telemetry_at = nowIso;
    }
  }

  const broadcastPayload = {
    busNumber: busIdentifier,
    latitude: lat,
    longitude: lng,
    speedKmh: spd,
    timestamp: nowIso
  };

  // Broadcast to all connected web clients in real-time
  io.emit('bus_location_update', broadcastPayload);

  return res.status(200).json({ success: true, message: 'Telemetry received & broadcasted.', data: broadcastPayload });
});

// ----------------------------------------------------------------------------
// API ROUTE 4: 10-MINUTE SEAT LOCKING ENDPOINT (Concurrency Safe)
// ----------------------------------------------------------------------------
app.post('/api/seats/lock', async (req, res) => {
  const { userId, busId, seatId, boardingStopId, dropStopId, travelDate } = req.body;
  const targetDate = travelDate || new Date().toISOString().split('T')[0];
  const targetSeat = parseInt(seatId);
  const targetBus = parseInt(busId || '1');
  const targetUser = parseInt(userId || '3'); // Default to demo student

  if (!targetSeat) {
    return res.status(400).json({ success: false, message: 'seatId is required.' });
  }

  const lockUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const bookingRef = 'BK-' + Date.now();
  const fareAmount = 50.00; // Calculated or standard fare

  if (dbMode === 'MYSQL') {
    const connection = await mysqlPool.getConnection();
    try {
      await connection.beginTransaction();

      // Check conflict with row-level lock
      const [conflicts] = await connection.query(`
        SELECT id, status, locked_until 
        FROM bookings 
        WHERE seat_id = ? AND travel_date = ?
          AND (status = 'CONFIRMED' OR (status = 'LOCKED' AND locked_until > NOW()))
        FOR UPDATE
      `, [targetSeat, targetDate]);

      if (conflicts.length > 0) {
        await connection.rollback();
        return res.status(409).json({
          success: false,
          message: conflicts[0].status === 'CONFIRMED' ? 'Seat already purchased.' : 'Seat currently locked by another passenger.'
        });
      }

      const [result] = await connection.query(`
        INSERT INTO bookings 
        (booking_reference, user_id, bus_id, seat_id, boarding_stop_id, drop_stop_id, travel_date, fare_amount, status, locked_until)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'LOCKED', NOW() + INTERVAL 10 MINUTE)
      `, [bookingRef, targetUser, targetBus, targetSeat, boardingStopId || 1, dropStopId || 4, targetDate, fareAmount]);

      await connection.commit();

      io.emit('seat_status_changed', {
        seatId: targetSeat,
        status: 'LOCKED',
        lockedUntil: lockUntil
      });

      return res.status(201).json({
        success: true,
        message: 'Seat successfully locked for 10 minutes.',
        bookingReference: bookingRef,
        fareAmount,
        lockedUntil,
        expiresInSeconds: 600
      });
    } catch (err) {
      await connection.rollback();
      return res.status(500).json({ success: false, error: err.message });
    } finally {
      connection.release();
    }
  } else {
    // Memory store atomic check
    const now = new Date();
    const conflict = memoryStore.bookings.find(b =>
      b.seat_id === targetSeat &&
      b.travel_date === targetDate &&
      (b.status === 'CONFIRMED' || (b.status === 'LOCKED' && new Date(b.locked_until) > now))
    );

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: conflict.status === 'CONFIRMED' ? 'Seat already booked.' : 'Seat currently held by another passenger.'
      });
    }

    const newBooking = {
      id: memoryStore.bookings.length + 1,
      booking_reference: bookingRef,
      user_id: targetUser,
      bus_id: targetBus,
      seat_id: targetSeat,
      boarding_stop_id: boardingStopId || 1,
      drop_stop_id: dropStopId || 4,
      travel_date: targetDate,
      fare_amount: fareAmount,
      status: 'LOCKED',
      locked_until: lockUntil,
      created_at: new Date().toISOString()
    };

    memoryStore.bookings.push(newBooking);

    io.emit('seat_status_changed', {
      seatId: targetSeat,
      status: 'LOCKED',
      lockedUntil: lockUntil
    });

    return res.status(201).json({
      success: true,
      message: 'Seat held for 10 minutes.',
      bookingReference: bookingRef,
      fareAmount,
      lockedUntil,
      expiresInSeconds: 600
    });
  }
});

// ----------------------------------------------------------------------------
// API ROUTE 5: CONFIRM SEAT BOOKING (Simulates Stripe/Razorpay Checkout Verification)
// ----------------------------------------------------------------------------
app.post('/api/seats/confirm', async (req, res) => {
  const { bookingReference, paymentMethod } = req.body;

  if (!bookingReference) {
    return res.status(400).json({ success: false, message: 'bookingReference required.' });
  }

  const now = new Date();
  const method = paymentMethod || 'STRIPE';

  if (dbMode === 'MYSQL') {
    const conn = await mysqlPool.getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.query(`
        SELECT * FROM bookings 
        WHERE booking_reference = ? AND status = 'LOCKED' AND locked_until > NOW()
        FOR UPDATE
      `, [bookingReference]);

      if (rows.length === 0) {
        await conn.rollback();
        return res.status(400).json({ success: false, message: 'Reservation hold expired or invalid.' });
      }

      const booking = rows[0];
      await conn.query(`UPDATE bookings SET status = 'CONFIRMED' WHERE id = ?`, [booking.id]);

      const txRef = 'TX-PAY-' + Date.now();
      await conn.query(`
        INSERT INTO transactions 
        (transaction_reference, user_id, booking_id, transaction_type, payment_method, gateway_provider, amount, status, remarks)
        VALUES (?, ?, ?, 'TICKET_PURCHASE', 'ONLINE_GATEWAY', ?, ?, 'SUCCESS', ?)
      `, [txRef, booking.user_id, booking.id, method, booking.fare_amount, `Verified online checkout for ${bookingReference}`]);

      await conn.commit();

      io.emit('seat_status_changed', {
        seatId: booking.seat_id,
        status: 'CONFIRMED'
      });

      return res.json({
        success: true,
        message: 'Payment verified! Ticket confirmed.',
        bookingReference,
        transactionReference: txRef,
        seatId: booking.seat_id
      });
    } catch (err) {
      await conn.rollback();
      return res.status(500).json({ success: false, error: err.message });
    } finally {
      conn.release();
    }
  } else {
    const booking = memoryStore.bookings.find(b =>
      b.booking_reference === bookingReference &&
      b.status === 'LOCKED' &&
      new Date(b.locked_until) > now
    );

    if (!booking) {
      return res.status(400).json({ success: false, message: 'Booking hold expired or not found.' });
    }

    booking.status = 'CONFIRMED';
    const txRef = 'TX-PAY-' + Date.now();

    memoryStore.transactions.unshift({
      id: memoryStore.transactions.length + 1,
      transaction_reference: txRef,
      user_id: booking.user_id,
      booking_id: booking.id,
      transaction_type: 'TICKET_PURCHASE',
      payment_method: 'ONLINE_GATEWAY',
      gateway_provider: method,
      amount: booking.fare_amount,
      status: 'SUCCESS',
      remarks: `Online ticket checkout for ${bookingReference}`,
      created_at: new Date().toISOString()
    });

    io.emit('seat_status_changed', {
      seatId: booking.seat_id,
      status: 'CONFIRMED'
    });

    return res.json({
      success: true,
      message: 'Payment verified! Ticket confirmed.',
      bookingReference,
      transactionReference: txRef,
      seatId: booking.seat_id
    });
  }
});

// ----------------------------------------------------------------------------
// API ROUTE 6: CONTACTLESS RFID TAP-TO-PAY ENDPOINT
// ----------------------------------------------------------------------------
app.post('/api/rfid/tap', async (req, res) => {
  const { rfid_uid, bus_id } = req.body;
  const cardUid = rfid_uid || 'E2806894';
  const busNum = bus_id || 'BUS-01';
  const fare = 25.00;

  if (dbMode === 'MYSQL') {
    const conn = await mysqlPool.getConnection();
    try {
      await conn.beginTransaction();

      const [users] = await conn.query(`SELECT * FROM users WHERE rfid_uid = ? FOR UPDATE`, [cardUid]);
      if (users.length === 0) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: `Card UID ${cardUid} not registered.` });
      }

      const user = users[0];
      const bal = parseFloat(user.wallet_balance);
      if (bal < fare) {
        await conn.rollback();
        return res.status(402).json({
          success: false,
          message: `Insufficient balance (Rs. ${bal.toFixed(2)}). Fare is Rs. ${fare.toFixed(2)}.`
        });
      }

      const newBal = bal - fare;
      await conn.query(`UPDATE users SET wallet_balance = ? WHERE id = ?`, [newBal, user.id]);

      const txRef = 'TX-TAP-' + Date.now();
      await conn.query(`
        INSERT INTO transactions 
        (transaction_reference, user_id, transaction_type, payment_method, gateway_provider, amount, status, remarks)
        VALUES (?, ?, 'RFID_TAP_FARE', 'RFID_WALLET', 'INTERNAL_WALLET', ?, 'SUCCESS', ?)
      `, [txRef, user.id, fare, `Bus tap fare on ${busNum}`]);

      await conn.commit();

      const tapNotification = {
        userName: user.full_name,
        cardUid,
        deducted: fare,
        remainingBalance: newBal,
        time: new Date().toLocaleTimeString()
      };

      io.emit('rfid_tap_notification', tapNotification);

      return res.json({
        success: true,
        message: 'Tap-to-pay successful!',
        ...tapNotification
      });
    } catch (err) {
      await conn.rollback();
      return res.status(500).json({ success: false, error: err.message });
    } finally {
      conn.release();
    }
  } else {
    const user = memoryStore.users.find(u => u.rfid_uid === cardUid);
    if (!user) {
      return res.status(404).json({ success: false, message: `RFID card ${cardUid} is not registered.` });
    }

    if (user.wallet_balance < fare) {
      return res.status(402).json({
        success: false,
        message: `Insufficient funds: Rs. ${user.wallet_balance.toFixed(2)} available, Rs. ${fare.toFixed(2)} needed.`
      });
    }

    user.wallet_balance = parseFloat((user.wallet_balance - fare).toFixed(2));
    const txRef = 'TX-TAP-' + Date.now();

    const txRecord = {
      id: memoryStore.transactions.length + 1,
      transaction_reference: txRef,
      user_id: user.id,
      booking_id: null,
      transaction_type: 'RFID_TAP_FARE',
      payment_method: 'RFID_WALLET',
      gateway_provider: 'INTERNAL_WALLET',
      amount: fare,
      status: 'SUCCESS',
      remarks: `Bus tap fare on ${busNum}`,
      created_at: new Date().toISOString()
    };
    memoryStore.transactions.unshift(txRecord);

    const tapData = {
      userName: user.full_name,
      cardUid,
      deducted: fare,
      remainingBalance: user.wallet_balance,
      time: new Date().toLocaleTimeString()
    };

    io.emit('rfid_tap_notification', tapData);

    return res.json({
      success: true,
      message: 'Tap successful!',
      ...tapData
    });
  }
});

// ----------------------------------------------------------------------------
// API ROUTE 7: TRANSACTIONS FEED & USERS LIST
// ----------------------------------------------------------------------------
app.get('/api/transactions', async (req, res) => {
  if (dbMode === 'MYSQL') {
    try {
      const [rows] = await mysqlPool.query(`
        SELECT t.*, u.full_name, u.email 
        FROM transactions t 
        JOIN users u ON t.user_id = u.id 
        ORDER BY t.id DESC LIMIT 20
      `);
      return res.json(rows);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  } else {
    const list = memoryStore.transactions.map(t => {
      const u = memoryStore.users.find(user => user.id === t.user_id);
      return {
        ...t,
        full_name: u ? u.full_name : 'Unknown User',
        email: u ? u.email : 'n/a'
      };
    });
    return res.json(list.slice(0, 20));
  }
});

app.get('/api/users', (req, res) => {
  return res.json(memoryStore.users);
});

// ----------------------------------------------------------------------------
// API ROUTE 8: COLLEGE BUS FEE & STUDENT PASS PORTAL
// ----------------------------------------------------------------------------
app.get('/api/college-fees/profile/:userId', (req, res) => {
  const userId = parseInt(req.params.userId || '3');
  const user = memoryStore.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ success: false, message: 'Student user not found.' });
  }

  const activePass = memoryStore.college_bus_passes.find(p => p.user_id === userId && p.status === 'ACTIVE');

  return res.json({
    success: true,
    user: {
      id: user.id,
      fullName: user.full_name,
      studentId: user.student_id || 'NP05CP4A250062',
      collegeName: user.college_name || 'Itahari International College / London Met',
      rfidUid: user.rfid_uid,
      walletBalance: user.wallet_balance
    },
    activePass: activePass || null,
    availableFeeOptions: [
      { id: 'SEMESTER_PASS', name: 'Semester College Bus Pass (6 Months)', amount: 12000.00, durationDays: 180, description: 'Unlimited rides on campus route for the full semester' },
      { id: 'MONTHLY_PASS', name: 'Monthly College Bus Pass (30 Days)', amount: 2500.00, durationDays: 30, description: 'Unlimited rides on campus route for 30 calendar days' },
      { id: 'WALLET_TOPUP_500', name: 'RFID Smart Card Wallet Recharge', amount: 500.00, durationDays: 0, description: 'Adds Rs. 500 stored value to student RFID card' },
      { id: 'WALLET_TOPUP_1000', name: 'RFID Smart Card Wallet Recharge', amount: 1000.00, durationDays: 0, description: 'Adds Rs. 1000 stored value to student RFID card' }
    ]
  });
});

app.post('/api/college-fees/pay', (req, res) => {
  const { userId, feeOptionId, paymentGateway, customAmount } = req.body;
  const uid = parseInt(userId || '3');
  const user = memoryStore.users.find(u => u.id === uid);
  const gateway = paymentGateway || 'ESEWA'; // ESEWA, KHALTI, STRIPE, RAZORPAY

  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  let amount = 0;
  let passType = null;
  let durationDays = 0;
  let remarks = '';

  if (feeOptionId === 'SEMESTER_PASS') {
    amount = 12000.00;
    passType = 'SEMESTER';
    durationDays = 180;
    remarks = `Semester College Bus Fee via ${gateway}`;
  } else if (feeOptionId === 'MONTHLY_PASS') {
    amount = 2500.00;
    passType = 'MONTHLY';
    durationDays = 30;
    remarks = `Monthly College Bus Pass via ${gateway}`;
  } else if (feeOptionId === 'WALLET_TOPUP_500') {
    amount = 500.00;
    remarks = `RFID Wallet Recharge (Rs. 500) via ${gateway}`;
  } else if (feeOptionId === 'WALLET_TOPUP_1000') {
    amount = 1000.00;
    remarks = `RFID Wallet Recharge (Rs. 1000) via ${gateway}`;
  } else if (feeOptionId === 'CUSTOM_WALLET') {
    amount = parseFloat(customAmount || 100);
    remarks = `RFID Wallet Recharge (Rs. ${amount}) via ${gateway}`;
  } else {
    return res.status(400).json({ success: false, message: 'Invalid fee option selected.' });
  }

  const txRef = 'TX-FEE-' + Date.now();
  let generatedPass = null;

  // If pass purchase, generate new active college pass
  if (passType) {
    // Expire previous active passes
    memoryStore.college_bus_passes.forEach(p => {
      if (p.user_id === uid && p.status === 'ACTIVE') {
        p.status = 'REPLACED';
      }
    });

    const validFrom = new Date();
    const validUntil = new Date(Date.now() + durationDays * 86400000);
    const passToken = 'PASS-' + (user.student_id || 'NP05') + '-' + Math.floor(1000 + Math.random() * 9000);

    generatedPass = {
      id: memoryStore.college_bus_passes.length + 1,
      user_id: uid,
      student_id: user.student_id || 'NP05CP4A250062',
      pass_type: passType,
      route_id: 1,
      route_name: 'ROUTE-101 (Central Terminal <-> University Campus)',
      valid_from: validFrom.toISOString().split('T')[0],
      valid_until: validUntil.toISOString().split('T')[0],
      amount_paid: amount,
      status: 'ACTIVE',
      pass_token: passToken,
      created_at: new Date().toISOString()
    };
    memoryStore.college_bus_passes.unshift(generatedPass);
  } else {
    // It's a wallet recharge! Add funds to student RFID card balance
    user.wallet_balance = parseFloat((user.wallet_balance + amount).toFixed(2));
  }

  // Record into transactions ledger
  const txRecord = {
    id: memoryStore.transactions.length + 1,
    transaction_reference: txRef,
    user_id: uid,
    booking_id: null,
    transaction_type: passType ? 'COLLEGE_BUS_FEE' : 'WALLET_TOPUP',
    payment_method: 'ONLINE_GATEWAY',
    gateway_provider: gateway,
    amount: amount,
    status: 'SUCCESS',
    remarks: remarks,
    created_at: new Date().toISOString()
  };
  memoryStore.transactions.unshift(txRecord);

  // Broadcast real-time payment event to connected dashboard
  io.emit('college_fee_paid', {
    studentName: user.full_name,
    studentId: user.student_id || 'NP05CP4A250062',
    amount: amount,
    feeOption: passType ? `${passType} Bus Pass` : 'RFID Wallet Top-Up',
    gateway: gateway,
    newWalletBalance: user.wallet_balance,
    passToken: generatedPass ? generatedPass.pass_token : null,
    timestamp: new Date().toLocaleTimeString()
  });

  return res.status(201).json({
    success: true,
    message: passType ? 'College bus fee payment approved! Bus Pass issued.' : 'RFID Card balance successfully recharged!',
    transactionReference: txRef,
    amountPaid: amount,
    gatewayProvider: gateway,
    newWalletBalance: user.wallet_balance,
    pass: generatedPass
  });
});

// ----------------------------------------------------------------------------
// START SERVER
// ----------------------------------------------------------------------------
initDatabase().then(() => {
  server.listen(PORT, () => {
    console.log(`\n==================================================================`);
    console.log(`  SMART TRANSIT SYSTEM: NODE.JS API & REAL-TIME WEB SERVER`);
    console.log(`  Target: 2nd Year Semester Project (SYP) 2026`);
    console.log(`  Mode: ${dbMode} Storage Engine`);
    console.log(`  Local URL: http://localhost:${PORT}`);
    console.log(`==================================================================\n`);
  });
});
