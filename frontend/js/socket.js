/**
 * Socket.IO Client Connection, Event Listeners & Shared UI Utilities
 * This file MUST be loaded BEFORE map.js, seats.js, rfid.js, collegeFees.js
 * Project: Smart Bus Transit & College Fee System
 *
 * UI integration only — socket events and payloads are unchanged.
 */

// Socket.IO connection
const socket = io();

function setStreamStatus(isLive) {
  const label = document.getElementById('stream-status');
  if (!label) return;
  label.innerText = isLive ? 'Live' : 'Offline';
  const pill = label.closest('.live-pill');
  if (pill) pill.classList.toggle('offline', !isLive);
}

socket.on('connect', () => {
  setStreamStatus(true);
  logActivity('Socket.IO connection established with backend.', 'confirm');
});

socket.on('disconnect', () => {
  setStreamStatus(false);
  logActivity('Connection lost. Reconnecting...', 'lock');
});

// Telemetry updates from Node.js backend (ESP32 → Server → Browser)
socket.on('bus_location_update', telemetry => {
  if (typeof updateBusPosition === 'function') {
    updateBusPosition(telemetry);
  }
});

// Trip completion notifications
socket.on('trip_completed', payload => {
  if (typeof handleTripCompleted === 'function') {
    handleTripCompleted(payload);
  } else if (typeof loadSeats === 'function') {
    loadSeats();
  }
});

socket.on('seat_status_changed', change => {
  const activityType = change.status === 'CONFIRMED' ? 'confirm' : 'lock';
  logActivity(`Seat #${change.seatId} status changed to ${change.status}`, activityType);
  loadSeats();
});

// RFID Tap Notification
socket.on('rfid_tap_notification', data => {
  logActivity(
    `RFID tap: ${data.userName} paid Rs. ${data.deducted}. Remaining balance: Rs. ${data.remainingBalance}`,
    'rfid'
  );
  playBeep();
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user || user.role === 'PASSENGER') loadStudentProfile();
});

// College Fee Payment Notification
socket.on('college_fee_paid', data => {
  logActivity(
    `College fee: ${data.studentName} paid Rs. ${data.amount} for ${data.feeOption} via ${data.gateway}.`,
    'fee'
  );
  playBeep();
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  if (!user || user.role === 'PASSENGER') loadStudentProfile();
});

/**
 * Map an activity type to the wireframe status label / colour.
 */
function getActivityStatus(type) {
  switch (type) {
    case 'rfid':
    case 'confirm':
      return { label: 'Completed', className: 'completed' };
    case 'lock':
      return { label: 'Hold', className: 'hold' };
    case 'fee':
      return { label: 'Active', className: 'active' };
    default:
      return { label: 'Active', className: 'active' };
  }
}

/**
 * Shared Activity Logger — used by all modules.
 */
function logActivity(text, type = '') {
  const feed = document.getElementById('activity-feed');
  if (!feed) {
    if (typeof pushNotification === 'function') pushNotification(text, type);
    return;
  }

  const status = getActivityStatus(type);
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const item = document.createElement('div');
  item.className = `activity-item ${type}`;

  const copy = document.createElement('div');
  copy.className = 'activity-copy';

  const title = document.createElement('strong');
  title.textContent = text;

  const meta = document.createElement('span');
  meta.textContent = `${time} · BUS-01`;

  copy.appendChild(title);
  copy.appendChild(meta);

  const statusEl = document.createElement('span');
  statusEl.className = `activity-status ${status.className}`;
  statusEl.textContent = status.label;

  item.appendChild(copy);
  item.appendChild(statusEl);

  feed.prepend(item);
  while (feed.children.length > 8) {
    feed.removeChild(feed.lastChild);
  }

  if (typeof pushNotification === 'function') {
    pushNotification(text, type);
  }
}
function showToast(message, type = 'success') {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  stack.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 220);
  }, 4200);
}
