/**
 * RFID Tap-to-Pay Queries
 * Project: Smart Bus Transit & College Fee System
 */

import { query, getDbMode, transaction } from '../connection.js';
import { memoryStore, findUserByRfid } from '../memoryStore.js';

/**
 * Process RFID card tap for fare deduction
 */
export async function processRfidTap(rfidUid, busNumber) {
  const now = new Date();

  if (getDbMode() === 'MYSQL') {
    return transaction(async conn => {
      // Find user by RFID
      const [users] = await conn.query(
        'SELECT * FROM users WHERE rfid_uid = ? AND role = "PASSENGER"',
        [rfidUid]
      );

      if (users.length === 0) {
        return { success: false, status: 404, message: 'RFID card not registered to a passenger' };
      }

      const user = users[0];

      // Get bus base fare
      const [buses] = await conn.query(
        'SELECT b.*, r.base_fare FROM buses b LEFT JOIN routes r ON b.route_id = r.id WHERE b.bus_number = ?',
        [busNumber]
      );

      if (buses.length === 0) {
        return { success: false, status: 404, message: 'Bus not found' };
      }

      const bus = buses[0];
      const fare = bus.base_fare || 25.0;

      // Check balance
      if (parseFloat(user.wallet_balance) < fare) {
        return {
          success: false,
          status: 402,
          message: 'Insufficient balance',
          userName: user.full_name,
          remainingBalance: user.wallet_balance,
          requiredAmount: fare,
        };
      }

      // Deduct fare
      const newBalance = parseFloat(user.wallet_balance) - fare;
      await conn.query('UPDATE users SET wallet_balance = ? WHERE id = ?', [newBalance, user.id]);

      // Record transaction
      const txRef = `TX-RFID-${Date.now()}`;
      await conn.query(
        `
        INSERT INTO transactions (
          transaction_reference, user_id, transaction_type,
          payment_method, amount, status, remarks
        ) VALUES (?, ?, 'RFID_TAP', 'RFID_CARD', ?, 'SUCCESS', ?)
      `,
        [txRef, user.id, fare, `RFID tap payment on ${busNumber}`]
      );

      return {
        success: true,
        userName: user.full_name,
        userId: user.id,
        rfidUid: user.rfid_uid,
        deducted: fare,
        remainingBalance: newBalance,
        busNumber,
        timestamp: now.toISOString(),
      };
    });
  }

  // In-memory mode
  const user = findUserByRfid(rfidUid);
  if (!user) {
    return { success: false, status: 404, message: 'RFID card not registered to a passenger' };
  }

  // Get bus base fare (default 25)
  const bus = memoryStore.buses.find(b => b.bus_number === busNumber);
  const fare = bus?.route_id
    ? memoryStore.routes.find(r => r.id === bus.route_id)?.base_fare || 25.0
    : 25.0;

  // Check balance
  if (user.wallet_balance < fare) {
    return {
      success: false,
      status: 402,
      message: 'Insufficient balance',
      userName: user.full_name,
      remainingBalance: user.wallet_balance,
      requiredAmount: fare,
    };
  }

  // Deduct fare
  user.wallet_balance = parseFloat((user.wallet_balance - fare).toFixed(2));

  // Record transaction
  const txRef = `TX-RFID-${Date.now()}`;
  memoryStore.transactions.unshift({
    id: memoryStore.transactions.length + 1,
    transaction_reference: txRef,
    user_id: user.id,
    transaction_type: 'RFID_TAP',
    payment_method: 'RFID_CARD',
    amount: fare,
    status: 'SUCCESS',
    remarks: `RFID tap payment on ${busNumber}`,
    created_at: now.toISOString(),
  });

  return {
    success: true,
    userName: user.full_name,
    userId: user.id,
    rfidUid: user.rfid_uid,
    deducted: fare,
    remainingBalance: user.wallet_balance,
    busNumber,
    timestamp: now.toISOString(),
  };
}
