/**
 * Authentication Module (Login, Registration & Session State)
 * Project: Smart Bus Transit & College Fee System
 *
 * UI integration only — all API endpoints and business logic are unchanged.
 */

const AUTH_TOKEN_KEY = 'transit_auth_token';
const AUTH_USER_KEY = 'transit_auth_user';

// State
let currentUser = null;
let notificationItems = [];
let unreadNotifications = 0;
let currentAuthTab = 'login';

/**
 * Get stored JWT auth token
 */
function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

/**
 * Get currently logged-in user object
 */
function getCurrentUser() {
  if (currentUser) return currentUser;
  const stored = localStorage.getItem(AUTH_USER_KEY);
  if (stored) {
    try {
      currentUser = JSON.parse(stored);
    } catch {
      currentUser = null;
    }
  }
  return currentUser;
}

/**
 * Get currently logged-in user ID (defaults to 3 if not logged in)
 */
function getLoggedInUserId() {
  const user = getCurrentUser();
  return user ? user.id : 3;
}

/**
 * Returns HTTP headers including Authorization Bearer token if present
 */
function getAuthHeaders() {
  const token = getAuthToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Save auth session to localStorage and update state
 */
function setAuthSession(token, user) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  currentUser = user;
  updateAuthUI();
}

/**
 * Merge updated profile fields into the cached session user.
 */
function updateCurrentUser(patch) {
  const user = getCurrentUser();
  if (!user || !patch) return;

  const updated = { ...user, ...patch };
  currentUser = updated;
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updated));
  updateAuthUI();
}

/**
 * Clear auth session (Logout)
 */
function clearAuthSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  currentUser = null;
  updateAuthUI();
}

/**
 * Utility: build initials from a full name
 */
function getInitials(name) {
  if (!name) return 'SB';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('');
}

/**
 * Render the right-hand side of the app header for the signed-in user.
 */
function renderHeaderUser(user, isAdmin) {
  const container = document.getElementById('header-auth-section');
  if (!container) return;

  const name = escapeHtml(user.full_name || 'Passenger');
  const initials = getInitials(user.full_name);
  const studentId = user.student_id || user.studentId || '';
  const roleLabel = isAdmin
    ? 'Administrator'
    : user.role === 'DRIVER'
      ? `Driver${studentId ? ' · ' + escapeHtml(studentId) : ''}`
      : `Student${studentId ? ' · ' + escapeHtml(studentId) : ''}`;

  const notificationWrap = `
    <div class="notification-wrap">
      <button class="icon-btn notification-btn" type="button" aria-label="Notifications" onclick="toggleNotifications(event)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 8.5a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 14.5 18 8.5Z"></path>
          <path d="M13.7 20a2 2 0 0 1-3.4 0"></path>
        </svg>
        <span class="bell-dot" id="notification-dot" hidden></span>
      </button>
      <div class="notification-panel" id="notification-panel" hidden>
        <div class="notification-head">
          <strong>Notifications</strong>
          <button class="notification-clear" type="button" onclick="clearNotifications()">Clear</button>
        </div>
        <div class="notification-list" id="notification-list">
          <p class="notification-empty">No notifications yet.</p>
        </div>
      </div>
    </div>`;

  const dropdown = `
    <div class="user-dropdown" onclick="event.stopPropagation()">
      <div class="dropdown-head">
        <strong>${name}</strong>
        <span>${escapeHtml(roleLabel)}</span>
      </div>
      <button class="dropdown-item" type="button" onclick="handleLogout()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 8V5.5A1.5 1.5 0 0 0 12.5 4h-7A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20h7a1.5 1.5 0 0 0 1.5-1.5V16"></path>
          <path d="M9 12h11m0 0-3-3m3 3-3 3"></path>
        </svg>
        Log out
      </button>
    </div>`;

  if (isAdmin) {
    container.innerHTML = `
      ${notificationWrap}
      <span class="admin-pill"><i class="dot"></i> Administrator</span>
      <div class="user-menu" id="user-menu" onclick="toggleUserMenu(event)">
        <span class="avatar">${escapeHtml(initials)}</span>
        ${dropdown}
      </div>`;
    return;
  }

  container.innerHTML = `
    ${notificationWrap}
    <div class="user-menu" id="user-menu" onclick="toggleUserMenu(event)">
      <span class="avatar">${escapeHtml(initials)}</span>
      <span class="user-text">
        <strong>${name}</strong>
        <small>${escapeHtml(roleLabel)}</small>
      </span>
      <svg class="user-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m6 9 6 6 6-6"></path>
      </svg>
      ${dropdown}
    </div>`;
}

/**
 * Update the Top Navigation Bar & switch between student/admin views.
 */
function updateAuthUI() {
  const user = getCurrentUser();
  const authScreen = document.getElementById('auth-screen');
  const appHeader = document.getElementById('app-header');
  const studentView = document.getElementById('student-view');
  const adminView = document.getElementById('admin-view');
  const adminNav = document.getElementById('admin-nav');
  const headerSearch = document.getElementById('header-search');

  const isAdmin = Boolean(user && user.role === 'ADMIN');

  if (!user) {
    if (authScreen) authScreen.hidden = false;
    if (appHeader) appHeader.hidden = true;
    if (studentView) studentView.hidden = true;
    if (adminView) adminView.hidden = true;
    return;
  }

  if (authScreen) authScreen.hidden = true;
  if (appHeader) appHeader.hidden = false;
  if (studentView) studentView.hidden = isAdmin;
  if (adminView) adminView.hidden = !isAdmin;
  if (adminNav) adminNav.hidden = !isAdmin;
  if (headerSearch) headerSearch.hidden = isAdmin;

  renderHeaderUser(user, isAdmin);

  // Load the administration data whenever an administrator session is active.
  if (isAdmin && typeof initAdminDashboard === 'function') {
    initAdminDashboard();
  }

  // Leaflet is initialized while the dashboard is hidden, so recalculate its size now.
  if (!isAdmin) {
    setTimeout(() => {
      if (typeof map !== 'undefined' && map) map.invalidateSize();
    }, 60);
  }

  // Refresh the student wireframe cards with the signed-in student's data.
  if (!isAdmin && user.role === 'PASSENGER' && typeof loadStudentProfile === 'function') {
    loadStudentProfile();
  }
}

/**
 * Show the login or registration screen.
 */
function openAuthModal(tab = 'login') {
  const authScreen = document.getElementById('auth-screen');
  if (authScreen) authScreen.hidden = false;
  switchAuthTab(tab);
  clearAuthMessages();
}

/**
 * Close the auth screen (used after successful authentication).
 */
function closeAuthModal() {
  clearAuthMessages();
}

/**
 * Switch between Login and Register panels.
 */
function switchAuthTab(tab) {
  currentAuthTab = tab === 'register' ? 'register' : 'login';

  const loginPanel = document.getElementById('auth-login-panel');
  const registerPanel = document.getElementById('auth-register-panel');
  const loginForm = document.getElementById('auth-login-form');
  const registerForm = document.getElementById('auth-register-form');

  clearAuthMessages();

  if (currentAuthTab === 'login') {
    if (loginPanel) loginPanel.hidden = false;
    if (registerPanel) registerPanel.hidden = true;
    if (loginForm) loginForm.style.display = '';
    if (registerForm) registerForm.style.display = 'none';
    const email = document.getElementById('login-email');
    if (email && !email.value) email.focus({ preventScroll: true });
  } else {
    if (loginPanel) loginPanel.hidden = true;
    if (registerPanel) registerPanel.hidden = false;
    if (loginForm) loginForm.style.display = 'none';
    if (registerForm) registerForm.style.display = '';
    const name = document.getElementById('reg-name');
    if (name) name.focus({ preventScroll: true });
  }
}

/**
 * Clear error and success messages (both panels).
 */
function clearAuthMessages() {
  ['auth-message', 'auth-message-register'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = '';
      el.className = 'auth-message';
    }
  });
}

/**
 * Show an error or success message in the active auth panel.
 */
function showAuthMessage(msg, isError = true) {
  const id = currentAuthTab === 'register' ? 'auth-message-register' : 'auth-message';
  const el = document.getElementById(id);
  if (!el) return;
  el.innerText = msg;
  el.className = `auth-message ${isError ? 'error' : 'success'}`;
}

/**
 * Small wrapper so UI feedback uses toasts when available.
 */
function notifyUser(message, type = 'success') {
  if (typeof showToast === 'function') {
    showToast(message, type);
  } else {
    alert(message);
  }
}

/**
 * Toggle password visibility (UI helper).
 */
function togglePasswordVisibility(inputId, button) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  input.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  if (button) button.classList.toggle('is-visible', show);
}

/**
 * Handle Login Form Submit
 */
async function handleLoginSubmit(event) {
  event.preventDefault();
  currentAuthTab = 'login';
  clearAuthMessages();

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showAuthMessage('Please enter your email and password.');
    return;
  }

  const submitBtn = document.getElementById('btn-login-submit');
  submitBtn.disabled = true;
  submitBtn.innerText = 'Signing in...';

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (data.success) {
      setAuthSession(data.token, data.user);
      if (typeof logActivity === 'function') {
        logActivity(`Welcome back, ${data.user.full_name}!`, 'confirm');
      }
      closeAuthModal();
      notifyUser(`Signed in as ${data.user.full_name}.`, 'success');
    } else {
      showAuthMessage(data.message || 'Login failed. Please check credentials.');
    }
  } catch {
    showAuthMessage('Network error connecting to backend API.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerText = 'Sign In';
  }
}

/**
 * Quick-fill a demo account and sign in.
 */
function fillDemoAccount(role) {
  switchAuthTab('login');

  const emailEl = document.getElementById('login-email');
  const passwordEl = document.getElementById('login-password');
  if (!emailEl || !passwordEl) return;

  if (role === 'admin') {
    emailEl.value = 'admin@transit.edu';
    passwordEl.value = 'password123';
  } else if (role === 'driver') {
    emailEl.value = 'driver.ram@transit.edu';
    passwordEl.value = 'password123';
  } else {
    emailEl.value = 'student@transit.edu';
    passwordEl.value = 'password123';
  }

  const form = document.getElementById('auth-login-form');
  if (form && typeof form.requestSubmit === 'function') {
    form.requestSubmit();
  }
}

/**
 * Handle Register Form Submit
 */
async function handleRegisterSubmit(event) {
  event.preventDefault();
  currentAuthTab = 'register';
  clearAuthMessages();

  const fullName = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const phone = document.getElementById('reg-phone').value.trim();
  const password = document.getElementById('reg-password').value;
  const confirmPassword = document.getElementById('reg-confirm-password').value;
  const studentId = document.getElementById('reg-student-id').value.trim();
  const rfidUid = document.getElementById('reg-rfid-uid').value.trim();
  const role = document.getElementById('reg-role').value;
  const terms = document.getElementById('reg-terms');

  if (!fullName || !email || !phone || !password) {
    showAuthMessage('Full name, email, phone, and password are required.');
    return;
  }

  if (password.length < 6) {
    showAuthMessage('Password must be at least 6 characters.');
    return;
  }
  if (password !== confirmPassword) {
    showAuthMessage('Passwords do not match.');
    return;
  }
  if (terms && !terms.checked) {
    showAuthMessage('Please agree to the Terms of Service and Privacy Policy.');
    return;
  }

  const submitBtn = document.getElementById('btn-register-submit');
  submitBtn.disabled = true;
  submitBtn.innerText = 'Creating account...';

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName,
        email,
        phone,
        password,
        studentId: studentId || null,
        rfidUid: rfidUid || null,
        role,
      }),
    });

    const data = await res.json();

    if (data.success) {
      setAuthSession(data.token, data.user);
      if (typeof logActivity === 'function') {
        logActivity(`New account registered for ${data.user.full_name}!`, 'confirm');
      }
      closeAuthModal();
      notifyUser(`Account created. Welcome, ${data.user.full_name}.`, 'success');
    } else {
      showAuthMessage(data.message || 'Registration failed.');
    }
  } catch {
    showAuthMessage('Network error connecting to backend API.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerText = 'Create Account';
  }
}

/**
 * Toggle the account dropdown in the header.
 */
function toggleUserMenu(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById('user-menu');
  if (menu) menu.classList.toggle('open');
}

/**
 * Notification center helpers.
 */
function pushNotification(text, type = '') {
  if (!text) return;

  notificationItems.unshift({
    text,
    type,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });

  if (notificationItems.length > 20) {
    notificationItems = notificationItems.slice(0, 20);
  }

  unreadNotifications += 1;
  updateNotificationBadge();
  renderNotifications();
}

function updateNotificationBadge() {
  const dot = document.getElementById('notification-dot');
  if (!dot) return;
  dot.hidden = unreadNotifications === 0;
  dot.textContent = unreadNotifications > 9 ? '9+' : String(unreadNotifications);
}

function renderNotifications() {
  const list = document.getElementById('notification-list');
  if (!list) return;

  if (!notificationItems.length) {
    list.innerHTML = '<p class="notification-empty">No notifications yet.</p>';
    return;
  }

  list.innerHTML = notificationItems
    .map(
      item => `
        <div class="notification-item ${escapeHtml(item.type || '')}">
          <strong>${escapeHtml(item.text)}</strong>
          <span>${escapeHtml(item.time)}</span>
        </div>`
    )
    .join('');
}

function toggleNotifications(event) {
  if (event) event.stopPropagation();
  const panel = document.getElementById('notification-panel');
  if (!panel) return;

  const willOpen = panel.hidden;
  panel.hidden = !willOpen;

  if (willOpen) {
    unreadNotifications = 0;
    updateNotificationBadge();
    renderNotifications();
  }
}

function clearNotifications() {
  notificationItems = [];
  unreadNotifications = 0;
  updateNotificationBadge();
  renderNotifications();
}

document.addEventListener('click', event => {
  const panel = document.getElementById('notification-panel');
  const wrap = event.target.closest('.notification-wrap');
  if (panel && !panel.hidden && !wrap) {
    panel.hidden = true;
  }
});

/**
 * Handle Logout
 */
function handleLogout() {
  const user = getCurrentUser();

  [
    'seat-modal',
    'college-fee-modal',
    'admin-user-modal',
    'admin-route-modal',
    'admin-route-details-modal',
    'wallet-bank-payment-modal',
  ].forEach(id => {
    const modal = document.getElementById(id);
    if (modal) modal.style.display = 'none';
  });

  clearAuthSession();
  switchAuthTab('login');

  if (typeof stopBusSimulation === 'function') {
    stopBusSimulation();
  }

  if (typeof logActivity === 'function') {
    logActivity(`${user ? user.full_name : 'User'} logged out.`);
  }
}

/**
 * Verify current session on page load.
 */
async function initAuth() {
  const token = getAuthToken();

  if (token) {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && data.user) {
        currentUser = data.user;
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data.user));
      } else {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        currentUser = null;
      }
    } catch {
      // Offline or network error: use the cached user if available.
      currentUser = getCurrentUser();
    }
  } else {
    currentUser = null;
  }

  updateAuthUI();
  if (!getCurrentUser()) {
    switchAuthTab('login');
  }
}

/**
 * Simple HTML escape helper
 */
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Close the account dropdown when clicking elsewhere.
document.addEventListener('click', event => {
  const menu = document.getElementById('user-menu');
  if (menu && !menu.contains(event.target)) {
    menu.classList.remove('open');
  }
});
