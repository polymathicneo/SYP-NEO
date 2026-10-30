/**
 * Utility Functions
 * Project: Smart Bus Transit & College Fee System
 */

/**
 * Generate unique reference ID
 */
export function generateRef(prefix = 'REF') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
}

/**
 * Calculate Haversine distance between two coordinates (in km)
 */
export function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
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

/**
 * Format currency
 */
export function formatCurrency(amount, currency = 'Rs.') {
  return `${currency} ${parseFloat(amount).toFixed(2)}`;
}

/**
 * Get current date string (YYYY-MM-DD)
 */
export function getCurrentDateString() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Add minutes to date
 */
export function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

/**
 * Check if date is in the past
 */
export function isPast(date) {
  return new Date(date) < new Date();
}

/**
 * Deep clone object
 */
export function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Sanitize string for safe output
 */
export function sanitize(str) {
  if (typeof str !== 'string') {
    return str;
  }
  return str
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '&#039;');
}

/**
 * Sleep utility
 */
export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry function with exponential backoff
 */
export async function retry(fn, retries = 3, baseDelay = 1000) {
  try {
    return await fn();
  } catch (err) {
    if (retries <= 0) {
      throw err;
    }
    await sleep(baseDelay);
    return retry(fn, retries - 1, baseDelay * 2);
  }
}
