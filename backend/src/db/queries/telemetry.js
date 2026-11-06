/**
 * Telemetry/GPS Queries
 * Project: Smart Bus Transit & College Fee System
 */

import { query, getDbMode } from '../connection.js';
import { memoryStore } from '../memoryStore.js';

/**
 * Update bus telemetry (location, speed)
 */
export async function updateTelemetry(imei, busNumber, latitude, longitude, speed) {
  const now = new Date();

  if (getDbMode() === 'MYSQL') {
    await query(
      `
      UPDATE buses
      SET current_latitude = ?, current_longitude = ?, speed_kmh = ?, last_telemetry_at = ?
      WHERE bus_number = ?
    `,
      [latitude, longitude, speed, now, busNumber]
    );

    return {
      busNumber,
      latitude,
      longitude,
      speedKmh: speed,
      timestamp: now.toISOString(),
    };
  }

  // In-memory mode
  const bus = memoryStore.buses.find(b => b.bus_number === busNumber);
  if (bus) {
    bus.current_latitude = latitude;
    bus.current_longitude = longitude;
    bus.speed_kmh = speed;
    bus.last_telemetry_at = now.toISOString();
  }

  return {
    busNumber,
    latitude,
    longitude,
    speedKmh: speed,
    timestamp: now.toISOString(),
  };
}

/**
 * Get latest telemetry for a bus
 */
export async function getLatestTelemetry(busNumber) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query(
      `
      SELECT bus_number, current_latitude, current_longitude, speed_kmh, last_telemetry_at
      FROM buses WHERE bus_number = ?
    `,
      [busNumber]
    );
    return rows[0];
  }

  const bus = memoryStore.buses.find(b => b.bus_number === busNumber);
  if (!bus) {
    return null;
  }
  return {
    busNumber: bus.bus_number,
    latitude: bus.current_latitude,
    longitude: bus.current_longitude,
    speedKmh: bus.speed_kmh,
    timestamp: bus.last_telemetry_at,
  };
}
