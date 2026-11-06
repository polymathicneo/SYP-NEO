/**
 * Administration API Integration Tests
 * Project: Smart Bus Transit & College Fee System
 */

import request from 'supertest';
import app from '../../src/app.js';

describe('Administration API', () => {
  let adminToken = '';
  let studentToken = '';
  let createdUserId = null;

  beforeAll(async () => {
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@transit.edu',
      password: 'password123',
    });
    adminToken = adminLogin.body.token;

    const studentLogin = await request(app).post('/api/auth/login').send({
      email: 'student@transit.edu',
      password: 'password123',
    });
    studentToken = studentLogin.body.token;
  });

  it('rejects non-administrator access', async () => {
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('returns live overview statistics', async () => {
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.stats).toHaveProperty('totalUsers');
    expect(res.body.stats.totalUsers).toBeGreaterThan(0);
    expect(Array.isArray(res.body.recentUsers)).toBe(true);
    expect(Array.isArray(res.body.routes)).toBe(true);
  });

  it('lists users with status information', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.users[0]).toHaveProperty('is_active');
  });

  it('creates, updates and disables a user account', async () => {
    const createRes = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Admin Test Passenger',
        email: 'admin.test.passenger@transit.edu',
        phone: '+9779811111111',
        password: 'password123',
        role: 'PASSENGER',
        studentId: 'TEST-2026-001',
        walletBalance: 125,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.user.is_active).toBe(true);
    createdUserId = createRes.body.user.id;

    const updateRes = await request(app)
      .patch(`/api/admin/users/${createdUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Admin Test Passenger Updated',
        phone: '+9779822222222',
        walletBalance: 250,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.user.full_name).toBe('Admin Test Passenger Updated');
    expect(updateRes.body.user.wallet_balance).toBe(250);

    const disableRes = await request(app)
      .patch(`/api/admin/users/${createdUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    expect(disableRes.status).toBe(200);
    expect(disableRes.body.user.is_active).toBe(false);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'admin.test.passenger@transit.edu',
      password: 'password123',
    });
    expect(loginRes.status).toBe(403);

    const enableRes = await request(app)
      .patch(`/api/admin/users/${createdUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true });

    expect(enableRes.status).toBe(200);
    expect(enableRes.body.user.is_active).toBe(true);
  });

  it('creates a route and its terminal stops', async () => {
    const res = await request(app)
      .post('/api/admin/routes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        routeNumber: 'ROUTE-902',
        origin: 'Test Terminal',
        destination: 'Test Campus',
        distanceKm: 9.5,
        baseFare: 25,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.route.route_number).toBe('ROUTE-902');
    expect(res.body.route.stops).toHaveLength(2);

    const listRes = await request(app)
      .get('/api/admin/routes')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.routes.some(route => route.route_number === 'ROUTE-902')).toBe(true);
  });

  it('lists seats and lets an administrator create, edit and release a reservation', async () => {
    const seatList = await request(app)
      .get('/api/admin/seats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(seatList.status).toBe(200);
    expect(seatList.body.success).toBe(true);
    expect(seatList.body.seats.length).toBeGreaterThan(0);

    const availableSeat = seatList.body.seats.find(seat => seat.availability === 'AVAILABLE');
    expect(availableSeat).toBeTruthy();

    const reserveRes = await request(app)
      .post(`/api/admin/seats/${availableSeat.id}/reserve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userId: 3,
        travelDate: seatList.body.travelDate,
        boardingStopId: 1,
        dropStopId: 4,
        status: 'LOCKED',
        fareAmount: 50,
      });

    expect(reserveRes.status).toBe(201);
    expect(reserveRes.body.booking.status).toBe('LOCKED');

    const bookingId = reserveRes.body.booking.id;
    const confirmRes = await request(app)
      .patch(`/api/admin/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CONFIRMED' });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.booking.status).toBe('CONFIRMED');

    const releaseRes = await request(app)
      .patch(`/api/admin/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CANCELLED' });

    expect(releaseRes.status).toBe(200);
    expect(releaseRes.body.booking.status).toBe('CANCELLED');

    const refreshed = await request(app)
      .get('/api/admin/seats')
      .set('Authorization', `Bearer ${adminToken}`);

    const releasedSeat = refreshed.body.seats.find(seat => seat.id === availableSeat.id);
    expect(releasedSeat.availability).toBe('AVAILABLE');
  });

  it('returns transaction reports and exports CSV', async () => {
    const reportRes = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(reportRes.status).toBe(200);
    expect(reportRes.body.success).toBe(true);
    expect(reportRes.body.summary).toHaveProperty('totalRevenue');
    expect(Array.isArray(reportRes.body.transactions)).toBe(true);

    const exportRes = await request(app)
      .get('/api/admin/reports/export')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-type']).toContain('text/csv');
    expect(exportRes.text).toContain('Reference');
  });
});
