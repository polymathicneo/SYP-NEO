/**
 * User Queries
 * Project: Smart Bus Transit & College Fee System
 */

import { query, getDbMode } from '../connection.js';
import { memoryStore, findUserById, findUserByRfid } from '../memoryStore.js';

const SAFE_USER_FIELDS = `
  id, full_name, email, phone, role, is_active, rfid_uid,
  wallet_balance, student_id, college_name, created_at
`;

/**
 * Convert an in-memory user record into the same shape returned by MySQL.
 * Password hashes are never included in this representation.
 */
function toSafeUser(user) {
  if (!user) {
    return null;
  }
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    is_active: user.is_active !== false,
    rfid_uid: user.rfid_uid ?? null,
    wallet_balance: Number(user.wallet_balance || 0),
    student_id: user.student_id ?? null,
    college_name: user.college_name ?? null,
    created_at: user.created_at ?? null,
  };
}

function normaliseRole(role) {
  return String(role || '')
    .trim()
    .toUpperCase();
}

/**
 * Find user by RFID UID
 */
export async function getUserByRfid(rfidUid) {
  if (getDbMode() === 'MYSQL') {
    const rows = await query('SELECT * FROM users WHERE rfid_uid = ?', [rfidUid]);
    return rows[0] || null;
  }
  return findUserByRfid(rfidUid) || null;
}

/**
 * Find user by email (safe fields, omitting password_hash)
 */
export async function getUserByEmail(email) {
  if (getDbMode() === 'MYSQL') {
    const rows = await query(`SELECT ${SAFE_USER_FIELDS} FROM users WHERE email = ?`, [email]);
    return rows[0] || null;
  }
  const user = memoryStore.users.find(
    item => item.email.toLowerCase() === String(email).toLowerCase()
  );
  return toSafeUser(user);
}

/**
 * Find user by email including password_hash for authentication
 */
export async function getUserByEmailWithPassword(email) {
  if (getDbMode() === 'MYSQL') {
    const rows = await query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0] || null;
  }
  const user = memoryStore.users.find(
    item => item.email.toLowerCase() === String(email).toLowerCase()
  );
  return user ? { ...user } : null;
}

/**
 * Find user by phone
 */
export async function getUserByPhone(phone) {
  if (getDbMode() === 'MYSQL') {
    const rows = await query(`SELECT ${SAFE_USER_FIELDS} FROM users WHERE phone = ?`, [phone]);
    return rows[0] || null;
  }
  const user = memoryStore.users.find(item => item.phone === phone);
  return toSafeUser(user);
}

/**
 * Find user by ID
 */
export async function getUserById(userId) {
  const idNum = parseInt(userId, 10);
  if (getDbMode() === 'MYSQL') {
    const rows = await query(`SELECT ${SAFE_USER_FIELDS} FROM users WHERE id = ?`, [idNum]);
    return rows[0] || null;
  }
  return toSafeUser(findUserById(idNum));
}

/**
 * List users with optional search, role and active-status filters.
 * Used by the administration dashboard.
 */
export async function listUsers({ search = '', role = '', status = '' } = {}) {
  const searchTerm = String(search || '')
    .trim()
    .toLowerCase();
  const roleFilter = normaliseRole(role);
  const statusFilter = String(status || '')
    .trim()
    .toLowerCase();

  if (getDbMode() === 'MYSQL') {
    let sql = `SELECT ${SAFE_USER_FIELDS} FROM users WHERE 1 = 1`;
    const params = [];

    if (searchTerm) {
      sql += ` AND (
        LOWER(full_name) LIKE ? OR
        LOWER(email) LIKE ? OR
        LOWER(COALESCE(student_id, '')) LIKE ? OR
        LOWER(COALESCE(rfid_uid, '')) LIKE ?
      )`;
      const like = `%${searchTerm}%`;
      params.push(like, like, like, like);
    }

    if (roleFilter) {
      sql += ' AND role = ?';
      params.push(roleFilter);
    }

    if (statusFilter === 'active') {
      sql += ' AND is_active = TRUE';
    } else if (statusFilter === 'disabled') {
      sql += ' AND is_active = FALSE';
    }

    sql += ' ORDER BY id ASC';
    return query(sql, params);
  }

  return memoryStore.users
    .filter(user => {
      if (roleFilter && normaliseRole(user.role) !== roleFilter) {
        return false;
      }
      const active = user.is_active !== false;
      if (statusFilter === 'active' && !active) {
        return false;
      }
      if (statusFilter === 'disabled' && active) {
        return false;
      }
      if (!searchTerm) {
        return true;
      }

      return [user.full_name, user.email, user.student_id, user.rfid_uid]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(searchTerm));
    })
    .sort((a, b) => a.id - b.id)
    .map(toSafeUser);
}

/**
 * Create a new user
 */
export async function createUser(userData) {
  const role = normaliseRole(userData.role) || 'PASSENGER';
  const walletBalance = Number(userData.walletBalance || 0);

  if (getDbMode() === 'MYSQL') {
    const result = await query(
      `
      INSERT INTO users
        (full_name, email, phone, password_hash, role, is_active, rfid_uid, wallet_balance, student_id, college_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        userData.fullName,
        userData.email,
        userData.phone,
        userData.passwordHash,
        role,
        true,
        userData.rfidUid || null,
        walletBalance,
        userData.studentId || null,
        userData.collegeName || null,
      ]
    );

    return {
      id: result.insertId,
      full_name: userData.fullName,
      email: userData.email,
      phone: userData.phone,
      role,
      is_active: true,
      rfid_uid: userData.rfidUid || null,
      wallet_balance: walletBalance,
      student_id: userData.studentId || null,
      college_name: userData.collegeName || null,
      created_at: new Date().toISOString(),
    };
  }

  const nextId = memoryStore.users.reduce((max, user) => Math.max(max, user.id), 0) + 1;
  const newUser = {
    id: nextId,
    full_name: userData.fullName,
    email: userData.email,
    phone: userData.phone,
    password_hash: userData.passwordHash,
    role,
    is_active: true,
    rfid_uid: userData.rfidUid || null,
    wallet_balance: walletBalance,
    student_id: userData.studentId || null,
    college_name: userData.collegeName || null,
    created_at: new Date().toISOString(),
  };
  memoryStore.users.push(newUser);

  return toSafeUser(newUser);
}

/**
 * Update editable user fields. Only supplied fields are changed.
 */
export async function updateUser(userId, updates = {}) {
  const idNum = parseInt(userId, 10);
  if (!Number.isInteger(idNum)) {
    return { success: false, message: 'Invalid user id.' };
  }

  const fieldMap = {
    fullName: 'full_name',
    email: 'email',
    phone: 'phone',
    role: 'role',
    rfidUid: 'rfid_uid',
    walletBalance: 'wallet_balance',
    studentId: 'student_id',
    collegeName: 'college_name',
    passwordHash: 'password_hash',
    isActive: 'is_active',
  };

  if (getDbMode() === 'MYSQL') {
    const assignments = [];
    const params = [];

    for (const [key, column] of Object.entries(fieldMap)) {
      if (updates[key] === undefined) {
        continue;
      }
      let value = updates[key];
      if (key === 'role') {
        value = normaliseRole(value);
      }
      if (key === 'walletBalance') {
        value = Number(value || 0);
      }
      if (key === 'isActive') {
        value = Boolean(value);
      }
      assignments.push(`${column} = ?`);
      params.push(value);
    }

    if (assignments.length === 0) {
      return { success: false, message: 'No changes were supplied.' };
    }

    params.push(idNum);
    await query(`UPDATE users SET ${assignments.join(', ')} WHERE id = ?`, params);
    return { success: true, user: await getUserById(idNum) };
  }

  const user = findUserById(idNum);
  if (!user) {
    return { success: false, message: 'User not found.' };
  }

  const memoryMap = {
    fullName: 'full_name',
    email: 'email',
    phone: 'phone',
    role: 'role',
    rfidUid: 'rfid_uid',
    walletBalance: 'wallet_balance',
    studentId: 'student_id',
    collegeName: 'college_name',
    passwordHash: 'password_hash',
    isActive: 'is_active',
  };

  for (const [key, field] of Object.entries(memoryMap)) {
    if (updates[key] === undefined) {
      continue;
    }
    if (key === 'role') {
      user[field] = normaliseRole(updates[key]);
    } else if (key === 'walletBalance') {
      user[field] = Number(updates[key] || 0);
    } else if (key === 'isActive') {
      user[field] = Boolean(updates[key]);
    } else {
      user[field] = updates[key];
    }
  }

  return { success: true, user: toSafeUser(user) };
}

/**
 * Enable or disable a user account.
 */
export async function setUserActive(userId, isActive) {
  return updateUser(userId, { isActive: Boolean(isActive) });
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
  user.wallet_balance = parseFloat(Number(newBalance).toFixed(2));
  return { success: true };
}
