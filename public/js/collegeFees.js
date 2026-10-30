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
    const res = await fetch('/api/college-fees/profile/3');
    const data = await res.json();
    if (data.success) {
      document.getElementById('pass-student-name').innerText = data.user.fullName;
      document.getElementById('pass-student-id').innerText = data.user.studentId;
      document.getElementById('pass-rfid-uid').innerText = data.user.rfidUid;
      document.getElementById('opt-bal-shubham').innerText = data.user.walletBalance.toFixed(2);

      if (data.activePass) {
        document.getElementById('pass-valid-until').innerText = data.activePass.valid_until;
        document.getElementById('pass-token-display').innerText = data.activePass.pass_token;
        document.getElementById('pass-badge').innerText = 'ACTIVE PASS';
        document.getElementById('pass-badge').style.background = '#10b981';
      } else {
        document.getElementById('pass-badge').innerText = 'EXPIRED';
        document.getElementById('pass-badge').style.background = '#ef4444';
      }
    }
  } catch (err) {
    console.error('Failed to load student profile', err);
  }
}

async function processCollegeFeePayment() {
  const selectedFee = document.querySelector('input[name="feeOption"]:checked').value;

  try {
    const res = await fetch('/api/college-fees/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 3,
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

