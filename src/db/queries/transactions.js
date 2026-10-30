/**
 * Transactions & Users Queries
 * Project: Smart Bus Transit & College Fee System
 */

import { query, getDbMode } from '../connection.js';
import { memoryStore } from '../memoryStore.js';

/**
 * Get recent transactions with user details
 */
export async function getTransactions(limit = 20) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query(
      `
      SELECT t.*, u.full_name, u.email
      FROM transactions t
      JOIN users u ON t.user_id = u.id
      ORDER BY t.id DESC
      LIMIT ?
    `,
      [limit]
    );
    return rows;
  }

  return memoryStore.transactions.slice(0, limit).map(t => {
    const u = memoryStore.users.find(user => user.id === t.user_id);
    return {
      ...t,
      full_name: u ? u.full_name : 'Unknown User',
      email: u ? u.email : 'n/a',
    };
  });
}

/**
 * Get all users
 */
export async function getUsers() {
  if (getDbMode() === 'MYSQL') {
    return query(
      'SELECT id, full_name, email, phone, role, rfid_uid, wallet_balance, student_id, created_at FROM users'
    );
  }
  return memoryStore.users.map(u => ({
    id: u.id,
    full_name: u.full_name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    rfid_uid: u.rfid_uid,
    wallet_balance: u.wallet_balance,
    student_id: u.student_id,
    created_at: u.created_at,
  }));
}

/**
 * Get user by ID
 */
export async function getUserById(userId) {
  if (getDbMode() === 'MYSQL') {
    const [rows] = await query(
      'SELECT id, full_name, email, phone, role, rfid_uid, wallet_balance, student_id, created_at FROM users WHERE id = ?',
      [userId]
    );
    return rows[0];
  }
  const user = memoryStore.users.find(u => u.id === parseInt(userId));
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
