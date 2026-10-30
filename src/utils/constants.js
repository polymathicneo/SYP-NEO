/**
 * Application Constants
 * Project: Smart Bus Transit & College Fee System
 */

export const SEAT_STATUS = {
  AVAILABLE: 'AVAILABLE',
  LOCKED: 'LOCKED',
  BOOKED: 'BOOKED',
};

export const BOOKING_STATUS = {
  LOCKED: 'LOCKED',
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
};

export const TRANSACTION_TYPES = {
  TICKET_PURCHASE: 'TICKET_PURCHASE',
  RFID_TAP: 'RFID_TAP',
  COLLEGE_BUS_FEE: 'COLLEGE_BUS_FEE',
  WALLET_TOPUP: 'WALLET_TOPUP',
  REFUND: 'REFUND',
};

export const PAYMENT_METHODS = {
  ONLINE_GATEWAY: 'ONLINE_GATEWAY',
  RFID_CARD: 'RFID_CARD',
  CASH: 'CASH',
};

export const GATEWAY_PROVIDERS = {
  STRIPE: 'STRIPE',
  KHALTI: 'KHALTI',
  ESEWA: 'ESEWA',
  RAZORPAY: 'RAZORPAY',
};

export const PASS_TYPES = {
  MONTHLY: 'MONTHLY',
  SEMESTER: 'SEMESTER',
  ANNUAL: 'ANNUAL',
};

export const PASS_STATUS = {
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  SUSPENDED: 'SUSPENDED',
  REPLACED: 'REPLACED',
};

export const USER_ROLES = {
  PASSENGER: 'PASSENGER',
  DRIVER: 'DRIVER',
  ADMIN: 'ADMIN',
};

export const SOCKET_EVENTS = {
  BUS_LOCATION_UPDATE: 'bus_location_update',
  SEAT_STATUS_CHANGED: 'seat_status_changed',
  RFID_TAP_NOTIFICATION: 'rfid_tap_notification',
  COLLEGE_FEE_PAID: 'college_fee_paid',
};

export const SEAT_LOCK_DURATION_MINUTES = 10;
export const DEFAULT_BASE_FARE = 25.0;
export const DEFAULT_BUS_SEATS = 8;

export const ROUTE_101 = {
  id: 1,
  routeNumber: 'ROUTE-101',
  origin: 'Central Transit Terminal',
  destination: 'University Campus',
  totalDistanceKm: 12.8,
  baseFare: 20.0,
};

export const BUS_STOPS = [
  { id: 1, name: 'Central Transit Terminal', sequence: 1, lat: 27.700769, lng: 85.30014, fare: 0 },
  { id: 2, name: 'City Square Plaza', sequence: 2, lat: 27.70821, lng: 85.31548, fare: 20 },
  { id: 3, name: 'General Hospital Gate', sequence: 3, lat: 27.71752, lng: 85.3289, fare: 35 },
  { id: 4, name: 'University Campus Main', sequence: 4, lat: 27.7289, lng: 85.3421, fare: 50 },
];
