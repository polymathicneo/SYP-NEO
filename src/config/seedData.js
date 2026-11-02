/**
 * Seed data representing the initial database state
 * Project: Smart Bus Transit & College Fee System
 * Student: Shubham Sedai (ID: 25028947)
 */

export const seedData = {
  users: [
    {
      id: 1,
      full_name: 'System Administrator',
      email: 'admin@transit.edu',
      phone: '+9779800000001',
      password_hash: '$2b$10$aNHjyBkehbFxPpBdMUKtDOKG3sGZWswhPlH0PnumuKSTzcvCy8R0K',
      role: 'ADMIN',
      rfid_uid: null,
      wallet_balance: 0.0,
      student_id: null,
    },
    {
      id: 2,
      full_name: 'Driver Ram Sharma',
      email: 'driver.ram@transit.edu',
      phone: '+9779800000002',
      password_hash: '$2b$10$aNHjyBkehbFxPpBdMUKtDOKG3sGZWswhPlH0PnumuKSTzcvCy8R0K',
      role: 'DRIVER',
      rfid_uid: null,
      wallet_balance: 0.0,
      student_id: null,
    },
    {
      id: 3,
      full_name: 'Shubham Sedai',
      email: 'student@transit.edu',
      phone: '+9779800000003',
      password_hash: '$2b$10$aNHjyBkehbFxPpBdMUKtDOKG3sGZWswhPlH0PnumuKSTzcvCy8R0K',
      role: 'PASSENGER',
      rfid_uid: 'E2806894',
      wallet_balance: 425.0,
      student_id: 'NP05CP4A250062',
      college_name: 'Itahari International College / London Met',
    },
    {
      id: 4,
      full_name: 'Commuter Sunita',
      email: 'sunita@transit.edu',
      phone: '+9779800000004',
      password_hash: '$2b$10$aNHjyBkehbFxPpBdMUKtDOKG3sGZWswhPlH0PnumuKSTzcvCy8R0K',
      role: 'PASSENGER',
      rfid_uid: 'A1B2C3D4',
      wallet_balance: 50.0,
      student_id: null,
    },
  ],

  routes: [
    {
      id: 1,
      route_number: 'ROUTE-101',
      origin: 'Central Transit Terminal',
      destination: 'University Campus',
      total_distance_km: 12.8,
      base_fare: 20.0,
    },
  ],

  bus_stops: [
    {
      id: 1,
      route_id: 1,
      stop_name: 'Central Transit Terminal',
      sequence_order: 1,
      latitude: 27.700769,
      longitude: 85.30014,
      fare_from_origin: 0.0,
    },
    {
      id: 2,
      route_id: 1,
      stop_name: 'City Square Plaza',
      sequence_order: 2,
      latitude: 27.70821,
      longitude: 85.31548,
      fare_from_origin: 20.0,
    },
    {
      id: 3,
      route_id: 1,
      stop_name: 'General Hospital Gate',
      sequence_order: 3,
      latitude: 27.71752,
      longitude: 85.3289,
      fare_from_origin: 35.0,
    },
    {
      id: 4,
      route_id: 1,
      stop_name: 'University Campus Main',
      sequence_order: 4,
      latitude: 27.7289,
      longitude: 85.3421,
      fare_from_origin: 50.0,
    },
  ],

  buses: [
    {
      id: 1,
      bus_number: 'BUS-01',
      license_plate: 'BA-2-KHA-1024',
      route_id: 1,
      device_imei: '864201040001234',
      total_seats: 8,
      current_latitude: 27.700769,
      current_longitude: 85.30014,
      speed_kmh: 0.0,
      last_telemetry_at: new Date().toISOString(),
    },
  ],

  seats: [
    { id: 1, bus_id: 1, seat_number: '1A', seat_type: 'WINDOW' },
    { id: 2, bus_id: 1, seat_number: '1B', seat_type: 'AISLE' },
    { id: 3, bus_id: 1, seat_number: '2A', seat_type: 'WINDOW' },
    { id: 4, bus_id: 1, seat_number: '2B', seat_type: 'AISLE' },
    { id: 5, bus_id: 1, seat_number: '3A', seat_type: 'WINDOW' },
    { id: 6, bus_id: 1, seat_number: '3B', seat_type: 'AISLE' },
    { id: 7, bus_id: 1, seat_number: '4A', seat_type: 'WINDOW' },
    { id: 8, bus_id: 1, seat_number: '4B', seat_type: 'AISLE' },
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
      amount_paid: 12000.0,
      status: 'ACTIVE',
      pass_token: 'PASS-NP05CP4A-SEM26',
      created_at: new Date().toISOString(),
    },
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
      fare_amount: 50.0,
      status: 'CONFIRMED',
      locked_until: new Date(Date.now() + 86400000).toISOString(),
      created_at: new Date().toISOString(),
    },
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
      amount: 50.0,
      status: 'SUCCESS',
      remarks: 'Pre-seeded demonstration ticket purchase',
      created_at: new Date().toISOString(),
    },
  ],
};
