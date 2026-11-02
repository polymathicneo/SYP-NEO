/**
 * Authentication Module (Login, Registration & Session State)
 * Project: Smart Bus Transit & College Fee System
 */

const AUTH_TOKEN_KEY = 'transit_auth_token';
const AUTH_USER_KEY = 'transit_auth_user';

// State
let currentUser = null;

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
 * Clear auth session (Logout)
 */
function clearAuthSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  currentUser = null;
  updateAuthUI();
}

/**
 * Update the Top Navigation Bar with user status
 */
function updateAuthUI() {
  const user = getCurrentUser();
  const authContainer = document.getElementById('header-auth-section');
  if (!authContainer) return;

  if (user) {
    const roleBadgeClass = user.role === 'ADMIN' ? 'tag-admin' : user.role === 'DRIVER' ? 'tag-driver' : 'tag-student';
    authContainer.innerHTML = `
      <div class="user-profile-badge">
        <div class="user-avatar">👤</div>
        <div class="user-details">
          <span class="user-name">${escapeHtml(user.full_name)}</span>
          <span class="user-role ${roleBadgeClass}">${user.role}</span>
        </div>
        <button class="btn-logout" onclick="handleLogout()" title="Log Out">Log Out</button>
      </div>
    `;

    // Also update student profile and seats for this user
    if (typeof loadStudentProfile === 'function') {
      loadStudentProfile();
    }
  } else {
    authContainer.innerHTML = `
      <div class="auth-buttons">
        <button class="btn-login" onclick="openAuthModal('login')">🔑 Log In</button>
        <button class="btn-register" onclick="openAuthModal('register')">📝 Register</button>
      </div>
    `;
  }
}

/**
 * Open Login / Register Modal
 */
function openAuthModal(tab = 'login') {
  const modal = document.getElementById('auth-modal');
  if (!modal) return;
  modal.style.display = 'flex';
  switchAuthTab(tab);
  clearAuthMessages();
}

/**
 * Close Auth Modal
 */
function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.style.display = 'none';
  clearAuthMessages();
}

/**
 * Switch between Login and Register tabs
 */
function switchAuthTab(tab) {
  const tabLogin = document.getElementById('tab-btn-login');
  const tabRegister = document.getElementById('tab-btn-register');
  const formLogin = document.getElementById('auth-login-form');
  const formRegister = document.getElementById('auth-register-form');

  clearAuthMessages();

  if (tab === 'login') {
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    formLogin.style.display = 'block';
    formRegister.style.display = 'none';
  } else {
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    formRegister.style.display = 'block';
    formLogin.style.display = 'none';
  }
}

/**
 * Clear error and success messages
 */
function clearAuthMessages() {
  const msgEl = document.getElementById('auth-message');
  if (msgEl) {
    msgEl.innerHTML = '';
    msgEl.className = 'auth-message';
  }
}

/**
 * Show error or success message
 */
function showAuthMessage(msg, isError = true) {
  const msgEl = document.getElementById('auth-message');
  if (!msgEl) return;
  msgEl.innerText = msg;
  msgEl.className = `auth-message ${isError ? 'error' : 'success'}`;
}

/**
 * Handle Login Form Submit
 */
async function handleLoginSubmit(event) {
  event.preventDefault();
  clearAuthMessages();

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showAuthMessage('Please enter your email and password.');
    return;
  }

  const submitBtn = document.getElementById('btn-login-submit');
  submitBtn.disabled = true;
  submitBtn.innerText = 'Logging in...';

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
        logActivity(`🔑 Welcome back, ${data.user.full_name}! (Logged in)`, 'fee');
      }
      closeAuthModal();
    } else {
      showAuthMessage(data.message || 'Login failed. Please check credentials.');
    }
  } catch (err) {
    showAuthMessage('Network error connecting to backend API.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerText = 'Log In';
  }
}

/**
 * Quick Fill Demo Account
 */
function fillDemoAccount(role) {
  switchAuthTab('login');
  if (role === 'student') {
    document.getElementById('login-email').value = 'student@transit.edu';
    document.getElementById('login-password').value = 'password123';
  } else if (role === 'admin') {
    document.getElementById('login-email').value = 'admin@transit.edu';
    document.getElementById('login-password').value = 'password123';
  } else if (role === 'driver') {
    document.getElementById('login-email').value = 'driver.ram@transit.edu';
    document.getElementById('login-password').value = 'password123';
  }
}

/**
 * Handle Register Form Submit
 */
async function handleRegisterSubmit(event) {
  event.preventDefault();
  clearAuthMessages();

  const fullName = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const phone = document.getElementById('reg-phone').value.trim();
  const password = document.getElementById('reg-password').value;
  const studentId = document.getElementById('reg-student-id').value.trim();
  const rfidUid = document.getElementById('reg-rfid-uid').value.trim();
  const role = document.getElementById('reg-role').value;

  if (!fullName || !email || !phone || !password) {
    showAuthMessage('Full name, email, phone, and password are required.');
    return;
  }

  if (password.length < 6) {
    showAuthMessage('Password must be at least 6 characters.');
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
        logActivity(`🎉 New account registered for ${data.user.full_name}!`, 'confirm');
      }
      closeAuthModal();
      alert(`Account created successfully! Welcome, ${data.user.full_name}.`);
    } else {
      showAuthMessage(data.message || 'Registration failed.');
    }
  } catch (err) {
    showAuthMessage('Network error connecting to backend API.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerText = 'Register Account';
  }
}

/**
 * Handle Logout
 */
function handleLogout() {
  const user = getCurrentUser();
  clearAuthSession();
  if (typeof logActivity === 'function') {
    logActivity(`🚪 ${user ? user.full_name : 'User'} logged out.`);
  }
  // Reload profile with default guest view
  if (typeof loadStudentProfile === 'function') {
    loadStudentProfile();
  }
}

/**
 * Verify current session on page load
 */
async function initAuth() {
  const token = getAuthToken();
  if (token) {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success && data.user) {
        currentUser = data.user;
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data.user));
      } else {
        clearAuthSession();
      }
    } catch {
      // Offline or network error: use cached user if available
    }
  } else {
    // Auto-login default demo student so the app is immediately active on first load
    currentUser = {
      id: 3,
      full_name: 'Shubham Sedai',
      email: 'student@transit.edu',
      phone: '+9779800000003',
      role: 'PASSENGER',
      student_id: 'NP05CP4A250062',
      rfid_uid: 'E2806894',
    };
  }
  updateAuthUI();
}

/**
 * Simple HTML escape helper
 */
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

