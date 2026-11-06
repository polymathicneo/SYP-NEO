/**
 * Interactive Seat Reservation, 10-Minute Hold & Ticket Checkout
 * Project: Smart Bus Transit & College Fee System
 *
 * UI integration only — all API endpoints and business logic are unchanged.
 */

let currentSeats = [];
let selectedSeat = null;
let activeHold = null;
let lastConfirmedSeat = null;
let holdTimerInterval = null;
let selectedSeatPayment = 'RFID_CARD';
let seatRouteStops = [];
let seatStopsLoadPromise = null;

const SEAT_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="6" y="3.5" width="12" height="13.5" rx="4"></rect>
  <path d="M8.5 17v3M15.5 17v3M9 8h6"></path>
</svg>`;

function seatDisplayNumber(seatNumber) {
  const value = String(seatNumber || '');
  const match = value.match(/^(\d+)([A-Za-z])$/);
  return match ? `${match[2].toUpperCase()}${match[1]}` : value;
}

function seatPositionLabel(seat) {
  if (!seat) return '';
  return String(seat.seat_type).toUpperCase() === 'WINDOW'
    ? 'Window · Left side'
    : 'Aisle · Right side';
}

function formatSeatFare(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `NPR ${Math.round(amount).toLocaleString('en-IN')}` : 'NPR 50';
}

function getSeatStopById(stopId) {
  return seatRouteStops.find(stop => Number(stop.id) === Number(stopId)) || null;
}

function getSelectedBoardingStop() {
  return getSeatStopById(document.getElementById('seat-boarding-stop')?.value);
}

function getSelectedDropStop() {
  return getSeatStopById(document.getElementById('seat-drop-stop')?.value);
}

function getSelectedSeatTrip() {
  const boarding = getSelectedBoardingStop();
  const drop = getSelectedDropStop();
  if (!boarding || !drop) return null;
  if (Number(drop.sequence_order) <= Number(boarding.sequence_order)) return null;

  return {
    boardingStopId: boarding.id,
    dropStopId: drop.id,
    boardingStopName: boarding.stop_name,
    dropStopName: drop.stop_name,
    fare: Math.abs(Number(drop.fare_from_origin || 0) - Number(boarding.fare_from_origin || 0)),
  };
}

function getSelectedSeatFare() {
  const trip = getSelectedSeatTrip();
  return trip ? trip.fare : 50;
}

function renderSeatBoardingOptions(preferredId) {
  const select = document.getElementById('seat-boarding-stop');
  if (!select) return;

  const boardingStops =
    seatRouteStops.length > 1 ? seatRouteStops.slice(0, -1) : [...seatRouteStops];

  if (!boardingStops.length) {
    select.innerHTML = '<option value="">No pickup points available</option>';
    return;
  }

  select.innerHTML = boardingStops
    .map(
      stop =>
        `<option value="${stop.id}">${stop.sequence_order}. ${escapeHtml(stop.stop_name)}</option>`
    )
    .join('');

  const preferred = boardingStops.find(stop => Number(stop.id) === Number(preferredId));
  select.value = String(preferred ? preferred.id : boardingStops[0].id);
}

function renderSeatDropOptions(boardingId, preferredId) {
  const select = document.getElementById('seat-drop-stop');
  const boarding = getSeatStopById(boardingId);
  if (!select) return;

  const dropStops = boarding
    ? seatRouteStops.filter(stop => Number(stop.sequence_order) > Number(boarding.sequence_order))
    : seatRouteStops.slice(1);

  if (!dropStops.length) {
    select.innerHTML = '<option value="">No later drop-off points</option>';
    return;
  }

  select.innerHTML = dropStops
    .map(
      stop =>
        `<option value="${stop.id}">${stop.sequence_order}. ${escapeHtml(stop.stop_name)}</option>`
    )
    .join('');

  const preferred = dropStops.find(stop => Number(stop.id) === Number(preferredId));
  select.value = String(preferred ? preferred.id : dropStops[dropStops.length - 1].id);
}

function populateSeatStopSelects() {
  const boardingSelect = document.getElementById('seat-boarding-stop');
  const dropSelect = document.getElementById('seat-drop-stop');
  if (!boardingSelect || !dropSelect) return;

  if (!seatRouteStops.length) {
    boardingSelect.innerHTML = '<option value="">Pickup points unavailable</option>';
    dropSelect.innerHTML = '<option value="">Drop-off points unavailable</option>';
    return;
  }

  const context = activeHold || {};
  const currentBoarding = Number(boardingSelect.value) || null;
  const currentDrop = Number(dropSelect.value) || null;

  const preferredBoarding =
    Number(context.boardingStopId) ||
    (seatRouteStops.some(stop => Number(stop.id) === currentBoarding) ? currentBoarding : null) ||
    Number(lastConfirmedSeat?.boardingStopId) ||
    seatRouteStops[0].id;

  const preferredDrop =
    Number(context.dropStopId) ||
    (seatRouteStops.some(stop => Number(stop.id) === currentDrop) ? currentDrop : null) ||
    Number(lastConfirmedSeat?.dropStopId) ||
    seatRouteStops[seatRouteStops.length - 1].id;

  renderSeatBoardingOptions(preferredBoarding);
  renderSeatDropOptions(Number(boardingSelect.value), preferredDrop);
  updateSeatTripFare();
}

function onSeatBoardingStopChange() {
  const boardingSelect = document.getElementById('seat-boarding-stop');
  const dropSelect = document.getElementById('seat-drop-stop');
  if (!boardingSelect || !dropSelect) return;

  const currentDrop = Number(dropSelect.value) || null;
  renderSeatDropOptions(Number(boardingSelect.value), currentDrop);
  updateSeatTripFare();
}

function onSeatDropStopChange() {
  updateSeatTripFare();
}

function updateSeatTripFare() {
  updateSeatDetail();
}

async function loadSeatRouteStops() {
  if (seatRouteStops.length) {
    populateSeatStopSelects();
    return seatRouteStops;
  }

  if (seatStopsLoadPromise) return seatStopsLoadPromise;

  seatStopsLoadPromise = (async () => {
    try {
      const response = await fetch('/api/buses/routes/1/stops');
      if (!response.ok) throw new Error('Unable to load transit stops.');
      const data = await response.json();
      seatRouteStops = Array.isArray(data)
        ? [...data].sort((a, b) => Number(a.sequence_order) - Number(b.sequence_order))
        : [];
    } catch (error) {
      console.warn('Failed to load route stops:', error);
      seatRouteStops = [];
    } finally {
      seatStopsLoadPromise = null;
    }

    populateSeatStopSelects();
    return seatRouteStops;
  })();

  return seatStopsLoadPromise;
}

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Fetch seat inventory and refresh the reservation UI.
 */
async function loadSeats() {
  try {
    const res = await fetch('/api/seats?busId=1');
    const data = await res.json();
    currentSeats = data.seats || [];

    if (activeHold) {
      const heldSeat = currentSeats.find(seat => seat.seat_id === activeHold.seatId);
      if (!heldSeat || heldSeat.availability !== 'LOCKED') {
        activeHold = null;
        stopHoldTimer();
      }
    }

    if (selectedSeat) {
      selectedSeat = currentSeats.find(seat => seat.seat_id === selectedSeat.seat_id) || null;
    }

    renderSeatGrid();
    updateSeatDetail();
    updateSeatSummary();
    updateTelemetryOccupancy();
  } catch (err) {
    console.error('Failed to fetch seat map:', err);
  }
}

/**
 * Render the seat map inside the reservation modal.
 */
function renderSeatGrid() {
  const container = document.getElementById('seat-grid');
  if (!container) return;
  container.innerHTML = '';

  currentSeats.forEach(seat => {
    const display = seatDisplayNumber(seat.seat_number);
    const isHeldByMe = Boolean(activeHold && activeHold.seatId === seat.seat_id);
    const isSelected = Boolean(selectedSeat && selectedSeat.seat_id === seat.seat_id);
    const isReserved = seat.availability !== 'AVAILABLE' && !isHeldByMe;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'seat';
    if (isSelected) button.classList.add('selected');
    if (isReserved) button.classList.add('reserved');
    button.disabled = isReserved;
    button.setAttribute('aria-label', `Seat ${display}${isReserved ? ' (reserved)' : ''}`);
    button.innerHTML = SEAT_ICON;

    const label = document.createElement('span');
    label.textContent = display;
    button.appendChild(label);

    button.addEventListener('click', () => {
      if (isReserved) return;
      selectedSeat = seat;
      renderSeatGrid();
      updateSeatDetail();
    });

    container.appendChild(button);
  });

  updateSeatCounts();
}

function updateSeatCounts() {
  const countEl = document.getElementById('seat-counts');
  if (!countEl) return;

  const total = currentSeats.length;
  const selectedIsAvailable = Boolean(
    selectedSeat &&
    currentSeats.some(
      seat => seat.seat_id === selectedSeat.seat_id && seat.availability === 'AVAILABLE'
    )
  );

  const available = currentSeats.filter(seat => seat.availability === 'AVAILABLE').length;
  const reserved = Math.max(0, total - available - (selectedSeat && !selectedIsAvailable ? 1 : 0));
  const selectedCount = selectedSeat ? 1 : 0;

  countEl.innerText = `${Math.max(0, available - (selectedIsAvailable ? 1 : 0))} available · ${selectedCount} selected · ${reserved} reserved`;
}

/**
 * Refresh the right-hand detail panel of the seat modal.
 */
function updateSeatDetail() {
  const numberEl = document.getElementById('modal-seat-number');
  const positionEl = document.getElementById('modal-seat-position');
  const fareEl = document.getElementById('modal-fare');
  const holdSeatEl = document.getElementById('hold-seat-label');
  const timerEl = document.getElementById('hold-timer');
  const confirmBtn = document.getElementById('btn-confirm-reservation');
  const holdNote = document.getElementById('hold-note');
  const confirmedNote = document.getElementById('confirmed-note');
  const confirmedSeatEl = document.getElementById('confirmed-seat-label');

  const display = selectedSeat ? seatDisplayNumber(selectedSeat.seat_number) : '—';
  const isConfirmed = Boolean(
    selectedSeat &&
    selectedSeat.availability === 'BOOKED' &&
    !(activeHold && activeHold.seatId === selectedSeat.seat_id)
  );

  if (numberEl) {
    numberEl.innerText = display;
    numberEl.classList.toggle('empty', !selectedSeat);
  }
  if (positionEl) positionEl.innerText = selectedSeat ? seatPositionLabel(selectedSeat) : '';
  if (holdSeatEl) holdSeatEl.innerText = selectedSeat ? display : 'your seat';
  if (confirmedSeatEl) confirmedSeatEl.innerText = display;

  if (holdNote) holdNote.hidden = isConfirmed;
  if (confirmedNote) confirmedNote.hidden = !isConfirmed;

  const hasStops = seatRouteStops.length > 0;
  const trip = getSelectedSeatTrip();
  const lockStops = Boolean(activeHold) || isConfirmed;

  let fare = 50;
  if (activeHold) {
    fare = activeHold.fare;
  } else if (isConfirmed && lastConfirmedSeat && lastConfirmedSeat.fare !== undefined) {
    fare = lastConfirmedSeat.fare;
  } else if (trip) {
    fare = trip.fare;
  }

  if (fareEl) fareEl.innerText = formatSeatFare(fare);

  if (timerEl) {
    timerEl.innerText = activeHold ? getRemainingHoldLabel() : '10:00';
  }

  const boardingSelect = document.getElementById('seat-boarding-stop');
  const dropSelect = document.getElementById('seat-drop-stop');
  if (boardingSelect) boardingSelect.disabled = lockStops;
  if (dropSelect) dropSelect.disabled = lockStops;

  const tripHint = document.getElementById('seat-trip-hint');
  if (tripHint) {
    if (activeHold) {
      tripHint.innerText = `Held trip: ${activeHold.boardingStopName} → ${activeHold.dropStopName}.`;
    } else if (isConfirmed && lastConfirmedSeat) {
      tripHint.innerText = `Confirmed trip: ${lastConfirmedSeat.boardingStopName} → ${lastConfirmedSeat.dropStopName}.`;
    } else if (trip) {
      tripHint.innerText = `${trip.boardingStopName} → ${trip.dropStopName} · ${formatSeatFare(trip.fare)}`;
    } else if (hasStops) {
      tripHint.innerText = 'Choose a pickup point and a later drop-off point.';
    } else {
      tripHint.innerText = 'Loading transit stops…';
    }
  }

  if (confirmBtn) {
    confirmBtn.disabled = !selectedSeat || isConfirmed || (hasStops && !trip);
    confirmBtn.innerText = isConfirmed ? 'Confirmed' : 'Confirm Reservation';
  }
}

function getRemainingHoldLabel() {  if (!activeHold || !activeHold.lockedUntil) return '10:00';
  const remaining = Math.max(
    0,
    Math.floor((new Date(activeHold.lockedUntil).getTime() - Date.now()) / 1000)
  );
  return formatCountdown(remaining);
}

/**
 * Update the Seat Reservation summary card on the dashboard.
 */
function updateSeatSummary() {
  const container = document.getElementById('seat-summary');
  if (!container) return;

  if (activeHold) {
    const display = seatDisplayNumber(activeHold.seatNumber);
    const tripLine =
      activeHold.boardingStopName && activeHold.dropStopName
        ? `${escapeHtml(activeHold.boardingStopName)} → ${escapeHtml(activeHold.dropStopName)} · `
        : '';
    container.innerHTML = `
      <p class="summary-state">Your seat is on hold</p>
      <div class="seat-box">
        <div>
          <span class="mini-label">Selected seat</span>
          <strong class="seat-number">${escapeHtml(display)}</strong>
        </div>
        <div class="hold-side">
          <span class="hold-badge">Hold</span>
          <span class="hold-timer-text" id="summary-hold-timer">${getRemainingHoldLabel()} left</span>
        </div>
      </div>
      <p class="summary-note">${tripLine}Fare ${formatSeatFare(activeHold.fare)} · Pay to confirm your seat.</p>
      <button class="btn btn-primary btn-block" type="button" onclick="openPaymentModal()">Complete reservation</button>`;
    return;
  }

  if (lastConfirmedSeat) {
    const display = seatDisplayNumber(lastConfirmedSeat.seat_number);
    const tripLine =
      lastConfirmedSeat.boardingStopName && lastConfirmedSeat.dropStopName
        ? `${escapeHtml(lastConfirmedSeat.boardingStopName)} → ${escapeHtml(lastConfirmedSeat.dropStopName)} · `
        : '';
    const fare = lastConfirmedSeat.fare !== undefined ? lastConfirmedSeat.fare : 50;
    container.innerHTML = `
      <p class="summary-state">Your seat is confirmed</p>
      <div class="seat-box">
        <div>
          <span class="mini-label">Selected seat</span>
          <strong class="seat-number">${escapeHtml(display)}</strong>
        </div>
        <span class="hold-badge confirmed">Confirmed</span>
      </div>
      <p class="summary-note">${tripLine}Fare ${formatSeatFare(fare)} · Show your ticket when boarding.</p>
      <button class="btn btn-outline btn-block" type="button" onclick="openPaymentModal()">View reservation</button>`;
    return;
  }

  container.innerHTML = `
    <p class="summary-state">No seat selected</p>
    <div class="seat-box">
      <div>
        <span class="mini-label">Selected seat</span>
        <strong class="seat-number muted">&mdash;</strong>
      </div>
      <span class="hold-badge muted">Available</span>
    </div>
    <p class="summary-note">Choose your seat for a more comfortable commute.</p>
    <button class="btn btn-primary btn-block" type="button" onclick="openPaymentModal()">Reserve a seat</button>`;
}

/**
 * Keep the live telemetry seat count in sync with the reservation data.
 */
function updateTelemetryOccupancy() {
  const el = document.getElementById('seat-occupancy');
  if (!el) return;
  const total = currentSeats.length || 8;
  const occupied = currentSeats.filter(seat => seat.availability !== 'AVAILABLE').length;
  el.innerText = `${occupied} of ${total} seats occupied`;
}

/**
 * Open the reservation modal (wireframe 04).
 */
function openPaymentModal() {
  const modal = document.getElementById('seat-modal');
  if (!modal) return;

  if (!selectedSeat) {
    if (activeHold) {
      selectedSeat = currentSeats.find(seat => seat.seat_id === activeHold.seatId) || null;
    }
    if (!selectedSeat && lastConfirmedSeat) {
      selectedSeat =
        currentSeats.find(seat => seat.seat_id === lastConfirmedSeat.seat_id) || lastConfirmedSeat;
    }
    if (!selectedSeat) {
      selectedSeat =
        currentSeats.find(seat => seat.seat_number === '3A' && seat.availability === 'AVAILABLE') ||
        currentSeats.find(seat => seat.availability === 'AVAILABLE') ||
        null;
    }
  }

  const dateEl = document.getElementById('seat-trip-date');
  if (dateEl) {
    dateEl.innerText = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  loadSeatRouteStops();
  renderSeatGrid();
  updateSeatDetail();
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

/**
 * Close the reservation modal.
 */
function closePaymentModal() {
  const modal = document.getElementById('seat-modal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';
}

/**
 * Payment method selection inside the reservation modal.
 */
function updateSeatPayment(input) {
  document.querySelectorAll('.payment-option').forEach(option => {
    option.classList.toggle('selected', option.contains(input));
  });

  const wrap = document.getElementById('wallet-bank-select-wrap');
  if (input.value === 'WALLETS_BANK') {
    if (wrap) wrap.hidden = false;
    if (!selectedSeatPayment || selectedSeatPayment === 'RFID_CARD') {
      selectedSeatPayment = 'ESEWA';
    }
    const select = document.getElementById('wallet-bank-method');
    if (select && select.value !== selectedSeatPayment) {
      select.value = selectedSeatPayment;
    }
  } else {
    selectedSeatPayment = input.value;
    if (wrap) wrap.hidden = true;
  }
}

function selectWalletBankMethod(method) {
  selectedSeatPayment = method;
}

/**
 * Create the 10-minute hold through the existing lock endpoint.
 */
async function createSeatHold(seat) {
  const userId = typeof getLoggedInUserId === 'function' ? getLoggedInUserId() : 3;
  const headers =
    typeof getAuthHeaders === 'function'
      ? getAuthHeaders()
      : { 'Content-Type': 'application/json' };

  const trip = getSelectedSeatTrip();
  if (seatRouteStops.length && !trip) {
    if (typeof showToast === 'function') {
      showToast('Choose a valid pickup point and a later drop-off point.', 'error');
    }
    return null;
  }

  const boardingStopId = trip ? trip.boardingStopId : 1;
  const dropStopId = trip ? trip.dropStopId : 4;

  const res = await fetch('/api/seats/lock', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      userId,
      busId: 1,
      seatId: seat.seat_id,
      boardingStopId,
      dropStopId,
      travelDate: new Date().toISOString().split('T')[0],
    }),
  });

  const data = await res.json();
  if (!data.success) {
    if (typeof showToast === 'function') {
      showToast(data.message || 'Seat is no longer available.', 'error');
    } else {
      alert(`Lock Failed: ${data.message}`);
    }
    return null;
  }

  activeHold = {
    seatId: seat.seat_id,
    seatNumber: seat.seat_number,
    bookingReference: data.bookingReference,
    fare: data.fareAmount,
    lockedUntil: data.lockedUntil,
    boardingStopId,
    dropStopId,
    boardingStopName: trip ? trip.boardingStopName : 'Central Transit Terminal',
    dropStopName: trip ? trip.dropStopName : 'University Campus Main',
  };

  startHoldTimer();
  return activeHold;
}

/**
 * Legacy-compatible hold action (kept for the existing app workflow).
 */
async function lockSelectedSeat() {
  if (!selectedSeat) {
    if (typeof showToast === 'function') {
      showToast('Please choose an available seat first.', 'error');
    } else {
      alert('Please click on an available seat first.');
    }
    return;
  }

  try {
    const hold = await createSeatHold(selectedSeat);
    if (hold) {
      if (typeof logActivity === 'function') {
        logActivity(
          `Seat ${seatDisplayNumber(selectedSeat.seat_number)} locked for 10 minutes (Ref: ${hold.bookingReference})`,
          'lock'
        );
      }
      renderSeatGrid();
      updateSeatDetail();
      updateSeatSummary();
    }
  } catch {
    if (typeof showToast === 'function') {
      showToast('Server communication error.', 'error');
    } else {
      alert('Server communication error.');
    }
  }
}

/**
 * Confirm the reservation: create the hold if needed, then confirm payment.
 */
async function confirmReservation() {
  if (!selectedSeat) {
    if (typeof showToast === 'function') {
      showToast('Please choose an available seat first.', 'error');
    }
    return;
  }

  const confirmBtn = document.getElementById('btn-confirm-reservation');
  const originalLabel = confirmBtn ? confirmBtn.innerText : 'Confirm Reservation';
  if (confirmBtn) {
    confirmBtn.disabled = true;
    confirmBtn.innerText = 'Processing...';
  }

  try {
    let hold = activeHold;
    if (hold && selectedSeat && hold.seatId !== selectedSeat.seat_id) {
      hold = null;
    }

    if (!hold) {
      if (seatRouteStops.length && !getSelectedSeatTrip()) {
        if (typeof showToast === 'function') {
          showToast('Choose a valid pickup point and a later drop-off point.', 'error');
        }
        return;
      }
      hold = await createSeatHold(selectedSeat);
    }
    if (!hold) return;

    const headers =
      typeof getAuthHeaders === 'function'
        ? getAuthHeaders()
        : { 'Content-Type': 'application/json' };

    const res = await fetch('/api/seats/confirm', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        bookingReference: hold.bookingReference,
        paymentMethod: selectedSeatPayment,
      }),
    });

    const data = await res.json();
    if (data.success) {
      const display = seatDisplayNumber(selectedSeat.seat_number);
      const confirmedTrip = {
        boardingStopId: hold.boardingStopId,
        dropStopId: hold.dropStopId,
        boardingStopName: hold.boardingStopName,
        dropStopName: hold.dropStopName,
        fare: hold.fare,
      };
      lastConfirmedSeat = { ...selectedSeat, ...confirmedTrip };

      if (typeof logActivity === 'function') {
        logActivity(
          `Ticket confirmed for Seat ${display} (${hold.boardingStopName} → ${hold.dropStopName})! Payment Tx: ${data.transactionReference}`,
          'confirm'
        );
      }
      if (typeof showToast === 'function') {
        showToast(`Seat ${display} confirmed. Have a comfortable ride!`, 'success');
      }

      activeHold = null;
      stopHoldTimer();
      selectedSeat = null;
      closePaymentModal();
      await loadSeats();
    } else if (typeof showToast === 'function') {
      showToast(data.message || 'Payment confirmation failed.', 'error');
    } else {
      alert(`Payment confirmation failed: ${data.message}`);
    }
  } catch {
    if (typeof showToast === 'function') {
      showToast('Payment verification failed.', 'error');
    } else {
      alert('Payment verification failed.');
    }
  } finally {
    if (confirmBtn) {
      confirmBtn.disabled = false;
      confirmBtn.innerText = originalLabel;
    }
    updateSeatDetail();
  }
}

/**
 * Legacy-compatible confirm action (kept for the existing app workflow).
 */
async function confirmTicketPayment() {
  return confirmReservation();
}

function resetSeatReservationState() {
  selectedSeat = null;
  activeHold = null;
  lastConfirmedSeat = null;
  stopHoldTimer();

  const grid = document.getElementById('seat-grid');
  if (grid) grid.innerHTML = '';

  const modal = document.getElementById('seat-modal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';

  updateSeatDetail();
  updateSeatSummary();
  loadSeats();
}

function handleTripCompleted(payload) {
  resetSeatReservationState();
  if (typeof showToast === 'function') {
    showToast('Trip completed. Seats are available for the next trip.', 'success');
  }
}

async function completeActiveTrip() {
  try {
    const headers =
      typeof getAuthHeaders === 'function'
        ? getAuthHeaders()
        : { 'Content-Type': 'application/json' };

    const response = await fetch('/api/seats/complete-trip', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        busId: 1,
        travelDate: new Date().toISOString().split('T')[0],
      }),
    });

    const data = await response.json();
    if (data.success) {
      resetSeatReservationState();
      if (typeof showToast === 'function') {
        showToast(
          data.message || 'Trip completed. Seats are available for the next trip.',
          'success'
        );
      }
    }
  } catch (error) {
    console.warn('Trip completion failed:', error);
    resetSeatReservationState();
  }
}

window.handleTripCompleted = handleTripCompleted;
window.completeActiveTrip = completeActiveTrip;

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  closeWalletBankPaymentModal();
});

function startHoldTimer() {
  stopHoldTimer();
  updateHoldTimerDisplays();
  holdTimerInterval = setInterval(updateHoldTimerDisplays, 1000);
}

function stopHoldTimer() {
  if (holdTimerInterval) {
    clearInterval(holdTimerInterval);
    holdTimerInterval = null;
  }
}

function updateHoldTimerDisplays() {
  if (!activeHold) {
    stopHoldTimer();
    return;
  }

  const remaining = Math.max(
    0,
    Math.floor((new Date(activeHold.lockedUntil).getTime() - Date.now()) / 1000)
  );

  const timerEl = document.getElementById('hold-timer');
  const summaryTimer = document.getElementById('summary-hold-timer');
  if (timerEl) timerEl.innerText = formatCountdown(remaining);
  if (summaryTimer) summaryTimer.innerText = `${formatCountdown(remaining)} left`;

  if (remaining <= 0) {
    activeHold = null;
    stopHoldTimer();
    selectedSeat = null;
    if (typeof showToast === 'function') {
      showToast('Your 10-minute seat hold expired.', 'error');
    }
    updateSeatSummary();
    loadSeats();
  }
}
