/**
 * Authentication Routes (Register, Login, Session Verification)
 * Project: Smart Bus Transit & College Fee System
 */

import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import {
  createUser,
  getUserByEmailWithPassword,
  getUserByPhone,
  getUserByRfid,
} from '../db/queries/users.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

/**
 * Generate JWT token for user
 */
function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    config.auth.jwtSecret,
    { expiresIn: config.auth.jwtExpiresIn }
  );
}

/**
 * Sanitize user object for client response (remove password_hash)
 */
function sanitizeUser(user) {
  const safeUser = { ...user };
  delete safeUser.password_hash;
  return safeUser;
}

/**
 * POST /api/auth/register
 * Register a new user (passenger/student)
 */
router.post('/register', async (req, res) => {
  try {
    const { fullName, email, phone, password, studentId, rfidUid, role } = req.body;

    // Validation
    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, phone number, and password are required.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    // Check email uniqueness
    const existingEmail = await getUserByEmailWithPassword(email);
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    // Check phone uniqueness
    const existingPhone = await getUserByPhone(phone);
    if (existingPhone) {
      return res.status(409).json({
        success: false,
        message: 'An account with this phone number already exists.',
      });
    }

    // Check RFID uniqueness if provided
    if (rfidUid) {
      const existingRfid = await getUserByRfid(rfidUid);
      if (existingRfid) {
        return res.status(409).json({
          success: false,
          message: 'An account is already linked to this RFID card.',
        });
      }
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user
    const newUser = await createUser({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      passwordHash,
      role: role && ['PASSENGER', 'DRIVER', 'ADMIN'].includes(role) ? role : 'PASSENGER',
      studentId: studentId ? studentId.trim() : null,
      rfidUid: rfidUid ? rfidUid.trim().toUpperCase() : null,
      walletBalance: 0.0,
    });

    // Generate JWT
    const token = generateToken(newUser);

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully!',
      token,
      user: sanitizeUser(newUser),
    });
  } catch (err) {
    console.error('[AUTH_REGISTER_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Server error during registration.',
      error: err.message,
    });
  }
});

/**
 * POST /api/auth/login
 * Authenticate existing user
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    // Find user by email
    const user = await getUserByEmailWithPassword(email.trim().toLowerCase());
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (user.is_active === false || user.is_active === 0) {
      return res.status(403).json({
        success: false,
        message: 'This account has been disabled. Please contact an administrator.',
      });
    }

    // Issue JWT
    const token = generateToken(user);

    return res.json({
      success: true,
      message: 'Logged in successfully!',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('[AUTH_LOGIN_ERROR]', err);
    return res.status(500).json({
      success: false,
      message: 'Server error during login.',
      error: err.message,
    });
  }
});

/**
 * GET /api/auth/me
 * Get currently authenticated user profile
 */
router.get('/me', requireAuth, async (req, res) => {
  try {
    return res.json({
      success: true,
      user: sanitizeUser(req.user),
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve profile.',
      error: err.message,
    });
  }
});

/**
 * POST /api/auth/logout
 * Client-side token invalidation
 */
router.post('/logout', (req, res) => {
  return res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});

export default router;
