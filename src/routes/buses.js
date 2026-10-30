/**
 * Bus Fleet and Transit Stops Routes
 * Project: Smart Bus Transit & College Fee System
 */

import express from 'express';
import { getBuses, getStops, getRoutes, getBusById, getStopsByRoute } from '../db/queries/buses.js';

const router = express.Router();

// GET /api/buses - List registered buses with route details
router.get('/', async (req, res) => {
  try {
    const buses = await getBuses();
    return res.json(buses);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/routes - List all routes
router.get('/routes', async (req, res) => {
  try {
    const routes = await getRoutes();
    return res.json(routes);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/stops - List sequence of transit stops
router.get('/stops', async (req, res) => {
  try {
    const stops = await getStops();
    return res.json(stops);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/routes/:routeId/stops - Get stops for a specific route
router.get('/routes/:routeId/stops', async (req, res) => {
  try {
    const stops = await getStopsByRoute(req.params.routeId);
    return res.json(stops);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/buses/:id - Get bus by ID (must be last to avoid catching other routes)
router.get('/:id', async (req, res) => {
  try {
    const bus = await getBusById(req.params.id);
    if (!bus) {
      return res.status(404).json({ success: false, message: 'Bus not found' });
    }
    return res.json(bus);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
