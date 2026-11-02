/**
 * College Bus Fee Payment & Student Pass Portal Logic
 * Project: Smart Bus Transit & College Fee System
 */

let currentSelectedGateway = 'ESEWA';

function openCollegeFeeModal() {
  loadStudentProfile();
  document.getElementById('college-fee-modal').style.display = 'flex';
}

function closeCollegeFeeModal() {
  document.getElementById('college-fee-modal').style.display = 'none';
}

function selectGateway(gw) {
  currentSelectedGateway = gw;
  document.querySelectorAll('.gateway-opt').forEach(el => el.classList.remove('selected'));
  const target = document.getElementById(`gw-${gw.toLowerCase()}`);
  if (target) target.classList.add('selected');
}

function updateSelectedFee() {
  const selected = document.querySelector('input[name="feeOption"]:checked').value;
  const btn = document.getElementById('btn-pay-college-fee');
  if (selected === 'SEMESTER_PASS') btn.innerText = `Pay Rs. 12,000 via ${currentSelectedGateway} & Issue Pass`;
  else if (selected === 'MONTHLY_PASS') btn.innerText = `Pay Rs. 2,500 via ${currentSelectedGateway} & Issue Pass`;
  else if (selected === 'WALLET_TOPUP_500') btn.innerText = `Recharge Rs. 500 to RFID Card`;
  else if (selected === 'WALLET_TOPUP_1000') btn.innerText = `Recharge Rs. 1,000 to RFID Card`;
}

async function loadStudentProfile() {
  try {
    const userId = typeof getLoggedInUserId === 'function' ? getLoggedInUserId() : 3;
    const headers = typeof getAuthHeaders === 'function' ? getAuthHeaders() : {};
    const res = await fetch(`/api/college-fees/profile/${userId}`, { headers });
    const data = await res.json();
    if (data.success && data.user) {
      document.getElementById('pass-student-name').innerText = data.user.fullName || data.user.full_name;
      document.getElementById('pass-student-id').innerText = data.user.studentId || data.user.student_id || 'N/A';
      document.getElementById('pass-rfid-uid').innerText = data.user.rfidUid || data.user.rfid_uid || 'Unassigned';
      
      const balEl = document.getElementById('opt-bal-shubham');
      if (balEl) {
        balEl.innerText = (data.user.walletBalance || data.user.wallet_balance || 0).toFixed(2);
      }

      const passBadge = document.getElementById('pass-badge');
      const validUntilEl = document.getElementById('pass-valid-until');
      const passTokenEl = document.getElementById('pass-token-display');

      if (data.activePass) {
        if (validUntilEl) validUntilEl.innerText = data.activePass.valid_until;
        if (passTokenEl) passTokenEl.innerText = data.activePass.pass_token;
        if (passBadge) {
          passBadge.innerText = 'ACTIVE PASS';
          passBadge.style.background = '#10b981';
        }
      } else {
        if (validUntilEl) validUntilEl.innerText = 'None (Expired/Unpaid)';
        if (passTokenEl) passTokenEl.innerText = 'NO-ACTIVE-PASS';
        if (passBadge) {
          passBadge.innerText = 'EXPIRED / NO PASS';
          passBadge.style.background = '#ef4444';
        }
      }
    }
  } catch (err) {
    console.error('Failed to load student profile', err);
  }
}

async function processCollegeFeePayment() {
  const selectedFee = document.querySelector('input[name="feeOption"]:checked').value;
  const userId = typeof getLoggedInUserId === 'function' ? getLoggedInUserId() : 3;
  const headers = typeof getAuthHeaders === 'function' ? getAuthHeaders() : { 'Content-Type': 'application/json' };

  try {
    const res = await fetch('/api/college-fees/pay', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userId,
        feeOptionId: selectedFee,
        paymentGateway: currentSelectedGateway
      })
    });

    const data = await res.json();
    if (data.success) {
      alert(`🎉 Payment Successful via ${data.gatewayProvider}!\nAmount: Rs. ${data.amountPaid}\nTransaction Ref: ${data.transactionReference}\n\nYour College Bus Pass is updated!`);
      loadStudentProfile();
      closeCollegeFeeModal();
    } else {
      alert(`Payment Failed: ${data.message}`);
    }
  } catch (err) {
    alert('Server communication error.');
  }
}

