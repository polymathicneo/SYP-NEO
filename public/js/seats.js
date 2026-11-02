/**
 * Interactive Seat Reservation, 10-Minute Hold & Ticket Checkout
 * Project: Smart Bus Transit & College Fee System
 */

let currentSeats = [];
let selectedSeat = null;
let activeHold = null;

async function loadSeats() {
  try {
    const res = await fetch('/api/seats?busId=1');
    const data = await res.json();
    currentSeats = data.seats || [];
    renderSeatGrid();
  } catch (err) {
    console.error('Failed to fetch seat map:', err);
  }
}

function renderSeatGrid() {
  const container = document.getElementById('seat-grid');
  if (!container) return;
  container.innerHTML = '';

  currentSeats.forEach((seat, idx) => {
    const el = document.createElement('div');
    el.className = `seat-btn ${seat.availability.toLowerCase()}`;
    if (selectedSeat && selectedSeat.seat_id === seat.seat_id) {
      el.classList.add('selected');
    }

    let label = seat.seat_number;
    if (seat.availability === 'LOCKED') {
      label += '<span class="seat-timer">10m Hold</span>';
    } else if (seat.availability === 'BOOKED') {
      label += '<span class="seat-timer">Sold</span>';
    }
    el.innerHTML = label;

    el.onclick = () => {
      if (seat.availability === 'AVAILABLE') {
        selectedSeat = seat;
        document.getElementById('btn-checkout').disabled = true;
        renderSeatGrid();
      } else if (seat.availability === 'LOCKED' && activeHold && activeHold.seatId === seat.seat_id) {
        selectedSeat = seat;
        document.getElementById('btn-checkout').disabled = false;
        renderSeatGrid();
      }
    };

    container.appendChild(el);

    // Aisle spacer after every 2 seats
    if ((idx + 1) % 2 === 0 && (idx + 1) % 4 !== 0) {
      const aisle = document.createElement('div');
      aisle.className = 'aisle-spacer';
      aisle.innerText = 'AISLE';
      container.appendChild(aisle);
    }
  });
}

async function lockSelectedSeat() {
  if (!selectedSeat) {
    alert('Please click on a green available seat first.');
    return;
  }

  const userId = typeof getLoggedInUserId === 'function' ? getLoggedInUserId() : 3;
  const headers = typeof getAuthHeaders === 'function' ? getAuthHeaders() : { 'Content-Type': 'application/json' };

  try {
    const res = await fetch('/api/seats/lock', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userId,
        busId: 1,
        seatId: selectedSeat.seat_id,
        boardingStopId: 1,
        dropStopId: 4,
        travelDate: new Date().toISOString().split('T')[0]
      })
    });

    const data = await res.json();
    if (data.success) {
      activeHold = {
        seatId: selectedSeat.seat_id,
        seatNumber: selectedSeat.seat_number,
        bookingReference: data.bookingReference,
        fare: data.fareAmount
      };
      document.getElementById('btn-checkout').disabled = false;
      logActivity(`Seat ${selectedSeat.seat_number} locked for 10 minutes (Ref: ${data.bookingReference})`, 'lock');
      loadSeats();
    } else {
      alert(`Lock Failed: ${data.message}`);
    }
  } catch (err) {
    alert('Server communication error.');
  }
}

function openPaymentModal() {
  if (!activeHold) return;
  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  const passengerNameEl = document.getElementById('modal-passenger-name');
  if (passengerNameEl) {
    passengerNameEl.innerText = user ? user.full_name : 'Passenger';
  }
  document.getElementById('modal-seat-num').innerText = activeHold.seatNumber;
  document.getElementById('modal-fare').innerText = `Rs. ${activeHold.fare.toFixed(2)}`;
  document.getElementById('modal-ref').innerText = activeHold.bookingReference;
  document.getElementById('checkout-modal').style.display = 'flex';
}

function closePaymentModal() {
  document.getElementById('checkout-modal').style.display = 'none';
}

async function confirmTicketPayment() {
  if (!activeHold) return;

  const headers = typeof getAuthHeaders === 'function' ? getAuthHeaders() : { 'Content-Type': 'application/json' };

  try {
    const res = await fetch('/api/seats/confirm', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        bookingReference: activeHold.bookingReference,
        paymentMethod: 'STRIPE'
      })
    });

    const data = await res.json();
    if (data.success) {
      closePaymentModal();
      logActivity(`🎉 Ticket Confirmed for Seat ${activeHold.seatNumber}! Payment Tx: ${data.transactionReference}`, 'confirm');
      activeHold = null;
      selectedSeat = null;
      document.getElementById('btn-checkout').disabled = true;
      loadSeats();
    } else {
      alert(`Payment confirmation failed: ${data.message}`);
    }
  } catch (err) {
    alert('Payment verification failed.');
  }
}

