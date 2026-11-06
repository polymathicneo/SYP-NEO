/**
 * College Bus Fee Payment & Student Pass Portal Logic
 * Project: Smart Bus Transit & College Fee System
 *
 * UI integration only — all API endpoints and business logic are unchanged.
 */

let currentSelectedGateway = 'ESEWA';
let currentSelectedPass = 'MONTHLY_PASS';

// Display metadata for the three passes shown in the wireframe.
// The backend supports MONTHLY_PASS and SEMESTER_PASS; the Annual slot maps
// to the existing semester option so the UI stays functional without backend changes.
const FEE_PASS_CONFIG = {
  MONTHLY_PASS: { label: 'Monthly pass', amount: 2500, days: 30, apiOption: 'MONTHLY_PASS' },
  SEMESTER_PASS: { label: 'Semester pass', amount: 12000, days: 180, apiOption: 'SEMESTER_PASS' },
  ANNUAL_PASS: { label: 'Annual pass', amount: 12000, days: 180, apiOption: 'SEMESTER_PASS' },
};

function formatDisplayDate(value, short = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    ...(short ? {} : { year: 'numeric' }),
  });
}

function formatNPR(amount) {
  const value = Number(amount);
  return Number.isFinite(value) ? `NPR ${Math.round(value).toLocaleString('en-IN')}` : 'NPR 0';
}

function titleCase(value) {
  if (!value) return '';
  return String(value).charAt(0) + String(value).slice(1).toLowerCase();
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerText = value;
}

function openCollegeFeeModal() {
  loadStudentProfile();
  const modal = document.getElementById('college-fee-modal');
  if (modal) modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  updateFeeSummary();
}

function closeCollegeFeeModal() {
  const modal = document.getElementById('college-fee-modal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';
}

function selectGateway(gw) {
  currentSelectedGateway = gw;
  document.querySelectorAll('.gateway-opt').forEach(el => el.classList.remove('selected'));

  const target = document.getElementById(`gw-${gw.toLowerCase()}`);
  if (target) target.classList.add('selected');
}

/**
 * Select one of the pass options (Monthly / Semester / Annual).
 */
function selectPass(button) {
  const pass = button && button.dataset ? button.dataset.pass : null;
  if (!pass || !FEE_PASS_CONFIG[pass]) return;

  currentSelectedPass = pass;
  document.querySelectorAll('.pass-opt').forEach(el => {
    el.classList.toggle('active', el.dataset.pass === pass);
  });
  updateFeeSummary();
}

/**
 * Refresh the fee summary rows and total.
 */
function updateFeeSummary() {
  const config = FEE_PASS_CONFIG[currentSelectedPass] || FEE_PASS_CONFIG.MONTHLY_PASS;
  const endDate = new Date(Date.now() + config.days * 86400000);
  const startLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  const endLabel = endDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

  setText(
    'fee-summary-label',
    `${config.label} · ${startLabel} – ${endLabel} ${endDate.getFullYear()}`
  );
  setText('fee-amount', formatNPR(config.amount));
  setText('fee-total', formatNPR(config.amount));

  const payBtn = document.getElementById('btn-pay-college-fee');
  if (payBtn) payBtn.innerText = 'Confirm Payment';
}

/**
 * Legacy alias used by older markup.
 */
function updateSelectedFee() {
  updateFeeSummary();
}

/**
 * Load the signed-in student's profile, active pass and wallet balance.
 */
async function loadStudentProfile() {
  try {
    const userId = typeof getLoggedInUserId === 'function' ? getLoggedInUserId() : 3;
    const headers = typeof getAuthHeaders === 'function' ? getAuthHeaders() : {};
    const res = await fetch(`/api/college-fees/profile/${userId}`, { headers });
    const data = await res.json();

    if (!data.success || !data.user) return;

    const user = data.user;
    const balance = Number(user.walletBalance || user.wallet_balance || 0);

    setText('pass-student-name', user.fullName || user.full_name || 'Student');
    setText('pass-student-id', user.studentId || user.student_id || 'N/A');
    setText('rfid-balance', formatNPR(balance));
    setText('seat-wallet-balance', Math.round(balance).toLocaleString('en-IN'));
    setText('opt-bal-shubham', balance.toFixed(2));

    const passBadge = document.getElementById('pass-badge');
    const validUntilEl = document.getElementById('pass-valid-until');
    const currentTypeEl = document.getElementById('pass-current-type');
    const tokenEl = document.getElementById('pass-token-display');

    if (data.activePass) {
      setText('pass-current-type', titleCase(data.activePass.pass_type));
      if (validUntilEl) {
        validUntilEl.innerText = formatDisplayDate(data.activePass.valid_until);
      }
      if (passBadge) {
        passBadge.innerText = 'Active';
        passBadge.classList.remove('inactive');
      }
      if (tokenEl) tokenEl.innerText = data.activePass.pass_token;
      setText('fees-pass-type', titleCase(data.activePass.pass_type));
      setText('fees-valid-until', formatDisplayDate(data.activePass.valid_until, true));
      setText('fees-status', 'Active');
    } else {
      setText('pass-current-type', 'No active pass');
      if (validUntilEl) validUntilEl.innerText = 'Not active';
      if (passBadge) {
        passBadge.innerText = 'Inactive';
        passBadge.classList.add('inactive');
      }
      if (tokenEl) tokenEl.innerText = 'NO-ACTIVE-PASS';
      setText('fees-pass-type', 'No pass');
      setText('fees-valid-until', '—');
      setText('fees-status', 'Inactive');
    }
  } catch (err) {
    console.error('Failed to load student profile', err);
  }
}

async function processCollegeFeePayment() {
  const config = FEE_PASS_CONFIG[currentSelectedPass] || FEE_PASS_CONFIG.MONTHLY_PASS;
  const userId = typeof getLoggedInUserId === 'function' ? getLoggedInUserId() : 3;
  const headers =
    typeof getAuthHeaders === 'function'
      ? getAuthHeaders()
      : { 'Content-Type': 'application/json' };

  const payBtn = document.getElementById('btn-pay-college-fee');
  const originalLabel = payBtn ? payBtn.innerText : 'Confirm Payment';
  if (payBtn) {
    payBtn.disabled = true;
    payBtn.innerText = 'Processing payment...';
  }

  try {
    const res = await fetch('/api/college-fees/pay', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userId,
        feeOptionId: config.apiOption,
        paymentGateway: currentSelectedGateway,
      }),
    });

    const data = await res.json();

    if (data.success) {
      const message = `Payment successful via ${data.gatewayProvider}. Amount: Rs. ${data.amountPaid}. Ref: ${data.transactionReference}`;
      if (typeof showToast === 'function') {
        showToast(message, 'success');
      } else {
        alert(message);
      }
      await loadStudentProfile();
      closeCollegeFeeModal();
    } else if (typeof showToast === 'function') {
      showToast(data.message || 'Payment failed.', 'error');
    } else {
      alert(`Payment Failed: ${data.message}`);
    }
  } catch {
    if (typeof showToast === 'function') {
      showToast('Server communication error.', 'error');
    } else {
      alert('Server communication error.');
    }
  } finally {
    if (payBtn) {
      payBtn.disabled = false;
      payBtn.innerText = originalLabel;
    }
  }
}
