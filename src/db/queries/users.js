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
    return rows[0];
  }
  return findUserByRfid(rfidUid);
}

/**
 * Find user by email
 */
export async function getUserByEmail(email) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0];
  }
  return memoryStore.users.find(u => u.email === email);
}

/**
 * Find user by phone
 */
export async function getUserByPhone(phone) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query('SELECT * FROM users WHERE phone = ?', [phone]);
    return rows[0];
  }
  return memoryStore.users.find(u => u.phone === phone);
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
    return { id: result.insertId, ...userData };
  }

  const newUser = {
    id: memoryStore.users.length + 1,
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
  return newUser;
}

/**
 * Update user wallet balance
 */
export async function updateUserWallet(userId, newBalance) {
  if (getDbMode() === 'MYSQL') {
    await query('UPDATE users SET wallet_balance = ? WHERE id = ?', [newBalance, userId]);
    return { success: true };
  }

  const user = findUserById(userId);
  if (!user) {
    return { success: false, message: 'User not found' };
  }
  user.wallet_balance = parseFloat(newBalance.toFixed(2));
  return { success: true };
}
