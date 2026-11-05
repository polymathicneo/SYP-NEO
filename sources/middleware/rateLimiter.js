/**
 * Rate Limiter Middleware
 * Project: Smart Bus Transit & College Fee System
 */

const requestCounts = new Map();
const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS = 100; // per window

function cleanupOldEntries() {
  const now = Date.now();
  for (const [key, data] of requestCounts.entries()) {
    if (now - data.windowStart > WINDOW_MS) {
      requestCounts.delete(key);
    }
  }
}

setInterval(cleanupOldEntries, WINDOW_MS);

export function rateLimiter(options = {}) {
  const windowMs = options.windowMs || WINDOW_MS;
  const maxRequests = options.maxRequests || MAX_REQUESTS;
  const keyGenerator = options.keyGenerator || (req => req.ip);

  return (req, res, next) => {
    const key = keyGenerator(req);
    const now = Date.now();

    if (!requestCounts.has(key)) {
      requestCounts.set(key, { count: 1, windowStart: now });
      return next();
    }

    const data = requestCounts.get(key);

    if (now - data.windowStart > windowMs) {
      data.count = 1;
      data.windowStart = now;
      return next();
    }

    data.count++;

    if (data.count > maxRequests) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests, please try again later',
        retryAfter: Math.ceil((data.windowStart + windowMs - now) / 1000),
      });
    }

    next();
  };
}

// Specific rate limiters
export const apiRateLimiter = rateLimiter({ maxRequests: 60, windowMs: 60 * 1000 });
export const authRateLimiter = rateLimiter({ maxRequests: 10, windowMs: 60 * 1000 });
export const rfidRateLimiter = rateLimiter({ maxRequests: 30, windowMs: 60 * 1000 });
