/**
 * Administration Dashboard
 * Project: Smart Bus Transit & College Fee System
 *
 * Wires the admin overview, user management, route management and report
 * screens to the protected /api/admin endpoints.
 */

let adminInitialized = false;
let adminSocketBound = false;
let adminCurrentSection = 'overview';
let adminUserCache = [];
let adminRoutesCache = [];
let adminSeatsCache = [];
let adminSeatMeta = null;
let adminUserFilterTimer = null;
let adminTransactionFilterTimer = null;
let adminSeatFilterTimer = null;
let adminEditingUserId = null;

const ADMIN_SECTION_META = {
  overview: {
    title: 'Transit administration',
    subtitle: 'Manage access, campus routes and payment activity.',
  },
  users: {
    title: 'User management',
    subtitle: 'Create, edit and control access for transit accounts.',
  },
  routes: {
    title: 'Route management',
    subtitle: 'Configure campus routes, stops and fleet assignments.',
  },
  seats: {
    title: 'Seat management',
    subtitle: 'Review and edit locked holds and confirmed seat reservations.',
  },
  reports: {
    title: 'Transaction reports',
    subtitle: 'Audit fares, college fees and payment activity.',
  },
};

function isAdminSession() {
  const user = getCurrentUser();
  return Boolean(user && user.role === 'ADMIN');
}

function adminEl(id) {
  return document.getElementById(id);
}

function setAdminText(id, value) {
  const element = adminEl(id);
  if (element) element.textContent = value;
}

function formatCurrency(value) {
  const amount = Number(value || 0);
  return `NPR ${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function roleLabel(role) {
  if (role === 'ADMIN') return 'Admin';
  if (role === 'DRIVER') return 'Driver';
  return 'Passenger';
}

function transactionTypeLabel(type) {
  switch (String(type || '').toUpperCase()) {
    case 'TICKET_PURCHASE':
      return 'Ticket purchase';
    case 'RFID_TAP_FARE':
      return 'RFID fare';
    case 'WALLET_TOPUP':
      return 'Wallet top-up';
    case 'COLLEGE_BUS_FEE':
      return 'College bus fee';
    case 'REFUND':
      return 'Refund';
    default:
      return type || 'Transaction';
  }
}

function paymentMethodLabel(method) {
  switch (String(method || '').toUpperCase()) {
    case 'RFID_CARD':
      return 'RFID card';
    case 'ESEWA':
      return 'eSewa';
    case 'KHALTI':
      return 'Khalti';
    case 'ONLINE_GATEWAY':
      return 'Online gateway';
    case 'WALLET':
      return 'Wallet';
    case 'CASH':
      return 'Cash';
    default:
      return method || '—';
  }
}

function transactionStatusClass(status) {
  switch (String(status || '').toUpperCase()) {
    case 'SUCCESS':
      return 'active';
    case 'PENDING':
      return 'hold';
    case 'FAILED':
      return 'disabled';
    default:
      return 'hold';
  }
}

function transactionStatusLabel(status) {
  switch (String(status || '').toUpperCase()) {
    case 'SUCCESS':
      return 'Completed';
    case 'PENDING':
      return 'Pending';
    case 'FAILED':
      return 'Failed';
    default:
      return status || 'Unknown';
  }
}

/**
 * Authenticated fetch helper for admin endpoints.
 */
async function adminFetch(url, options = {}) {
  const headers = {
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };
  const response = await fetch(url, { ...options, headers });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok || (data && data.success === false)) {
    const message =
      (data && data.message) ||
      (data && data.error) ||
      `Request failed with status ${response.status}.`;
    throw new Error(message);
  }

  return data;
}

function loadAdminSection(section) {
  switch (section) {
    case 'users':
      return loadAdminUsers();
    case 'routes':
      return loadAdminRoutes();
    case 'seats':
      return loadAdminSeats();
    case 'reports':
      return loadAdminReports();
    case 'overview':
    default:
      return loadAdminOverview();
  }
}

/**
 * Called by auth.js whenever an administrator session becomes active.
 */
function initAdminDashboard() {
  if (!isAdminSession()) return;

  if (!adminInitialized) {
    adminInitialized = true;
    bindAdminSocketUpdates();
    showAdminSection('overview');
    return;
  }

  // A profile update or session refresh can call this again.
  loadAdminSection(adminCurrentSection);
}

function showAdminSection(section) {
  const nextSection = ADMIN_SECTION_META[section] ? section : 'overview';
  adminCurrentSection = nextSection;

  document.querySelectorAll('[data-admin-section]').forEach(link => {
    link.classList.toggle('active', link.dataset.adminSection === nextSection);
  });

  document.querySelectorAll('.admin-section').forEach(panel => {
    panel.hidden = panel.id !== `admin-section-${nextSection}`;
  });

  const meta = ADMIN_SECTION_META[nextSection];
  setAdminText('admin-page-title', meta.title);
  setAdminText('admin-page-subtitle', meta.subtitle);

  loadAdminSection(nextSection);
}

function openAdminUserFilters() {
  showAdminSection('users');
  window.setTimeout(() => {
    const search = adminEl('admin-user-search');
    if (search) search.focus();
  }, 80);
}

/* --------------------------------------------------------------------------
   Overview
   -------------------------------------------------------------------------- */

async function loadAdminOverview() {
  try {
    const data = await adminFetch('/api/admin/overview');
    const stats = data.stats || {};

    setAdminText('admin-total-users', String(stats.totalUsers || 0));
    setAdminText(
      'admin-user-breakdown',
      `${stats.passengers || 0} passengers · ${stats.drivers || 0} drivers · ${stats.admins || 0} admins`
    );
    setAdminText('admin-active-routes', String(stats.activeRoutes || 0).padStart(2, '0'));
    setAdminText(
      'admin-route-breakdown',
      `${stats.totalBuses || 0} buses · ${stats.activePasses || 0} active passes`
    );
    setAdminText('admin-payments-today', formatCurrency(stats.paymentsToday));
    setAdminText(
      'admin-payment-count',
      `${stats.transactionsToday || 0} completed transaction${stats.transactionsToday === 1 ? '' : 's'}`
    );

    adminUserCache = Array.isArray(data.recentUsers) ? data.recentUsers : [];
    renderAdminUserRows(adminUserCache, 'admin-recent-users', false, 'admin-recent-users-empty');
    renderAdminRouteSummary(Array.isArray(data.routes) ? data.routes : []);
    renderAdminRecentTransactions(
      Array.isArray(data.recentTransactions) ? data.recentTransactions : []
    );
  } catch (err) {
    notifyUser(err.message, 'error');
  }
}

function renderAdminRouteSummary(routes) {
  const container = adminEl('admin-route-summary');
  const countLine = adminEl('admin-route-count-line');
  if (!container) return;

  const activeRoutes = routes.filter(route => route.is_active !== false);
  if (countLine) {
    countLine.textContent = `${routes.length} route${routes.length === 1 ? '' : 's'} configured`;
  }

  if (routes.length === 0) {
    container.innerHTML = '<p class="muted-line">No routes configured yet.</p>';
    return;
  }

  const route = activeRoutes[0] || routes[0];
  const firstBus = Array.isArray(route.buses) && route.buses.length > 0 ? route.buses[0] : null;
  const active = route.is_active !== false;

  container.innerHTML = `
    <div class="route-title-row">
      <strong>${escapeHtml(route.route_number)} · ${escapeHtml(route.origin)} → ${escapeHtml(route.destination)}</strong>
      <span class="table-status ${active ? 'active' : 'disabled'}">
        <i class="dot"></i> ${active ? 'Active' : 'Disabled'}
      </span>
    </div>
    <p class="muted-line">
      ${firstBus ? escapeHtml(firstBus.bus_number) : 'No bus assigned'} ·
      ${route.stop_count || 0} stops · ${formatCurrency(route.base_fare)} base fare
    </p>
  `;
}

function renderAdminRecentTransactions(transactions) {
  const container = adminEl('admin-recent-transactions');
  if (!container) return;

  if (!transactions.length) {
    container.innerHTML = '<p class="muted-line">No transactions recorded yet.</p>';
    return;
  }

  container.innerHTML = transactions
    .slice(0, 3)
    .map(transaction => {
      const status = String(transaction.status || '').toUpperCase();
      const statusClass =
        status === 'SUCCESS' ? 'completed' : status === 'FAILED' ? 'failed' : 'hold';
      return `
        <div class="tx-row">
          <span>${escapeHtml(transactionTypeLabel(transaction.transaction_type))} · ${escapeHtml(
            transaction.full_name || 'Unknown user'
          )}</span>
          <strong>${formatCurrency(transaction.amount)}</strong>
          <em class="tx-status ${statusClass}">${transactionStatusLabel(status)}</em>
        </div>
      `;
    })
    .join('');
}

/* --------------------------------------------------------------------------
   Users
   -------------------------------------------------------------------------- */

function onAdminUserFilterInput() {
  window.clearTimeout(adminUserFilterTimer);
  adminUserFilterTimer = window.setTimeout(loadAdminUsers, 280);
}

function resetAdminUserFilters() {
  const search = adminEl('admin-user-search');
  const role = adminEl('admin-user-role');
  const status = adminEl('admin-user-status');
  if (search) search.value = '';
  if (role) role.value = '';
  if (status) status.value = '';
  loadAdminUsers();
}

async function loadAdminUsers() {
  try {
    const params = new URLSearchParams();
    const search = adminEl('admin-user-search')?.value.trim();
    const role = adminEl('admin-user-role')?.value;
    const status = adminEl('admin-user-status')?.value;
    if (search) params.set('search', search);
    if (role) params.set('role', role);
    if (status) params.set('status', status);

    const data = await adminFetch(`/api/admin/users?${params.toString()}`);
    adminUserCache = Array.isArray(data.users) ? data.users : [];
    renderAdminUserRows(adminUserCache, 'admin-users-table-body', true, 'admin-users-empty');
    setAdminText('admin-users-count', `${data.total || 0} account${data.total === 1 ? '' : 's'}`);
  } catch (err) {
    notifyUser(err.message, 'error');
  }
}

function renderAdminUserRows(users, tbodyId, includeEmail, emptyId) {
  const tbody = adminEl(tbodyId);
  const empty = adminEl(emptyId);
  if (!tbody) return;

  if (!users.length) {
    tbody.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;

  const currentUser = getCurrentUser();

  tbody.innerHTML = users
    .map(user => {
      const active = user.is_active !== false;
      const isSelf = currentUser && Number(currentUser.id) === Number(user.id);
      const secondaryId = user.student_id || user.rfid_uid || `User #${user.id}`;

      const emailCell = includeEmail ? `<td>${escapeHtml(user.email || '—')}</td>` : '';

      const action = isSelf
        ? '<span class="panel-sub">Current account</span>'
        : `<button
             class="btn ${active ? 'btn-danger-outline' : 'btn-outline'} btn-sm"
             type="button"
             onclick="toggleAdminUserStatus(${user.id}, ${active})"
           >${active ? 'Disable' : 'Enable'}</button>`;

      return `
        <tr>
          <td>
            <strong>${escapeHtml(user.full_name)}</strong>
            <small>${escapeHtml(secondaryId)}</small>
          </td>
          ${emailCell}
          <td>${roleLabel(user.role)}</td>
          <td>
            <span class="table-status ${active ? 'active' : 'disabled'}">
              <i class="dot"></i> ${active ? 'Active' : 'Disabled'}
            </span>
          </td>
          <td class="row-actions">
            <a href="#" class="text-link" onclick="openAdminUserModal('edit', ${user.id}); return false;">Edit</a>
            ${action}
          </td>
        </tr>
      `;
    })
    .join('');
}

async function findAdminUser(userId) {
  const numericId = Number(userId);
  let user = adminUserCache.find(item => Number(item.id) === numericId);
  if (user) return user;

  const data = await adminFetch(`/api/admin/users/${numericId}`);
  return data.user;
}

async function openAdminUserModal(mode, userId) {
  const modal = adminEl('admin-user-modal');
  const form = adminEl('admin-user-form');
  if (!modal || !form) return;

  form.reset();
  adminEditingUserId = null;

  const isEdit = mode === 'edit' && userId !== undefined;
  setAdminText('admin-user-modal-title', isEdit ? 'Edit user' : 'Add user');
  setAdminText(
    'admin-user-modal-subtitle',
    isEdit
      ? 'Update account details, role, wallet balance or password.'
      : 'Create a transit account for a student, driver or administrator.'
  );
  setAdminText('admin-user-submit', isEdit ? 'Save changes' : 'Save user');

  const password = adminEl('admin-user-password');
  const passwordHint = adminEl('admin-user-password-hint');
  if (password) {
    password.required = !isEdit;
    password.value = '';
  }
  if (passwordHint) {
    passwordHint.textContent = isEdit
      ? '(leave blank to keep current password)'
      : '(required for new users)';
  }

  if (isEdit) {
    try {
      const user = await findAdminUser(userId);
      adminEditingUserId = user.id;
      adminEl('admin-user-id').value = user.id;
      adminEl('admin-user-name').value = user.full_name || '';
      adminEl('admin-user-email').value = user.email || '';
      adminEl('admin-user-phone').value = user.phone || '';
      adminEl('admin-user-role-input').value = user.role || 'PASSENGER';
      adminEl('admin-user-wallet').value = Number(user.wallet_balance || 0);
      adminEl('admin-user-student-id').value = user.student_id || '';
      adminEl('admin-user-rfid').value = user.rfid_uid || '';
      adminEl('admin-user-college').value = user.college_name || '';
    } catch (err) {
      notifyUser(err.message, 'error');
      return;
    }
  }

  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  window.setTimeout(() => adminEl('admin-user-name')?.focus(), 40);
}

function closeAdminUserModal() {
  const modal = adminEl('admin-user-modal');
  if (modal) modal.style.display = 'none';
  adminEditingUserId = null;
  document.body.style.overflow = '';
}

async function submitAdminUser(event) {
  event.preventDefault();

  const id = adminEditingUserId || adminEl('admin-user-id')?.value || null;
  const fullName = adminEl('admin-user-name')?.value.trim() || '';
  const email = adminEl('admin-user-email')?.value.trim() || '';
  const phone = adminEl('admin-user-phone')?.value.trim() || '';
  const role = adminEl('admin-user-role-input')?.value || 'PASSENGER';
  const walletBalance = Number(adminEl('admin-user-wallet')?.value || 0);
  const studentId = adminEl('admin-user-student-id')?.value.trim() || '';
  const rfidUid = adminEl('admin-user-rfid')?.value.trim() || '';
  const collegeName = adminEl('admin-user-college')?.value.trim() || '';
  const password = adminEl('admin-user-password')?.value || '';

  if (!fullName || !email || !phone) {
    notifyUser('Full name, email and phone are required.', 'error');
    return;
  }

  if (!id && password.length < 6) {
    notifyUser('A password of at least 6 characters is required for a new user.', 'error');
    return;
  }

  if (password && password.length < 6) {
    notifyUser('Password must be at least 6 characters long.', 'error');
    return;
  }

  const payload = {
    fullName,
    email,
    phone,
    role,
    walletBalance,
    studentId: studentId || null,
    rfidUid: rfidUid || null,
    collegeName: collegeName || null,
  };
  if (password) payload.password = password;

  const submit = adminEl('admin-user-submit');
  const originalLabel = submit ? submit.textContent : '';
  if (submit) {
    submit.disabled = true;
    submit.textContent = 'Saving…';
  }

  try {
    const data = await adminFetch(id ? `/api/admin/users/${id}` : '/api/admin/users', {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify(payload),
    });

    const current = getCurrentUser();
    if (current && data.user && Number(current.id) === Number(data.user.id)) {
      if (typeof updateCurrentUser === 'function') updateCurrentUser(data.user);
    }

    closeAdminUserModal();
    notifyUser(data.message || 'User saved successfully.', 'success');
    loadAdminSection(adminCurrentSection);
  } catch (err) {
    notifyUser(err.message, 'error');
  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent = originalLabel;
    }
  }
}

async function toggleAdminUserStatus(userId, currentActive) {
  const action = currentActive ? 'disable' : 'enable';
  if (!window.confirm(`Are you sure you want to ${action} this user account?`)) {
    return;
  }

  try {
    const data = await adminFetch(`/api/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !currentActive }),
    });
    notifyUser(data.message || 'User status updated.', 'success');
    loadAdminSection(adminCurrentSection);
  } catch (err) {
    notifyUser(err.message, 'error');
  }
}

/* --------------------------------------------------------------------------
   Routes
   -------------------------------------------------------------------------- */

async function loadAdminRoutes() {
  try {
    const data = await adminFetch('/api/admin/routes');
    adminRoutesCache = Array.isArray(data.routes) ? data.routes : [];
    renderAdminRoutes(adminRoutesCache);
    setAdminText(
      'admin-routes-count',
      `${data.total || 0} route${data.total === 1 ? '' : 's'} configured`
    );
  } catch (err) {
    notifyUser(err.message, 'error');
  }
}

function renderAdminRoutes(routes) {
  const tbody = adminEl('admin-routes-table-body');
  const empty = adminEl('admin-routes-empty');
  const fleet = adminEl('admin-fleet-list');
  if (!tbody) return;

  if (!routes.length) {
    tbody.innerHTML = '';
    if (empty) empty.hidden = false;
    if (fleet) fleet.innerHTML = '<p class="muted-line">No buses assigned yet.</p>';
    return;
  }
  if (empty) empty.hidden = true;

  tbody.innerHTML = routes
    .map(route => {
      const active = route.is_active !== false;
      return `
        <tr>
          <td><strong>${escapeHtml(route.route_number)}</strong><small>#${route.id}</small></td>
          <td>${escapeHtml(route.origin)} → ${escapeHtml(route.destination)}</td>
          <td>${Number(route.total_distance_km || 0).toFixed(1)} km</td>
          <td>${formatCurrency(route.base_fare)}</td>
          <td>${route.stop_count || 0}</td>
          <td>${route.bus_count || 0}</td>
          <td>
            <span class="table-status ${active ? 'active' : 'disabled'}">
              <i class="dot"></i> ${active ? 'Active' : 'Inactive'}
            </span>
          </td>
          <td class="row-actions">
            <a href="#" class="text-link" onclick="viewAdminRoute(${route.id}); return false;">View details</a>
          </td>
        </tr>
      `;
    })
    .join('');

  if (fleet) {
    const rows = [];
    for (const route of routes) {
      for (const bus of route.buses || []) {
        rows.push(`
          <div class="fleet-row">
            <div>
              <strong>${escapeHtml(bus.bus_number)}</strong>
              <small>${escapeHtml(bus.license_plate || 'No plate')} · ${escapeHtml(route.route_number)}</small>
            </div>
            <span class="table-status active"><i class="dot"></i> ${bus.total_seats || 0} seats</span>
          </div>
        `);
      }
    }
    fleet.innerHTML = rows.length
      ? rows.join('')
      : '<p class="muted-line">No buses assigned to the configured routes yet.</p>';
  }
}

function openAdminRouteModal() {
  const modal = adminEl('admin-route-modal');
  const form = adminEl('admin-route-form');
  if (!modal || !form) return;

  form.reset();
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  window.setTimeout(() => adminEl('admin-route-number')?.focus(), 40);
}

function closeAdminRouteModal() {
  const modal = adminEl('admin-route-modal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';
}

async function submitAdminRoute(event) {
  event.preventDefault();

  const payload = {
    routeNumber: adminEl('admin-route-number')?.value.trim() || '',
    origin: adminEl('admin-route-origin')?.value.trim() || '',
    destination: adminEl('admin-route-destination')?.value.trim() || '',
    distanceKm: Number(adminEl('admin-route-distance')?.value || 0),
    baseFare: Number(adminEl('admin-route-fare')?.value || 0),
    originLatitude: Number(adminEl('admin-route-origin-lat')?.value || 0),
    originLongitude: Number(adminEl('admin-route-origin-lng')?.value || 0),
    destinationLatitude: Number(adminEl('admin-route-destination-lat')?.value || 0),
    destinationLongitude: Number(adminEl('admin-route-destination-lng')?.value || 0),
  };

  if (!payload.routeNumber || !payload.origin || !payload.destination) {
    notifyUser('Route number, origin and destination are required.', 'error');
    return;
  }

  if (payload.distanceKm <= 0) {
    notifyUser('Distance must be greater than zero.', 'error');
    return;
  }

  const submit = adminEl('admin-route-submit');
  const originalLabel = submit ? submit.textContent : '';
  if (submit) {
    submit.disabled = true;
    submit.textContent = 'Creating…';
  }

  try {
    const data = await adminFetch('/api/admin/routes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    closeAdminRouteModal();
    notifyUser(data.message || 'Route created successfully.', 'success');
    loadAdminSection(adminCurrentSection);
  } catch (err) {
    notifyUser(err.message, 'error');
  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent = originalLabel;
    }
  }
}

async function viewAdminRoute(routeId) {
  let route = adminRoutesCache.find(item => Number(item.id) === Number(routeId));

  if (!route) {
    try {
      const data = await adminFetch('/api/admin/routes');
      adminRoutesCache = Array.isArray(data.routes) ? data.routes : [];
      route = adminRoutesCache.find(item => Number(item.id) === Number(routeId));
    } catch (err) {
      notifyUser(err.message, 'error');
      return;
    }
  }

  if (!route) {
    notifyUser('Route not found.', 'error');
    return;
  }

  const modal = adminEl('admin-route-details-modal');
  const body = adminEl('admin-route-details-body');
  if (!modal || !body) return;

  setAdminText('admin-route-details-title', route.route_number);
  setAdminText('admin-route-details-subtitle', `${route.origin} → ${route.destination}`);

  const stops = Array.isArray(route.stops) ? route.stops : [];
  const buses = Array.isArray(route.buses) ? route.buses : [];
  const active = route.is_active !== false;

  body.innerHTML = `
    <div class="admin-route-detail-head">
      <strong>${escapeHtml(route.route_number)} · ${escapeHtml(route.origin)} → ${escapeHtml(route.destination)}</strong>
      <span class="table-status ${active ? 'active' : 'disabled'}">
        <i class="dot"></i> ${active ? 'Active' : 'Inactive'}
      </span>
    </div>
    <div class="admin-route-detail-meta">
      <div><span>Distance</span><strong>${Number(route.total_distance_km || 0).toFixed(1)} km</strong></div>
      <div><span>Base fare</span><strong>${formatCurrency(route.base_fare)}</strong></div>
      <div><span>Stops</span><strong>${stops.length}</strong></div>
    </div>
    <h4 class="admin-detail-heading">Stops</h4>
    ${
      stops.length
        ? `<ul class="route-stop-list">${stops
            .map(
              stop => `
                <li>
                  <span>${stop.sequence_order}. ${escapeHtml(stop.stop_name)}</span>
                  <strong>${formatCurrency(stop.fare_from_origin)}</strong>
                </li>
              `
            )
            .join('')}</ul>`
        : '<p class="muted-line">No stops configured for this route.</p>'
    }
    <h4 class="admin-detail-heading">Assigned buses</h4>
    ${
      buses.length
        ? `<div class="admin-fleet-list" style="padding:0">${buses
            .map(
              bus => `
                <div class="fleet-row">
                  <div>
                    <strong>${escapeHtml(bus.bus_number)}</strong>
                    <small>${escapeHtml(bus.license_plate || 'No plate')}</small>
                  </div>
                  <span class="table-status active"><i class="dot"></i> ${bus.total_seats || 0} seats</span>
                </div>
              `
            )
            .join('')}</div>`
        : '<p class="muted-line">No buses assigned to this route.</p>'
    }
  `;

  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeAdminRouteDetails() {
  const modal = adminEl('admin-route-details-modal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';
}

/* --------------------------------------------------------------------------
   Seats
   -------------------------------------------------------------------------- */

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateOnly(value) {
  if (!value) return '—';
  const parts = String(value).split('-');
  if (parts.length === 3) {
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  return formatDate(value);
}

function toDateTimeLocal(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function seatStatusMeta(availability) {
  switch (String(availability || '').toUpperCase()) {
    case 'BOOKED':
      return { label: 'Booked', className: 'active' };
    case 'LOCKED':
      return { label: 'Locked', className: 'hold' };
    default:
      return { label: 'Available', className: 'available' };
  }
}

function onAdminSeatFilterInput() {
  window.clearTimeout(adminSeatFilterTimer);
  adminSeatFilterTimer = window.setTimeout(loadAdminSeats, 280);
}

function resetAdminSeatFilters() {
  const date = adminEl('admin-seat-date');
  const bus = adminEl('admin-seat-bus');
  const status = adminEl('admin-seat-status');
  const search = adminEl('admin-seat-search');
  if (date) date.value = localDateValue();
  if (bus) bus.value = '';
  if (status) status.value = '';
  if (search) search.value = '';
  loadAdminSeats();
}

async function loadAdminSeats() {
  try {
    const dateInput = adminEl('admin-seat-date');
    if (dateInput && !dateInput.value) dateInput.value = localDateValue();

    const params = new URLSearchParams();
    const date = dateInput?.value;
    const busId = adminEl('admin-seat-bus')?.value;
    const status = adminEl('admin-seat-status')?.value;
    const search = adminEl('admin-seat-search')?.value.trim();
    if (date) params.set('date', date);
    if (busId) params.set('busId', busId);
    if (status) params.set('status', status);
    if (search) params.set('search', search);

    const data = await adminFetch(`/api/admin/seats?${params.toString()}`);
    adminSeatMeta = data;
    adminSeatsCache = Array.isArray(data.seats) ? data.seats : [];
    populateAdminSeatBusFilter(Array.isArray(data.buses) ? data.buses : []);
    renderAdminSeatRows(adminSeatsCache);
    setAdminText(
      'admin-seats-count',
      `${data.total || 0} seat${data.total === 1 ? '' : 's'} on ${formatDateOnly(data.travelDate)}`
    );
  } catch (err) {
    notifyUser(err.message, 'error');
  }
}

function populateAdminSeatBusFilter(buses) {
  const select = adminEl('admin-seat-bus');
  if (!select) return;

  const current = select.value;
  select.innerHTML =
    '<option value="">All buses</option>' +
    buses
      .map(
        bus =>
          `<option value="${bus.id}">${escapeHtml(bus.bus_number)}${
            bus.route_number ? ` · ${escapeHtml(bus.route_number)}` : ''
          }</option>`
      )
      .join('');
  if ([...select.options].some(option => option.value === current)) {
    select.value = current;
  }
}

function renderAdminSeatRows(seats) {
  const tbody = adminEl('admin-seats-table-body');
  const empty = adminEl('admin-seats-empty');
  if (!tbody) return;

  if (!seats.length) {
    tbody.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;

  tbody.innerHTML = seats
    .map(seat => {
      const booking = seat.booking;
      const status = seatStatusMeta(seat.availability);
      const passenger = booking
        ? `<strong>${escapeHtml(booking.full_name || 'Unknown user')}</strong>
           <small>${escapeHtml(booking.student_id || booking.email || '')}</small>`
        : '<span class="seat-empty-note">Unassigned</span>';
      const lockedUntil =
        String(seat.availability).toUpperCase() === 'LOCKED' && booking?.locked_until
          ? formatDate(booking.locked_until)
          : '—';
      const actions = booking
        ? `<a href="#" class="text-link" onclick="openAdminSeatModal('edit', ${seat.id}); return false;">Edit</a>
           <button class="btn btn-danger-outline btn-sm" type="button" onclick="releaseAdminSeat(${booking.id})">Release</button>`
        : `<button class="btn btn-outline btn-sm" type="button" onclick="openAdminSeatModal('reserve', ${seat.id})">Reserve</button>`;

      return `
        <tr>
          <td>
            <strong>${escapeHtml(seat.seat_number)}</strong>
            <small>${escapeHtml(seat.seat_type || '')}</small>
          </td>
          <td>
            <strong>${escapeHtml(seat.bus_number || '—')}</strong>
            <small>${escapeHtml(seat.route_number || 'No route')}</small>
          </td>
          <td>
            <span class="table-status ${status.className}">
              <i class="dot"></i> ${status.label}
            </span>
          </td>
          <td>${passenger}</td>
          <td>${booking ? escapeHtml(booking.booking_reference) : '—'}</td>
          <td>${lockedUntil}</td>
          <td class="row-actions">${actions}</td>
        </tr>
      `;
    })
    .join('');
}

function populateAdminSeatStopSelects(seat, booking) {
  const boarding = adminEl('admin-seat-boarding');
  const drop = adminEl('admin-seat-drop');
  if (!boarding || !drop) return;

  const allStops = Array.isArray(adminSeatMeta?.stops) ? adminSeatMeta.stops : [];
  const routeStops = allStops
    .filter(stop => Number(stop.route_id) === Number(seat.route_id))
    .sort((a, b) => Number(a.sequence_order) - Number(b.sequence_order));
  const stops = routeStops.length ? routeStops : allStops;

  const options = stops
    .map(
      stop =>
        `<option value="${stop.id}">${stop.sequence_order}. ${escapeHtml(stop.stop_name)} (NPR ${Number(
          stop.fare_from_origin || 0
        )})</option>`
    )
    .join('');

  boarding.innerHTML = '<option value="">Select boarding stop</option>' + options;
  drop.innerHTML = '<option value="">Select drop-off stop</option>' + options;

  const defaultBoarding = booking?.boarding_stop_id || stops[0]?.id || '';
  const defaultDrop = booking?.drop_stop_id || stops[stops.length - 1]?.id || '';
  boarding.value = String(defaultBoarding);
  drop.value = String(defaultDrop);

  boarding.onchange = updateAdminSeatFare;
  drop.onchange = updateAdminSeatFare;
}

function updateAdminSeatFare() {
  const boardingId = Number(adminEl('admin-seat-boarding')?.value || 0);
  const dropId = Number(adminEl('admin-seat-drop')?.value || 0);
  const fareInput = adminEl('admin-seat-fare');
  const stops = Array.isArray(adminSeatMeta?.stops) ? adminSeatMeta.stops : [];
  const boarding = stops.find(stop => Number(stop.id) === boardingId);
  const drop = stops.find(stop => Number(stop.id) === dropId);

  if (boarding && drop && fareInput) {
    const fare = Math.abs(
      Number(drop.fare_from_origin || 0) - Number(boarding.fare_from_origin || 0)
    );
    fareInput.value = Number(fare.toFixed(2));
  }
}

function onAdminSeatStatusChange() {
  const status = adminEl('admin-seat-status-input')?.value || 'LOCKED';
  const lockedUntil = adminEl('admin-seat-locked-until');
  const help = adminEl('admin-seat-help');

  if (lockedUntil) {
    lockedUntil.disabled = status !== 'LOCKED';
    if (status === 'LOCKED' && !lockedUntil.value) {
      lockedUntil.value = toDateTimeLocal(new Date(Date.now() + 10 * 60 * 1000));
    }
  }

  if (help) {
    if (status === 'LOCKED') {
      help.textContent =
        'The seat is held until the lock expiry. It becomes available automatically after that time.';
    } else if (status === 'CONFIRMED') {
      help.textContent =
        'A confirmed reservation stays booked until an administrator releases or cancels it.';
    } else {
      help.textContent =
        'Releasing the reservation makes the seat available again. The booking is retained as cancelled.';
    }
  }
}

async function openAdminSeatModal(mode, seatId) {
  const modal = adminEl('admin-seat-modal');
  const form = adminEl('admin-seat-form');
  if (!modal || !form) return;

  if (!adminSeatMeta) {
    await loadAdminSeats();
  }

  let seat = adminSeatsCache.find(item => Number(item.id) === Number(seatId));
  if (!seat) {
    await loadAdminSeats();
    seat = adminSeatsCache.find(item => Number(item.id) === Number(seatId));
  }
  if (!seat) {
    notifyUser('Seat not found.', 'error');
    return;
  }

  form.reset();
  const booking = seat.booking;
  const isEdit = mode === 'edit' && booking;

  setAdminText('admin-seat-modal-title', isEdit ? 'Edit reservation' : 'Reserve seat');
  setAdminText(
    'admin-seat-modal-subtitle',
    `${seat.seat_number} · ${seat.bus_number}${seat.route_number ? ` · ${seat.route_number}` : ''}`
  );
  setAdminText('admin-seat-submit', isEdit ? 'Save changes' : 'Create reservation');

  adminEl('admin-seat-booking-id').value = booking?.id || '';
  adminEl('admin-seat-id').value = seat.id;
  adminEl('admin-seat-bus-id').value = seat.bus_id;

  const users = Array.isArray(adminSeatMeta?.users) ? adminSeatMeta.users : [];
  const userSelect = adminEl('admin-seat-user');
  userSelect.innerHTML =
    '<option value="">Select a passenger</option>' +
    users
      .map(
        user =>
          `<option value="${user.id}">${escapeHtml(user.full_name)} · ${roleLabel(user.role)}${
            user.student_id ? ` · ${escapeHtml(user.student_id)}` : ''
          }${user.is_active === false ? ' (disabled)' : ''}</option>`
      )
      .join('');
  userSelect.value = booking ? String(booking.user_id) : '';

  const statusSelect = adminEl('admin-seat-status-input');
  const cancelOption = statusSelect.querySelector('option[value="CANCELLED"]');
  if (cancelOption) cancelOption.disabled = !isEdit;
  statusSelect.value = isEdit ? booking.status : 'CONFIRMED';

  const travelDate = adminEl('admin-seat-travel-date');
  travelDate.value = booking?.travel_date || adminSeatMeta?.travelDate || localDateValue();

  const lockedUntil = adminEl('admin-seat-locked-until');
  lockedUntil.value = toDateTimeLocal(
    booking?.locked_until || new Date(Date.now() + 10 * 60 * 1000)
  );

  populateAdminSeatStopSelects(seat, booking);

  const fare = adminEl('admin-seat-fare');
  if (booking?.fare_amount !== undefined && booking?.fare_amount !== null) {
    fare.value = Number(booking.fare_amount);
  } else {
    updateAdminSeatFare();
  }

  const status = seatStatusMeta(seat.availability);
  adminEl('admin-seat-context').innerHTML = `
    <strong>Seat ${escapeHtml(seat.seat_number)}</strong>
    <span>${escapeHtml(seat.bus_number || '')}${
      seat.route_number ? ` · ${escapeHtml(seat.route_number)}` : ''
    }</span>
    <span class="table-status ${status.className}"><i class="dot"></i> ${status.label}</span>
  `;

  onAdminSeatStatusChange();
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  window.setTimeout(() => userSelect.focus(), 40);
}

function closeAdminSeatModal() {
  const modal = adminEl('admin-seat-modal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';
}

async function submitAdminSeat(event) {
  event.preventDefault();

  const bookingId = adminEl('admin-seat-booking-id')?.value || '';
  const seatId = adminEl('admin-seat-id')?.value || '';
  const userId = adminEl('admin-seat-user')?.value || '';
  const status = adminEl('admin-seat-status-input')?.value || 'LOCKED';
  const travelDate = adminEl('admin-seat-travel-date')?.value || '';
  const boardingStopId = adminEl('admin-seat-boarding')?.value || '';
  const dropStopId = adminEl('admin-seat-drop')?.value || '';
  const fareAmount = Number(adminEl('admin-seat-fare')?.value || 0);
  const lockedUntil = adminEl('admin-seat-locked-until')?.value || '';

  if (!userId) {
    notifyUser('Select a passenger for this reservation.', 'error');
    return;
  }
  if (!travelDate) {
    notifyUser('Select a travel date.', 'error');
    return;
  }

  const hasStops = Array.isArray(adminSeatMeta?.stops) && adminSeatMeta.stops.length > 0;
  if (hasStops && (!boardingStopId || !dropStopId)) {
    notifyUser('Select both a boarding and drop-off stop.', 'error');
    return;
  }

  const payload = {
    userId,
    status,
    travelDate,
    boardingStopId: boardingStopId || null,
    dropStopId: dropStopId || null,
    fareAmount,
  };
  if (status === 'LOCKED' && lockedUntil) {
    payload.lockedUntil = new Date(lockedUntil).toISOString();
  }

  const submit = adminEl('admin-seat-submit');
  const originalLabel = submit ? submit.textContent : '';
  if (submit) {
    submit.disabled = true;
    submit.textContent = 'Saving…';
  }

  try {
    const data = await adminFetch(
      bookingId ? `/api/admin/bookings/${bookingId}` : `/api/admin/seats/${seatId}/reserve`,
      {
        method: bookingId ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      }
    );
    closeAdminSeatModal();
    notifyUser(data.message || 'Reservation saved.', 'success');
    loadAdminSeats();
  } catch (err) {
    notifyUser(err.message, 'error');
  } finally {
    if (submit) {
      submit.disabled = false;
      submit.textContent = originalLabel;
    }
  }
}

async function releaseAdminSeat(bookingId) {
  const seat = adminSeatsCache.find(
    item => item.booking && Number(item.booking.id) === Number(bookingId)
  );
  const seatLabel = seat ? `seat ${seat.seat_number}` : 'this reservation';
  if (!window.confirm(`Release ${seatLabel}? The seat will become available again.`)) {
    return;
  }

  try {
    const data = await adminFetch(`/api/admin/bookings/${bookingId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'CANCELLED' }),
    });
    notifyUser(data.message || 'Reservation released.', 'success');
    loadAdminSeats();
  } catch (err) {
    notifyUser(err.message, 'error');
  }
}

/* --------------------------------------------------------------------------
   Reports
   -------------------------------------------------------------------------- */

function buildAdminReportParams(includeLimit = true) {
  const params = new URLSearchParams();
  const search = adminEl('admin-transaction-search')?.value.trim();
  const type = adminEl('admin-transaction-type')?.value;
  const status = adminEl('admin-transaction-status')?.value;
  if (search) params.set('search', search);
  if (type) params.set('type', type);
  if (status) params.set('status', status);
  if (includeLimit) params.set('limit', '200');
  return params;
}

function onAdminTransactionFilterInput() {
  window.clearTimeout(adminTransactionFilterTimer);
  adminTransactionFilterTimer = window.setTimeout(loadAdminReports, 280);
}

function resetAdminReportFilters() {
  const search = adminEl('admin-transaction-search');
  const type = adminEl('admin-transaction-type');
  const status = adminEl('admin-transaction-status');
  if (search) search.value = '';
  if (type) type.value = '';
  if (status) status.value = '';
  loadAdminReports();
}

async function loadAdminReports() {
  try {
    const data = await adminFetch(`/api/admin/reports?${buildAdminReportParams().toString()}`);
    renderAdminReportSummary(data.summary || {});
    renderAdminTransactionRows(Array.isArray(data.transactions) ? data.transactions : []);
    renderAdminRevenueBars(Array.isArray(data.dailyRevenue) ? data.dailyRevenue : []);
    setAdminText(
      'admin-transactions-count',
      `${data.total || 0} transaction${data.total === 1 ? '' : 's'} shown`
    );
  } catch (err) {
    notifyUser(err.message, 'error');
  }
}

function renderAdminReportSummary(summary) {
  setAdminText('admin-report-revenue', formatCurrency(summary.totalRevenue));
  setAdminText('admin-report-transactions', String(summary.totalTransactions || 0));
  setAdminText('admin-report-today', formatCurrency(summary.paymentsToday));
  setAdminText(
    'admin-report-today-count',
    `${summary.transactionsToday || 0} transaction${summary.transactionsToday === 1 ? '' : 's'} today`
  );
  setAdminText('admin-report-success', `${Number(summary.successRate || 0).toFixed(1)}%`);
}

function renderAdminTransactionRows(transactions) {
  const tbody = adminEl('admin-transactions-table-body');
  const empty = adminEl('admin-transactions-empty');
  if (!tbody) return;

  if (!transactions.length) {
    tbody.innerHTML = '';
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;

  tbody.innerHTML = transactions
    .map(transaction => {
      const status = String(transaction.status || '').toUpperCase();
      return `
        <tr>
          <td><strong>${escapeHtml(transaction.transaction_reference || '—')}</strong><small>#${transaction.id}</small></td>
          <td>${escapeHtml(transaction.full_name || 'Unknown user')}<small>${escapeHtml(transaction.email || 'n/a')}</small></td>
          <td>${escapeHtml(transactionTypeLabel(transaction.transaction_type))}</td>
          <td>${formatCurrency(transaction.amount)}</td>
          <td>${escapeHtml(paymentMethodLabel(transaction.payment_method))}</td>
          <td>
            <span class="table-status ${transactionStatusClass(status)}">
              <i class="dot"></i> ${transactionStatusLabel(status)}
            </span>
          </td>
          <td>${formatDate(transaction.created_at)}</td>
        </tr>
      `;
    })
    .join('');
}

function renderAdminRevenueBars(dailyRevenue) {
  const container = adminEl('admin-revenue-bars');
  if (!container) return;

  if (!dailyRevenue.length) {
    container.innerHTML = '<p class="muted-line">No revenue data available.</p>';
    return;
  }

  const max = Math.max(...dailyRevenue.map(day => Number(day.amount || 0)), 1);

  container.innerHTML = dailyRevenue
    .map(day => {
      const amount = Number(day.amount || 0);
      const height = Math.max((amount / max) * 100, amount > 0 ? 4 : 0);
      return `
        <div class="revenue-bar" title="${escapeHtml(day.date)} · ${formatCurrency(amount)}">
          <span class="revenue-bar-value">${amount > 0 ? formatCurrency(amount) : '—'}</span>
          <div class="revenue-bar-track">
            <div class="revenue-bar-fill" style="height:${height}%"></div>
          </div>
          <span class="revenue-bar-label">${escapeHtml(day.label || day.date)}</span>
        </div>
      `;
    })
    .join('');
}

async function exportAdminReport() {
  try {
    const params = buildAdminReportParams(false);
    const response = await fetch(`/api/admin/reports/export?${params.toString()}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      let message = 'Unable to export the report.';
      try {
        const data = await response.json();
        message = data.message || message;
      } catch {
        // Keep the fallback message.
      }
      throw new Error(message);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `transit-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notifyUser('Report exported as CSV.', 'success');
  } catch (err) {
    notifyUser(err.message, 'error');
  }
}

/* --------------------------------------------------------------------------
   Live refresh
   -------------------------------------------------------------------------- */

function bindAdminSocketUpdates() {
  if (adminSocketBound || typeof socket === 'undefined') return;
  adminSocketBound = true;

  socket.on('admin_dashboard_updated', () => {
    if (isAdminSession()) loadAdminSection(adminCurrentSection);
  });

  ['seat_status_changed', 'rfid_tap_notification', 'college_fee_paid'].forEach(eventName => {
    socket.on(eventName, () => {
      if (
        isAdminSession() &&
        (adminCurrentSection === 'overview' ||
          adminCurrentSection === 'seats' ||
          adminCurrentSection === 'reports')
      ) {
        loadAdminSection(adminCurrentSection);
      }
    });
  });
}

// Close admin modals with Escape.
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  closeAdminUserModal();
  closeAdminRouteModal();
  closeAdminRouteDetails();
  closeAdminSeatModal();
});
