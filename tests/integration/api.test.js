/**
 * Automated System Test Suite
 * Project: Integrated Bus Tracking, Digital Fare Payment, and Seat Reservation System
 * Student: Shubham Sedai (ID: 25028947)
 */

import request from 'supertest';
import app from '../../src/app.js';

describe('Smart Transit System API Test Suite', () => {
  let authToken = '';

  // 1. Bus & Stop Inventory
  describe('Bus & Route Endpoints', () => {
    it('GET /api/buses should return list of operational transit buses', async () => {
      const res = await request(app).get('/api/buses');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0]).toHaveProperty('bus_number');
    });

    it('GET /api/buses/stops should return route waypoints', async () => {
      const res = await request(app).get('/api/buses/stops');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });
  });

  // 2. Authentication System (Login & Register)
  describe('Authentication Endpoints', () => {
    it('POST /api/auth/login should authenticate valid student credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'student@transit.edu',
          password: 'password123',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user.email).toBe('student@transit.edu');
      authToken = res.body.token;
    });

    it('POST /api/auth/login should reject invalid passwords with 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'student@transit.edu',
          password: 'wrong_password_xyz',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('GET /api/auth/me should return active profile with Bearer token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.user.full_name).toBe('Shubham Sedai');
    });
  });

  // 3. Dynamic Seat Reservation & 10-Minute Hold
  describe('Seat Reservation & Hold Lifecycle', () => {
    it('GET /api/seats should list seats with availability status', async () => {
      const res = await request(app).get('/api/seats?busId=1');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('seats');
      expect(Array.isArray(res.body.seats)).toBe(true);
    });

    it('POST /api/seats/lock should lock an available seat for 10 minutes', async () => {
      const res = await request(app)
        .post('/api/seats/lock')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          busId: 1,
          seatId: 5,
          boardingStopId: 1,
          dropStopId: 4,
          travelDate: new Date().toISOString().split('T')[0],
        });

      expect([200, 201]).toContain(res.status);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('bookingReference');
      expect(res.body).toHaveProperty('lockedUntil');
    });

    it('POST /api/seats/lock should return 409 Conflict if already locked', async () => {
      const res = await request(app)
        .post('/api/seats/lock')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          busId: 1,
          seatId: 5,
          boardingStopId: 1,
          dropStopId: 4,
          travelDate: new Date().toISOString().split('T')[0],
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });
  });

  // 4. Contactless RFID Tap-to-Pay
  describe('RFID Tap-to-Pay System', () => {
    it('POST /api/rfid/tap should deduct bus fare from student smart card', async () => {
      const res = await request(app)
        .post('/api/rfid/tap')
        .send({
          rfid_uid: 'E2806894',
          bus_id: 'BUS-01',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('remainingBalance');
      expect(res.body.userName).toBe('Shubham Sedai');
    });

    it('POST /api/rfid/tap should reject unknown RFID card UID', async () => {
      const res = await request(app)
        .post('/api/rfid/tap')
        .send({
          rfid_uid: 'UNKNOWN_CARD_9999',
          bus_id: 'BUS-01',
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  // 5. College Bus Fees & Digital Pass Portal
  describe('College Bus Fees & Passes', () => {
    it('GET /api/college-fees/profile/3 should retrieve student pass details', async () => {
      const res = await request(app).get('/api/college-fees/profile/3');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.user.fullName).toBe('Shubham Sedai');
    });

    it('POST /api/college-fees/pay should process semester fee via eSewa', async () => {
      const res = await request(app)
        .post('/api/college-fees/pay')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          userId: 3,
          feeOptionId: 'SEMESTER_PASS',
          paymentGateway: 'ESEWA',
        });

      expect([200, 201]).toContain(res.status);
      expect(res.body.success).toBe(true);
      expect(res.body.gatewayProvider).toBe('ESEWA');
      expect(res.body.amountPaid).toBe(12000);
    });
  });

  // 6. Hardware GPS Telemetry
  describe('ESP32 GPS Telemetry Ingestion', () => {
    it('POST /api/telemetry should accept GPS coordinate payload', async () => {
      const res = await request(app)
        .post('/api/telemetry')
        .send({
          imei: '864201040001234',
          bus_id: 'BUS-01',
          latitude: 27.70821,
          longitude: 85.31548,
          speed: 28.5,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.busNumber).toBe('BUS-01');
    });
  });
});
