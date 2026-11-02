/**
 * Leaflet.js Interactive Map, Real-Time Bus Animation & System Device GPS
 * Project: Smart Bus Transit & College Fee System
 */

const originCoords = [27.700769, 85.300140];
const map = L.map('map').setView(originCoords, 14);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

// Transit Route Waypoints
const transitRouteWaypoints = [
  { name: 'Central Transit Terminal', coords: [27.700769, 85.300140] },
  { name: 'City Square Plaza', coords: [27.708210, 85.315480] },
  { name: 'General Hospital Gate', coords: [27.717520, 85.328900] },
  { name: 'University Campus Main', coords: [27.728900, 85.342100] }
];

// Draw route polyline
const polylineCoords = transitRouteWaypoints.map(w => w.coords);
L.polyline(polylineCoords, { color: '#0284c7', weight: 5, opacity: 0.85, dashArray: '6, 6' }).addTo(map);

// Plot Bus Stops
transitRouteWaypoints.forEach((stop, index) => {
  L.circleMarker(stop.coords, {
    radius: 8,
    fillColor: '#38bdf8',
    color: '#ffffff',
    weight: 2,
    opacity: 1,
    fillOpacity: 0.9
  }).addTo(map).bindPopup(`<strong>Stop #${index + 1}:</strong> ${stop.name}`);
});

// Bus Marker
const busIcon = L.divIcon({
  className: 'bus-leaflet-icon',
  html: '<div style="background:#0284c7; width:36px; height:36px; border-radius:50%; display:flex; align-items:center; justify-content:center; border:3px solid white; box-shadow:0 0 12px rgba(0,0,0,0.6); font-size:18px;">🚌</div>',
  iconSize: [36, 36],
  iconAnchor: [18, 18]
});

let currentBusCoords = [...originCoords];
const busMarker = L.marker(originCoords, { icon: busIcon }).addTo(map)
  .bindPopup('<strong>BUS-01</strong><br>Route 101: Terminal &rarr; Campus');

// User Device Marker
const userIcon = L.divIcon({
  className: 'user-pulse-marker',
  iconSize: [20, 20],
  iconAnchor: [10, 10]
});

let userMarker = null;
let userAccuracyCircle = null;
let currentUserCoords = [27.705500, 85.312000];
let isBroadcastingDeviceAsBus = false;

// Haversine Distance Formula (km)
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Safe activity logger fallback
function safeLog(text, type = '') {
  if (typeof logActivity === 'function') {
    logActivity(text, type);
  } else {
    console.log(`[TransitLog] ${text}`);
  }
}

// Update live telemetry display and move bus marker
function updateBusPosition(rawTelemetry) {
  if (!rawTelemetry) return;
  // Handle direct payload or wrapped { data: ... }
  const telemetry = rawTelemetry.data || rawTelemetry;

  const lat = Number(telemetry.latitude);
  const lng = Number(telemetry.longitude);
  if (isNaN(lat) || isNaN(lng)) return;

  const speedVal = Number(
    telemetry.speedKmh !== undefined ? telemetry.speedKmh : (telemetry.speed || 0)
  );
  const busNum = telemetry.busNumber || telemetry.bus_id || 'BUS-01';

  currentBusCoords = [lat, lng];
  if (busMarker) {
    busMarker.setLatLng(currentBusCoords);
    if (map) map.panTo(currentBusCoords, { animate: true, duration: 1.0 });
  }

  const busIdEl = document.getElementById('disp-bus-id');
  const speedEl = document.getElementById('disp-speed');
  const latEl = document.getElementById('disp-lat');
  const lngEl = document.getElementById('disp-lng');

  if (busIdEl) busIdEl.innerText = busNum;
  if (speedEl) speedEl.innerText = `${speedVal.toFixed(1)} km/h`;
  if (latEl) latEl.innerText = lat.toFixed(6);
  if (lngEl) lngEl.innerText = lng.toFixed(6);

  updateProximityMetrics();
}
window.updateBusPosition = updateBusPosition;

// Compute distance to bus, ETA, and nearest stop
function updateProximityMetrics() {
  const distKm = calculateDistanceKm(currentUserCoords[0], currentUserCoords[1], currentBusCoords[0], currentBusCoords[1]);
  document.getElementById('dist-to-bus').innerText = `${distKm.toFixed(2)} km`;

  const etaMinutes = Math.max(1, Math.round((distKm / 25) * 60));
  document.getElementById('eta-to-bus').innerText = `~${etaMinutes} mins`;

  let minStopDist = Infinity;
  let nearestStopName = '';
  transitRouteWaypoints.forEach(stop => {
    const d = calculateDistanceKm(currentUserCoords[0], currentUserCoords[1], stop.coords[0], stop.coords[1]);
    if (d < minStopDist) {
      minStopDist = d;
      nearestStopName = stop.name;
    }
  });
  const meters = Math.round(minStopDist * 1000);
  document.getElementById('nearest-stop').innerText = `${nearestStopName} (${meters}m away)`;
}

// System Geolocation Handling
function initDeviceLocation() {
  if ('geolocation' in navigator) {
    navigator.geolocation.getCurrentPosition(
      handleLocationSuccess,
      handleLocationFallback,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    navigator.geolocation.watchPosition(
      handleLocationSuccess,
      (err) => console.warn('WatchPosition error:', err),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 3000 }
    );
  } else {
    handleLocationFallback({ message: 'Geolocation not supported by browser.' });
  }
}

function handleLocationSuccess(position) {
  const lat = position.coords.latitude;
  const lng = position.coords.longitude;
  const accuracy = Math.round(position.coords.accuracy || 15);
  currentUserCoords = [lat, lng];

  document.getElementById('device-status').innerText = 'LIVE GPS ACTIVE';
  document.getElementById('device-status').className = 'badge badge-live';
  document.getElementById('user-coords').innerText = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  document.getElementById('user-accuracy').innerText = `\u00b1${accuracy} m`;

  if (!userMarker) {
    userMarker = L.marker([lat, lng], { icon: userIcon }).addTo(map)
      .bindPopup(`<strong>📍 You (Your Device Location)</strong><br>GPS Accuracy: \u00b1${accuracy}m`);
  } else {
    userMarker.setLatLng([lat, lng]);
  }

  if (!userAccuracyCircle) {
    userAccuracyCircle = L.circle([lat, lng], { radius: accuracy, color: '#38bdf8', weight: 1, opacity: 0.4, fillOpacity: 0.1 }).addTo(map);
  } else {
    userAccuracyCircle.setLatLng([lat, lng]);
    userAccuracyCircle.setRadius(accuracy);
  }

  updateProximityMetrics();

  if (isBroadcastingDeviceAsBus) {
    fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imei: '864201040001234',
        bus_id: 'BUS-01',
        latitude: lat,
        longitude: lng,
        speed: position.coords.speed ? (position.coords.speed * 3.6).toFixed(1) : 18.5
      })
    });
  }
}

function handleLocationFallback(err) {
  console.warn('Using local demonstration coords:', err.message);
  document.getElementById('device-status').innerText = 'SIMULATED GPS';
  document.getElementById('user-coords').innerText = '27.70550, 85.31200';
  document.getElementById('user-accuracy').innerText = '\u00b115 m (Local)';

  currentUserCoords = [27.70550, 85.31200];
  if (!userMarker) {
    userMarker = L.marker(currentUserCoords, { icon: userIcon }).addTo(map)
      .bindPopup('<strong>📍 You (Demonstration Device Location)</strong>');
  }
  updateProximityMetrics();
}

function locateUserDevice() {
  if (userMarker) {
    map.setView(currentUserCoords, 15, { animate: true });
    userMarker.openPopup();
  } else {
    initDeviceLocation();
  }
}

function toggleDeviceDriverMode() {
  isBroadcastingDeviceAsBus = !isBroadcastingDeviceAsBus;
  const btn = document.getElementById('btn-broadcast-device');
  if (isBroadcastingDeviceAsBus) {
    btn.innerText = '⏹ Stop Driver Mode';
    btn.className = 'btn-danger';
    logActivity('📲 Device Driver Mode ENABLED: Broadcasting your real device GPS as BUS-01!', 'fee');
    alert('Driver Mode Enabled! Your computer/phone GPS coordinates are now streaming as the live bus location.');
  } else {
    btn.innerText = '📲 Driver Mode (Use My GPS as Bus)';
    btn.className = 'btn-purple';
    logActivity('📲 Device Driver Mode DISABLED.');
  }
}

// Digital Twin Bus Movement Simulator
let simInterval = null;
let simStep = 0;
const simCoordinates = [
  [27.700769, 85.300140],
  [27.702500, 85.304000],
  [27.705000, 85.309000],
  [27.708210, 85.315480],
  [27.712000, 85.321000],
  [27.717520, 85.328900],
  [27.723000, 85.335000],
  [27.728900, 85.342100]
];

function sendSimulationStep() {
  simStep = (simStep + 1) % simCoordinates.length;
  const [lat, lng] = simCoordinates[simStep];
  const speed = parseFloat((20 + Math.random() * 25).toFixed(1));

  // 1. Immediately update on-screen telemetry and animated map marker (Zero lag!)
  updateBusPosition({
    busNumber: 'BUS-01',
    latitude: lat,
    longitude: lng,
    speedKmh: speed,
    timestamp: new Date().toISOString()
  });

  // 2. Transmit to Node.js backend over HTTP POST (replicates SIM800L cellular payload)
  fetch('/api/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imei: '864201040001234',
      bus_id: 'BUS-01',
      latitude: lat,
      longitude: lng,
      speed: speed
    })
  })
  .then(res => res.json())
  .then(data => {
    if (data.success && data.data) {
      updateBusPosition(data.data);
    }
  })
  .catch(err => {
    console.warn('Simulation telemetry push error:', err);
  });
}

function toggleBusSimulation() {
  const btn = document.getElementById('btn-toggle-sim');
  if (simInterval) {
    clearInterval(simInterval);
    simInterval = null;
    btn.innerText = '▶ Start Bus Movement';
    btn.className = 'btn-primary';
    safeLog('Autonomous GPS simulation paused.');
  } else {
    btn.innerText = '⏸ Pause Bus Movement';
    btn.className = 'btn-warning';
    safeLog('Autonomous GPS simulation running (3s step interval)...');

    // Execute first step IMMEDIATELY so user gets instant visual feedback
    sendSimulationStep();

    // Continue repeating every 3 seconds
    simInterval = setInterval(() => {
      sendSimulationStep();
    }, 3000);
  }
}

function resetBusPosition() {
  if (simInterval) {
    clearInterval(simInterval);
    simInterval = null;
    const btn = document.getElementById('btn-toggle-sim');
    if (btn) {
      btn.innerText = '▶ Start Bus Movement';
      btn.className = 'btn-primary';
    }
  }

  simStep = 0;
  const [lat, lng] = simCoordinates[0];

  updateBusPosition({
    busNumber: 'BUS-01',
    latitude: lat,
    longitude: lng,
    speedKmh: 0,
    timestamp: new Date().toISOString()
  });

  fetch('/api/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imei: '864201040001234',
      bus_id: 'BUS-01',
      latitude: lat,
      longitude: lng,
      speed: 0
    })
  }).catch(() => {});

  safeLog('Bus reset to origin: Central Transit Terminal.');
}

