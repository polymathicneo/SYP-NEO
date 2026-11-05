/**
 * Bus & Route Queries
 * Project: Smart Bus Transit & College Fee System
 */

import { query, getDbMode } from '../connection.js';
import { memoryStore } from '../memoryStore.js';

/**
 * Get all buses with route details
 */
export async function getBuses() {
  if (getDbMode() === 'MYSQL') {
    return query(`
      SELECT b.*, r.route_number, r.origin, r.destination
      FROM buses b
      LEFT JOIN routes r ON b.route_id = r.id
    `);
  }
  return memoryStore.buses.map(b => {
    const route = memoryStore.routes.find(r => r.id === b.route_id);
    return {
      ...b,
      route_number: route ? route.route_number : 'ROUTE-101',
      origin: route ? route.origin : 'Origin',
      destination: route ? route.destination : 'Destination',
    };
  });
}

/**
 * Get bus by ID
 */
export async function getBusById(busId) {
  if (getDbMode() === 'MYSQL') {
    const rows = await query(
      `
      SELECT b.*, r.route_number, r.origin, r.destination
      FROM buses b
      LEFT JOIN routes r ON b.route_id = r.id
      WHERE b.id = ?
    `,
      [busId]
    );
    return rows[0];
  }
  const bus = memoryStore.buses.find(b => b.id === parseInt(busId));
  if (!bus) {
    return null;
  }
  const route = memoryStore.routes.find(r => r.id === bus.route_id);
  return {
    ...bus,
    route_number: route ? route.route_number : 'ROUTE-101',
    origin: route ? route.origin : 'Origin',
    destination: route ? route.destination : 'Destination',
  };
}

/**
 * Get all routes
 */
export async function getRoutes() {
  if (getDbMode() === 'MYSQL') {
    return query('SELECT * FROM routes WHERE is_active = TRUE');
  }
  return memoryStore.routes;
}

/**
 * Get all bus stops ordered by sequence
 */
export async function getStops() {
  if (getDbMode() === 'MYSQL') {
    return query('SELECT * FROM bus_stops ORDER BY sequence_order ASC');
  }
  return [...memoryStore.bus_stops].sort((a, b) => a.sequence_order - b.sequence_order);
}

/**
 * Get stops for a specific route
 */
export async function getStopsByRoute(routeId) {
  if (getDbMode() === 'MYSQL') {
    return query('SELECT * FROM bus_stops WHERE route_id = ? ORDER BY sequence_order ASC', [
      routeId,
    ]);
  }
  return memoryStore.bus_stops
    .filter(s => s.route_id === parseInt(routeId))
    .sort((a, b) => a.sequence_order - b.sequence_order);
}
