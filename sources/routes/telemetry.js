/**
 * Telemetry Ingestion Routes (ESP32 NEO-6M / SIM800L or Web Simulator)
 * Project: Smart Bus Transit & College Fee System
 */

import express from 'express';
import { updateTelemetry } from '../db/queries/telemetry.js';
import { emitBusLocation } from '../services/notificationService.js';

const router = express.Router();

// POST /api/telemetry - Receive GPS coordinates and broadcast to clients
router.post('/', async (req, res) => {
  const { imei, bus_id, latitude, longitude, speed } = req.body;
  const lat = parseFloat(latitude);
  const lng = parseFloat(longitude);
  const spd = parseFloat(speed || 0);

  if (isNaN(lat) || isNaN(lng)) {
    return res
      .status(400)
      .json({ success: false, message: 'Valid latitude and longitude required.' });
  }

  const busIdentifier = bus_id || 'BUS-01';

  try {
    const payload = await updateTelemetry(imei, busIdentifier, lat, lng, spd);
    emitBusLocation(payload);

    return res.status(200).json({
      success: true,
      message: 'Telemetry received & broadcasted.',
      data: payload,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
