/**
 * Authentication Middleware (JWT Validation)
 * Project: Smart Bus Transit & College Fee System
 */

import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { getUserById } from '../db/queries/users.js';

/**
 * Require valid JWT authentication
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query && req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token required. Please log in.',
      });
    }

    const decoded = jwt.verify(token, config.auth.jwtSecret);
    const user = await getUserById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account no longer exists.',
      });
    }

    if (user.is_active === false || user.is_active === 0) {
      return res.status(403).json({
        success: false,
        message: 'This account has been disabled. Please contact an administrator.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired session token. Please log in again.',
      error: err.message,
    });
  }
}

/**
 * Optional authentication - attaches user if token is valid, continues either way
 */
export async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query && req.query.token) {
      token = req.query.token;
    }

    if (token) {
      const decoded = jwt.verify(token, config.auth.jwtSecret);
      const user = await getUserById(decoded.id);
      if (user && user.is_active !== false && user.is_active !== 0) {
        req.user = user;
      }
    }
  } catch {
    // Ignore invalid tokens for optional routes
  }
  return next();
}

/**
 * Require an authenticated administrator.
 * Must be mounted after requireAuth.
 */
export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }

  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Administrator access is required for this action.',
    });
  }

  return next();
}
