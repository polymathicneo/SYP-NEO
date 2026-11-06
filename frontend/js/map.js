/**
 * Leaflet.js Interactive Map, Real-Time Bus Animation & System Device GPS
 * Project: Smart Bus Transit & College Fee System
 *
 * UI integration only — telemetry and geolocation logic are unchanged.
 */

const originCoords = [27.700769, 85.30014];
const map = L.map('map', { zoomControl: false }).setView(originCoords, 14);
L.control.zoom({ position: 'topright' }).addTo(map);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

// Transit Route Waypoints
const transitRouteWaypoints = [
  { name: 'Central Transit Terminal', coords: [27.700769, 85.30014] },
  { name: 'City Square Plaza', coords: [27.70821, 85.31548] },
  { name: 'General Hospital Gate', coords: [27.71752, 85.3289] },
  { name: 'University Campus Main', coords: [27.7289, 85.3421] },
];

// Draw route polyline
const polylineCoords = transitRouteWaypoints.map(w => w.coords);
L.polyline(polylineCoords, {
  color: '#2563eb',
  weight: 4,
  opacity: 0.9,
  dashArray: '7, 7',
}).addTo(map);

// Plot Bus Stops
transitRouteWaypoints.forEach((stop, index) => {
  L.circleMarker(stop.coords, {
    radius: 7,
    fillColor: '#2563eb',
    color: '#ffffff',
    weight: 2.5,
    opacity: 1,
    fillOpacity: 1,
  })
    .addTo(map)
    .bindPopup(`<strong>Stop #${index + 1}:</strong> ${stop.name}`);
});

// Bus Marker
const busIcon = L.divIcon({
  className: 'bus-leaflet-icon',
  html: '<div style="background:#2563eb; width:36px; height:36px; border-radius:9px; display:flex; align-items:center; justify-content:center; border:3px solid white; box-shadow:0 4px 14px rgba(37,99,235,.4); font-size:17px;">🚌</div>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

let currentBusCoords = [...originCoords];
const busMarker = L.marker(originCoords, { icon: busIcon })
  .addTo(map)
  .bindPopup('<strong>BUS-01</strong><br>Route 101: Terminal &rarr; Campus');

// User Device Marker
const userIcon = L.divIcon({
  className: 'user-pulse-marker',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

let userMarker = null;
let userAccuracyCircle = null;
let currentUserCoords = [27.7055, 85.312];
let isBroadcastingDeviceAsBus = false;
let lastTelemetryAt = Date.now();

// Haversine Distance Formula (km)
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatCoordinatePair(lat, lng) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(3)}° ${latDir}, ${Math.abs(lng).toFixed(3)}° ${lngDir}`;
}

// Safe activity logger fallback
function safeLog(text, type = '') {
  if (typeof logActivity === 'function') {
    logActivity(text, type);
  } else {
    console.log(`[TransitLog] ${text}`);
  }
}

function updateLiveLabel() {
  const el = document.getElementById('map-live-time');
  if (!el) return;
  const seconds = Math.max(0, Math.floor((Date.now() - lastTelemetryAt) / 1000));
  const label =
    seconds < 60
      ? `${seconds <= 1 ? 'just now' : `${seconds} sec ago`}`
      : `${Math.floor(seconds / 60)} min ago`;
  el.innerText = `Live · ${label}`;
}

setInterval(updateLiveLabel, 5000);

// Update live telemetry display and move bus marker
function updateBusPosition(rawTelemetry) {
  if (!rawTelemetry) return;
  // Handle direct payload or wrapped { data: ... }
  const telemetry = rawTelemetry.data || rawTelemetry;

  const lat = Number(telemetry.latitude);
  const lng = Number(telemetry.longitude);
  if (isNaN(lat) || isNaN(lng)) return;

  const speedVal = Number(
    telemetry.speedKmh !== undefined ? telemetry.speedKmh : telemetry.speed || 0
  );
  const busNum = telemetry.busNumber || telemetry.bus_id || 'BUS-01';

  currentBusCoords = [lat, lng];
  lastTelemetryAt = Date.now();

  if (busMarker) {
    busMarker.setLatLng(currentBusCoords);
    if (map) map.panTo(currentBusCoords, { animate: true, duration: 1.0 });
  }

  const busIdEl = document.getElementById('disp-bus-id');
  const speedEl = document.getElementById('disp-speed');
  const latEl = document.getElementById('disp-lat');
  const lngEl = document.getElementById('disp-lng');
  const mapBusNumber = document.getElementById('map-bus-number');

  if (busIdEl) busIdEl.innerText = busNum;
  if (speedEl) speedEl.innerText = `${speedVal.toFixed(0)} km/h`;
  if (latEl) latEl.innerText = lat.toFixed(6);
  if (lngEl) lngEl.innerText = lng.toFixed(6);
  if (mapBusNumber) mapBusNumber.innerText = busNum;

  updateProximityMetrics();
  updateLiveLabel();
}
window.updateBusPosition = updateBusPosition;

// Compute distance to bus, ETA, and nearest stop
function updateProximityMetrics() {
  const distKm = calculateDistanceKm(
    currentUserCoords[0],
    currentUserCoords[1],
    currentBusCoords[0],
    currentBusCoords[1]
  );

  const distEl = document.getElementById('dist-to-bus');
  if (distEl) distEl.innerText = `${distKm.toFixed(2)} km`;

  const etaMinutes = Math.max(1, Math.round((distKm / 25) * 60));
  const etaEl = document.getElementById('eta-to-bus');
  if (etaEl) etaEl.innerText = `~${etaMinutes} mins`;

  const mapEta = document.getElementById('map-eta');
  if (mapEta) mapEta.innerText = String(etaMinutes);

  let minStopDist = Infinity;
  let nearestStopName = '';
  transitRouteWaypoints.forEach(stop => {
    const d = calculateDistanceKm(
      currentUserCoords[0],
      currentUserCoords[1],
      stop.coords[0],
      stop.coords[1]
    );
    if (d < minStopDist) {
      minStopDist = d;
      nearestStopName = stop.name;
    }
  });

  const meters = Math.round(minStopDist * 1000);
  const nearestEl = document.getElementById('nearest-stop');
  if (nearestEl) nearestEl.innerText = `${nearestStopName} (${meters}m away)`;
}

// System Geolocation Handling
function initDeviceLocation() {
  if ('geolocation' in navigator) {
    navigator.geolocation.getCurrentPosition(handleLocationSuccess, handleLocationFallback, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    });

    navigator.geolocation.watchPosition(
      handleLocationSuccess,
      err => console.warn('WatchPosition error:', err),
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 3000,
      }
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

  const statusEl = document.getElementById('device-status');
  if (statusEl) {
    statusEl.innerText = 'Active';
    statusEl.className = 'status-pill';
  }

  const coordsEl = document.getElementById('user-coords');
  if (coordsEl) coordsEl.innerText = formatCoordinatePair(lat, lng);

  const accuracyEl = document.getElementById('user-accuracy');
  if (accuracyEl) accuracyEl.innerText = `± ${accuracy} m`;

  if (!userMarker) {
    userMarker = L.marker([lat, lng], { icon: userIcon })
      .addTo(map)
      .bindPopup(`<strong>📍 You (Your Device Location)</strong><br>GPS Accuracy: ±${accuracy}m`);
  } else {
    userMarker.setLatLng([lat, lng]);
  }

  if (!userAccuracyCircle) {
    userAccuracyCircle = L.circle([lat, lng], {
      radius: accuracy,
      color: '#2563eb',
      weight: 1,
      opacity: 0.35,
      fillOpacity: 0.08,
    }).addTo(map);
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
        speed: position.coords.speed ? (position.coords.speed * 3.6).toFixed(1) : 18.5,
      }),
    });
  }
}

function handleLocationFallback(err) {
  console.warn('Using local demonstration coords:', err.message);

  const statusEl = document.getElementById('device-status');
  if (statusEl) {
    statusEl.innerText = 'Active';
    statusEl.className = 'status-pill';
  }

  const coordsEl = document.getElementById('user-coords');
  if (coordsEl) coordsEl.innerText = formatCoordinatePair(27.7055, 85.312);

  const accuracyEl = document.getElementById('user-accuracy');
  if (accuracyEl) accuracyEl.innerText = '± 15 m';

  currentUserCoords = [27.7055, 85.312];
  if (!userMarker) {
    userMarker = L.marker(currentUserCoords, { icon: userIcon })
      .addTo(map)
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

/**
 * Wireframe card actions.
 */
function refreshGps() {
  lastTelemetryAt = Date.now();
  if (typeof sendSimulationStep === 'function') {
    sendSimulationStep();
  }
  updateLiveLabel();
  map.setView(currentBusCoords, 15, { animate: true });
  if (busMarker) busMarker.openPopup();
  safeLog('Bus GPS position refreshed on the live map.');
}

function viewRoute() {
  map.fitBounds(L.latLngBounds(polylineCoords), { padding: [28, 28] });
  safeLog('Route R01 overview displayed.');
}

function reportIssue() {
  safeLog('Issue reported to transit control from the dashboard.');
  if (typeof showToast === 'function') {
    showToast('Issue reported to transit control.', 'success');
  }
}

function toggleDeviceDriverMode() {
  isBroadcastingDeviceAsBus = !isBroadcastingDeviceAsBus;
  const btn = document.getElementById('btn-broadcast-device');
  if (isBroadcastingDeviceAsBus) {
    if (btn) {
      btn.innerText = 'Stop Driver Mode';
      btn.className = 'btn-danger';
    }
    logActivity('Device Driver Mode enabled: broadcasting your device GPS as BUS-01.', 'fee');
    if (typeof showToast === 'function') {
      showToast('Driver Mode enabled. Your device GPS is now the bus location.', 'success');
    }
  } else {
    if (btn) {
      btn.innerText = 'Driver Mode (Use My GPS as Bus)';
      btn.className = 'btn-purple';
    }
    logActivity('Device Driver Mode disabled.');
  }
}

// Digital Twin Bus Movement Simulator
let simInterval = null;
let simStep = 0;
let tripCompletionTimer = null;
const simCoordinates = [
  [27.700769, 85.30014],
  [27.7025, 85.304],
  [27.705, 85.309],
  [27.70821, 85.31548],
  [27.712, 85.321],
  [27.71752, 85.3289],
  [27.723, 85.335],
  [27.7289, 85.3421],
];

function sendSimulationStep() {
  if (simStep >= simCoordinates.length - 1) {
    scheduleTripCompletion();
    return;
  }

  simStep += 1;
  const [lat, lng] = simCoordinates[simStep];
  const speed = parseFloat((20 + Math.random() * 25).toFixed(1));

  // 1. Immediately update on-screen telemetry and animated map marker (zero lag)
  updateBusPosition({
    busNumber: 'BUS-01',
    latitude: lat,
    longitude: lng,
    speedKmh: speed,
    timestamp: new Date().toISOString(),
  });

  // 2. Transmit to Node.js backend over HTTP POST (replicates SIM800L payload)
  fetch('/api/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imei: '864201040001234',
      bus_id: 'BUS-01',
      latitude: lat,
      longitude: lng,
      speed: speed,
    }),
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

  if (simStep === simCoordinates.length - 1) {
    scheduleTripCompletion();
  }
}

function setBusSimulationState(running) {
  const button = document.getElementById('btn-toggle-sim');
  const card = document.getElementById('telemetry-card');
  const note = document.getElementById('demo-note');

  if (button) {
    button.innerText = running ? 'Stop live demo' : 'Start live demo';
    button.className = running ? 'btn btn-danger-outline btn-sm' : 'btn btn-primary btn-sm';
    button.setAttribute('aria-pressed', String(running));
  }

  if (card) card.classList.toggle('demo-running', running);

  if (note) {
    note.innerText = running
      ? 'Live demo running — simulated BUS-01 GPS updates every 3 seconds.'
      : 'Simulates BUS-01 GPS updates every 3 seconds.';
  }
}

function scheduleTripCompletion() {
  if (tripCompletionTimer) return;
  tripCompletionTimer = setTimeout(async () => {
    tripCompletionTimer = null;
    if (simInterval) {
      clearInterval(simInterval);
      simInterval = null;
      setBusSimulationState(false);
    }
    await completeTripDemo();
  }, 2500);
}

async function completeTripDemo() {
  if (typeof completeActiveTrip === 'function') {
    await completeActiveTrip();
  }
  resetBusPosition(false);
}

function toggleBusSimulation() {
  const btn = document.getElementById('btn-toggle-sim');
  if (simInterval) {
    clearInterval(simInterval);
    simInterval = null;
    if (tripCompletionTimer) {
      clearTimeout(tripCompletionTimer);
      tripCompletionTimer = null;
    }
    setBusSimulationState(false);
    safeLog('Autonomous GPS simulation paused.');
    if (typeof showToast === 'function') {
      showToast('Live telemetry demo paused.', 'success');
    }
  } else {
    setBusSimulationState(true);
    safeLog('Autonomous GPS simulation running (3s step interval)...');
    simStep = 0;
    sendSimulationStep();
    simInterval = setInterval(() => {
      sendSimulationStep();
    }, 3000);

    if (typeof showToast === 'function') {
      showToast('Live telemetry demo started. BUS-01 is now moving.', 'success');
    }
  }
}

function stopBusSimulation() {
  if (simInterval) {
    clearInterval(simInterval);
    simInterval = null;
  }
  if (tripCompletionTimer) {
    clearTimeout(tripCompletionTimer);
    tripCompletionTimer = null;
  }
  setBusSimulationState(false);
}

function resetBusPosition(showToastMessage = true) {
  stopBusSimulation();

  simStep = 0;
  const [lat, lng] = simCoordinates[0];

  updateBusPosition({
    busNumber: 'BUS-01',
    latitude: lat,
    longitude: lng,
    speedKmh: 0,
    timestamp: new Date().toISOString(),
  });

  fetch('/api/telemetry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imei: '864201040001234',
      bus_id: 'BUS-01',
      latitude: lat,
      longitude: lng,
      speed: 0,
    }),
  }).catch(() => {});

  safeLog('Bus reset to origin: Central Transit Terminal.');
  if (showToastMessage && typeof showToast === 'function') {
    showToast('Bus reset to Central Transit Terminal.', 'success');
  }
}
