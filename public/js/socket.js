/**
 * Socket.IO Client Connection, Event Listeners & Shared Utilities
 * This file MUST be loaded BEFORE map.js, seats.js, rfid.js, collegeFees.js
 * Project: Smart Bus Transit & College Fee System
 */

// Socket.IO connection
const socket = io();

socket.on('connect', () => {
  document.getElementById('stream-status').innerText = 'CONNECTED';
  document.getElementById('stream-status').className = 'badge badge-live';
  logActivity('Socket.IO connection established with backend.');
});

socket.on('disconnect', () => {
  document.getElementById('stream-status').innerText = 'OFFLINE';
  document.getElementById('stream-status').className = 'badge badge-hold';
  logActivity('Connection lost. Reconnecting...');
});

// Telemetry updates from Node.js backend (ESP32 → Server → Browser)
socket.on('bus_location_update', (telemetry) => {
  if (typeof updateBusPosition === 'function') {
    updateBusPosition(telemetry);
  }
});

// Seat status change notifications
socket.on('seat_status_changed', (change) => {
  logActivity(`Seat #${change.seatId} status changed to ${change.status}`, 'lock');
  loadSeats();
});

// RFID Tap Notification
socket.on('rfid_tap_notification', (data) => {
  logActivity(`💳 [RFID TAP] ${data.userName} paid Rs. ${data.deducted}. Remaining Bal: Rs. ${data.remainingBalance}`, 'rfid');
  playBeep();
  loadStudentProfile();
});

// College Fee Payment Notification
socket.on('college_fee_paid', (data) => {
  logActivity(`🎓 [COLLEGE FEE] ${data.studentName} paid Rs. ${data.amount} for ${data.feeOption} via ${data.gateway}!`, 'fee');
  playBeep();
  loadStudentProfile();
});

/**
 * Shared Activity Logger — used by all modules
 */
function logActivity(text, type = '') {
  const feed = document.getElementById('activity-feed');
  const item = document.createElement('div');
  item.className = `activity-item ${type}`;
  const time = new Date().toLocaleTimeString();
  item.innerHTML = `<strong>[${time}]</strong> ${text}`;
  feed.prepend(item);
  if (feed.children.length > 30) feed.removeChild(feed.lastChild);
}

