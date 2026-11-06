/**
 * In-Memory Relational Data Store (Zero-Config Fallback)
 * Project: Smart Bus Transit & College Fee System
 */

import { seedData } from '../config/seedData.js';

// Clone seed data into memory store
export const memoryStore = {
  users: JSON.parse(JSON.stringify(seedData.users)),
  routes: JSON.parse(JSON.stringify(seedData.routes)),
  bus_stops: JSON.parse(JSON.stringify(seedData.bus_stops)),
  buses: JSON.parse(JSON.stringify(seedData.buses)),
  seats: JSON.parse(JSON.stringify(seedData.seats)),
  bookings: JSON.parse(JSON.stringify(seedData.bookings)),
  college_bus_passes: JSON.parse(JSON.stringify(seedData.college_bus_passes)),
  transactions: JSON.parse(JSON.stringify(seedData.transactions)),
};

/**
 * Reset memory store to initial seed state
 */
export function resetMemoryStore() {
  memoryStore.users = JSON.parse(JSON.stringify(seedData.users));
  memoryStore.routes = JSON.parse(JSON.stringify(seedData.routes));
  memoryStore.bus_stops = JSON.parse(JSON.stringify(seedData.bus_stops));
  memoryStore.buses = JSON.parse(JSON.stringify(seedData.buses));
  memoryStore.seats = JSON.parse(JSON.stringify(seedData.seats));
  memoryStore.bookings = JSON.parse(JSON.stringify(seedData.bookings));
  memoryStore.college_bus_passes = JSON.parse(JSON.stringify(seedData.college_bus_passes));
  memoryStore.transactions = JSON.parse(JSON.stringify(seedData.transactions));
}

/**
 * Find user by RFID UID
 */
export function findUserByRfid(rfidUid) {
  return memoryStore.users.find(u => u.rfid_uid === rfidUid);
}

/**
 * Find user by ID
 */
export function findUserById(userId) {
  return memoryStore.users.find(u => u.id === userId);
}

/**
 * Get all users
 */
export function getAllUsers() {
  return [...memoryStore.users];
}
