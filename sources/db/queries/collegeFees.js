/**
 * College Bus Fees & Student Pass Queries
 * Project: Smart Bus Transit & College Fee System
 */

import { query, getDbMode, transaction } from '../connection.js';
import { memoryStore, findUserById } from '../memoryStore.js';

/**
 * Get student profile with active pass and wallet balance
 */
export async function getStudentProfile(userId) {
  const targetId = parseInt(userId);

  if (getDbMode() === 'MYSQL') {
    const [users] = await query('SELECT * FROM users WHERE id = ? AND role = "PASSENGER"', [
      targetId,
    ]);

    if (users.length === 0) {
      return null;
    }

    const user = users[0];

    const [passes] = await query(
      `
      SELECT p.*, r.route_number, r.origin, r.destination
      FROM college_bus_passes p
      LEFT JOIN routes r ON p.route_id = r.id
      WHERE p.user_id = ? AND p.status = 'ACTIVE' AND p.valid_until >= CURDATE()
      ORDER BY p.valid_until DESC LIMIT 1
    `,
      [targetId]
    );

    return {
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
        studentId: user.student_id,
        rfidUid: user.rfid_uid,
        walletBalance: user.wallet_balance,
      },
      activePass: passes[0] || null,
      feeOptions: [
        {
          id: 'SEMESTER_PASS',
          name: 'Semester Bus Pass (6 Months)',
          amount: 12000,
          durationDays: 180,
        },
        { id: 'MONTHLY_PASS', name: 'Monthly Bus Pass (30 Days)', amount: 2500, durationDays: 30 },
        { id: 'WALLET_TOPUP_500', name: 'Recharge RFID Student Card (Rs. 500)', amount: 500 },
        { id: 'WALLET_TOPUP_1000', name: 'Recharge RFID Student Card (Rs. 1000)', amount: 1000 },
      ],
    };
  }

  const user = findUserById(targetId);
  if (!user || user.role !== 'PASSENGER') {
    return null;
  }

  const activePass =
    memoryStore.college_bus_passes
      .filter(
        p =>
          p.user_id === targetId && p.status === 'ACTIVE' && new Date(p.valid_until) >= new Date()
      )
      .sort((a, b) => new Date(b.valid_until) - new Date(a.valid_until))[0] || null;

  return {
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      studentId: user.student_id,
      rfidUid: user.rfid_uid,
      walletBalance: user.wallet_balance,
    },
    activePass,
    feeOptions: [
      {
        id: 'SEMESTER_PASS',
        name: 'Semester Bus Pass (6 Months)',
        amount: 12000,
        durationDays: 180,
      },
      { id: 'MONTHLY_PASS', name: 'Monthly Bus Pass (30 Days)', amount: 2500, durationDays: 30 },
      { id: 'WALLET_TOPUP_500', name: 'Recharge RFID Student Card (Rs. 500)', amount: 500 },
      { id: 'WALLET_TOPUP_1000', name: 'Recharge RFID Student Card (Rs. 1000)', amount: 1000 },
    ],
  };
}
/**
 * Process college fee payment (pass purchase or wallet top-up)
 */
export async function payCollegeFee({ userId, feeOptionId, paymentGateway, customAmount }) {
  const targetId = parseInt(userId);
  const gateway = paymentGateway || 'STRIPE';
  const now = new Date();

  if (getDbMode() === 'MYSQL') {
    return transaction(async conn => {
      const [users] = await conn.query('SELECT * FROM users WHERE id = ?', [targetId]);
      if (users.length === 0) {
        return { success: false, status: 404, message: 'Student user not found' };
      }
      const user = users[0];

      let amount, passType, durationDays, remarks;

      if (feeOptionId === 'SEMESTER_PASS') {
        amount = 12000;
        passType = 'SEMESTER';
        durationDays = 180;
        remarks = `Semester Bus Pass (6 Months) via ${gateway}`;
      } else if (feeOptionId === 'MONTHLY_PASS') {
        amount = 2500;
        passType = 'MONTHLY';
        durationDays = 30;
        remarks = `Monthly Bus Pass (30 Days) via ${gateway}`;
      } else if (feeOptionId === 'WALLET_TOPUP_500') {
        amount = 500;
        passType = null;
        remarks = `RFID Wallet Recharge (Rs. 500) via ${gateway}`;
      } else if (feeOptionId === 'WALLET_TOPUP_1000') {
        amount = 1000;
        passType = null;
        remarks = `RFID Wallet Recharge (Rs. 1000) via ${gateway}`;
      } else if (feeOptionId === 'CUSTOM_WALLET') {
        amount = parseFloat(customAmount || 100);
        passType = null;
        remarks = `RFID Wallet Recharge (Rs. ${amount}) via ${gateway}`;
      } else {
        return { success: false, status: 400, message: 'Invalid fee option selected' };
      }

      const txRef = `TX-FEE-${Date.now()}`;
      let generatedPass = null;

      if (passType) {
        await conn.query(
          'UPDATE college_bus_passes SET status = "REPLACED" WHERE user_id = ? AND status = "ACTIVE"',
          [targetId]
        );

        const validFrom = new Date();
        const validUntil = new Date(Date.now() + durationDays * 86400000);
        const passToken = `PASS-${user.student_id || 'NP05'}-${Math.floor(1000 + Math.random() * 9000)}`;

        const [result] = await conn.query(
          'INSERT INTO college_bus_passes (' +
            '  user_id, student_id, pass_type, route_id, valid_from, valid_until,' +
            '  amount_paid, status, pass_token' +
            ') VALUES (?, ?, ?, 1, ?, ?, ?, "ACTIVE", ?)',
          [
            targetId,
            user.student_id || 'NP05CP4A250062',
            passType,
            validFrom,
            validUntil,
            amount,
            passToken,
          ]
        );

        generatedPass = {
          id: result.insertId,
          user_id: targetId,
          student_id: user.student_id || 'NP05CP4A250062',
          pass_type: passType,
          route_id: 1,
          route_name: 'ROUTE-101 (Central Terminal <-> University Campus)',
          valid_from: validFrom.toISOString().split('T')[0],
          valid_until: validUntil.toISOString().split('T')[0],
          amount_paid: amount,
          status: 'ACTIVE',
          pass_token: passToken,
          created_at: now.toISOString(),
        };
      } else {
        const newBalance = parseFloat(user.wallet_balance) + amount;
        await conn.query('UPDATE users SET wallet_balance = ? WHERE id = ?', [
          newBalance,
          targetId,
        ]);
      }

      await conn.query(
        'INSERT INTO transactions (' +
          '  transaction_reference, user_id, transaction_type,' +
          '  payment_method, gateway_provider, amount, status, remarks' +
          ') VALUES (?, ?, ?, "ONLINE_GATEWAY", ?, ?, "SUCCESS", ?)',
        [txRef, targetId, passType ? 'COLLEGE_BUS_FEE' : 'WALLET_TOPUP', gateway, amount, remarks]
      );

      const [updatedUser] = await conn.query('SELECT wallet_balance FROM users WHERE id = ?', [
        targetId,
      ]);

      return {
        success: true,
        message: passType
          ? 'College bus fee payment approved! Bus Pass issued.'
          : 'RFID Card balance successfully recharged!',
        transactionReference: txRef,
        amountPaid: amount,
        gatewayProvider: gateway,
        newWalletBalance: updatedUser[0].wallet_balance,
        pass: generatedPass,
        studentName: user.full_name,
        studentId: user.student_id || 'NP05CP4A250062',
        feeOption: passType ? `${passType} Bus Pass` : 'RFID Wallet Top-Up',
      };
    });
  }

  const user = findUserById(targetId);
  if (!user) {
    return { success: false, status: 404, message: 'Student user not found' };
  }

  let amount, passType, durationDays, remarks;

  if (feeOptionId === 'SEMESTER_PASS') {
    amount = 12000;
    passType = 'SEMESTER';
    durationDays = 180;
    remarks = `Semester Bus Pass (6 Months) via ${gateway}`;
  } else if (feeOptionId === 'MONTHLY_PASS') {
    amount = 2500;
    passType = 'MONTHLY';
    durationDays = 30;
    remarks = `Monthly Bus Pass (30 Days) via ${gateway}`;
  } else if (feeOptionId === 'WALLET_TOPUP_500') {
    amount = 500;
    passType = null;
    remarks = `RFID Wallet Recharge (Rs. 500) via ${gateway}`;
  } else if (feeOptionId === 'WALLET_TOPUP_1000') {
    amount = 1000;
    passType = null;
    remarks = `RFID Wallet Recharge (Rs. 1000) via ${gateway}`;
  } else if (feeOptionId === 'CUSTOM_WALLET') {
    amount = parseFloat(customAmount || 100);
    passType = null;
    remarks = `RFID Wallet Recharge (Rs. ${amount}) via ${gateway}`;
  } else {
    return { success: false, status: 400, message: 'Invalid fee option selected' };
  }

  const txRef = `TX-FEE-${Date.now()}`;
  let generatedPass = null;

  if (passType) {
    memoryStore.college_bus_passes.forEach(p => {
      if (p.user_id === targetId && p.status === 'ACTIVE') {
        p.status = 'REPLACED';
      }
    });

    const validFrom = new Date();
    const validUntil = new Date(Date.now() + durationDays * 86400000);
    const passToken = `PASS-${user.student_id || 'NP05'}-${Math.floor(1000 + Math.random() * 9000)}`;

    generatedPass = {
      id: memoryStore.college_bus_passes.length + 1,
      user_id: targetId,
      student_id: user.student_id || 'NP05CP4A250062',
      pass_type: passType,
      route_id: 1,
      route_name: 'ROUTE-101 (Central Terminal <-> University Campus)',
      valid_from: validFrom.toISOString().split('T')[0],
      valid_until: validUntil.toISOString().split('T')[0],
      amount_paid: amount,
      status: 'ACTIVE',
      pass_token: passToken,
      created_at: now.toISOString(),
    };
    memoryStore.college_bus_passes.unshift(generatedPass);
  } else {
    user.wallet_balance = parseFloat((user.wallet_balance + amount).toFixed(2));
  }

  memoryStore.transactions.unshift({
    id: memoryStore.transactions.length + 1,
    transaction_reference: txRef,
    user_id: targetId,
    booking_id: null,
    transaction_type: passType ? 'COLLEGE_BUS_FEE' : 'WALLET_TOPUP',
    payment_method: 'ONLINE_GATEWAY',
    gateway_provider: gateway,
    amount,
    status: 'SUCCESS',
    remarks,
    created_at: now.toISOString(),
  });

  return {
    success: true,
    message: passType
      ? 'College bus fee payment approved! Bus Pass issued.'
      : 'RFID Card balance successfully recharged!',
    transactionReference: txRef,
    amountPaid: amount,
    gatewayProvider: gateway,
    newWalletBalance: user.wallet_balance,
    pass: generatedPass,
    studentName: user.full_name,
    studentId: user.student_id || 'NP05CP4A250062',
    feeOption: passType ? `${passType} Bus Pass` : 'RFID Wallet Top-Up',
  };
}
