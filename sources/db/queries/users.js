/**
 * User Queries
 * Project: Smart Bus Transit & College Fee System
 */

import { query, getDbMode } from '../connection.js';
import { memoryStore, findUserById, findUserByRfid } from '../memoryStore.js';

/**
 * Find user by RFID UID
 */
export async function getUserByRfid(rfidUid) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query('SELECT * FROM users WHERE rfid_uid = ?', [rfidUid]);
    return rows[0] || null;
  }
  return findUserByRfid(rfidUid) || null;
}

/**
 * Find user by email (safe fields, omitting password_hash)
 */
export async function getUserByEmail(email) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query(
      'SELECT id, full_name, email, phone, role, rfid_uid, wallet_balance, student_id, created_at FROM users WHERE email = ?',
      [email]
    );
    return rows[0] || null;
  }
  const u = memoryStore.users.find(user => user.email.toLowerCase() === email.toLowerCase());
  if (!u) {
    return null;
  }
  return {
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    rfid_uid: u.rfid_uid,
    wallet_balance: u.wallet_balance,
    student_id: u.student_id,
    created_at: u.created_at,
  };
}

/**
 * Find user by email including password_hash for authentication
 */
export async function getUserByEmailWithPassword(email) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0] || null;
  }
  const u = memoryStore.users.find(user => user.email.toLowerCase() === email.toLowerCase());
  return u ? { ...u } : null;
}

/**
 * Find user by phone
 */
export async function getUserByPhone(phone) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query(
      'SELECT id, full_name, email, phone, role, rfid_uid, wallet_balance, student_id, created_at FROM users WHERE phone = ?',
      [phone]
    );
    return rows[0] || null;
  }
  const u = memoryStore.users.find(user => user.phone === phone);
  if (!u) {
    return null;
  }
  return {
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    rfid_uid: u.rfid_uid,
    wallet_balance: u.wallet_balance,
    student_id: u.student_id,
    created_at: u.created_at,
  };
}

/**
 * Find user by ID
 */
export async function getUserById(userId) {
  const idNum = parseInt(userId, 10);
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query(
      'SELECT id, full_name, email, phone, role, rfid_uid, wallet_balance, student_id, created_at FROM users WHERE id = ?',
      [idNum]
    );
    return rows[0] || null;
  }
  const user = findUserById(idNum);
  if (!user) {
    return null;
  }
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    rfid_uid: user.rfid_uid,
    wallet_balance: user.wallet_balance,
    student_id: user.student_id,
    created_at: user.created_at,
  };
}

/**
 * Create a new user
 */
export async function createUser(userData) {
  if (getDbMode() === 'MYSQL') {
    const [result] = await query(
      `
      INSERT INTO users (full_name, email, phone, password_hash, role, rfid_uid, wallet_balance, student_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
      [
        userData.fullName,
        userData.email,
        userData.phone,
        userData.passwordHash,
        userData.role || 'PASSENGER',
        userData.rfidUid || null,
        userData.walletBalance || 0.0,
        userData.studentId || null,
      ]
    );
    return {
      id: result.insertId,
      full_name: userData.fullName,
      email: userData.email,
      phone: userData.phone,
      role: userData.role || 'PASSENGER',
      rfid_uid: userData.rfidUid || null,
      wallet_balance: userData.walletBalance || 0.0,
      student_id: userData.studentId || null,
    };
  }

  const nextId = memoryStore.users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
  const newUser = {
    id: nextId,
    full_name: userData.fullName,
    email: userData.email,
    phone: userData.phone,
    password_hash: userData.passwordHash,
    role: userData.role || 'PASSENGER',
    rfid_uid: userData.rfidUid || null,
    wallet_balance: userData.walletBalance || 0.0,
    student_id: userData.studentId || null,
    created_at: new Date().toISOString(),
  };
  memoryStore.users.push(newUser);

  return {
    id: newUser.id,
    full_name: newUser.full_name,
    email: newUser.email,
    phone: newUser.phone,
    role: newUser.role,
    rfid_uid: newUser.rfid_uid,
    wallet_balance: newUser.wallet_balance,
    student_id: newUser.student_id,
    created_at: newUser.created_at,
  };
}

/**
 * Update user wallet balance
 */
export async function updateUserWallet(userId, newBalance) {
  const idNum = parseInt(userId, 10);
  if (getDbMode() === 'MYSQL') {
    await query('UPDATE users SET wallet_balance = ? WHERE id = ?', [newBalance, idNum]);
    return { success: true };
  }

  const user = findUserById(idNum);
  if (!user) {
    return { success: false, message: 'User not found' };
  }
  user.wallet_balance = parseFloat(newBalance.toFixed(2));
  return { success: true };
}
