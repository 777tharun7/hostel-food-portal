const API_BASE = '/api';

function getToken() { return localStorage.getItem('hfp_token'); }
function getUser() {
  const raw = localStorage.getItem('hfp_user');
  return raw ? JSON.parse(raw) : null;
}
function setSession(token, user) {
  localStorage.setItem('hfp_token', token);
  localStorage.setItem('hfp_user', JSON.stringify(user));
}
function clearSession() {
  localStorage.removeItem('hfp_token');
  localStorage.removeItem('hfp_user');
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(API_BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

function requireRoleOrRedirect(role) {
  const user = getUser();
  if (!user || !getToken()) {
    window.location.href = '/index.html';
    return null;
  }
  if (user.role !== role) {
    window.location.href = `/${user.role}.html`;
    return null;
  }
  return user;
}

function logout() {
  clearSession();
  window.location.href = '/index.html';
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDateFormatted(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', weekday: 'short' });
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.style.display = 'none';
  });
  const target = document.getElementById(tabId);
  if (target) target.style.display = 'block';

  document.querySelectorAll('.nav-item').forEach(nav => {
    nav.classList.remove('active');
    if (nav.getAttribute('onclick')?.includes(tabId)) {
      nav.classList.add('active');
    }
  });
}

function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.classList.add('active');
}

function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.classList.remove('active');
}

// Dark Mode Switcher
function toggleDarkTheme() {
  const isDark = document.body.classList.toggle('dark-theme');
  localStorage.setItem('hostelmate_theme', isDark ? 'dark' : 'light');
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.innerHTML = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';
}

function applySavedTheme() {
  const saved = localStorage.getItem('hostelmate_theme');
  if (saved === 'dark') {
    document.body.classList.add('dark-theme');
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) btn.innerHTML = '☀️ Light Mode';
  }
}

// Header Notification Bell Center
async function toggleNotifDropdown() {
  const dd = document.getElementById('notif-dropdown');
  if (!dd) return;
  const isOpening = !dd.classList.contains('active');
  dd.classList.toggle('active');

  if (isOpening) {
    await loadHeaderNotifications();
    try {
      await api('/notifications/read-all', { method: 'PUT' });
      const badge = document.getElementById('header-notif-badge');
      if (badge) badge.style.display = 'none';
    } catch (e) {}
  }
}

async function loadHeaderNotifications() {
  try {
    const data = await api('/notifications');
    const badge = document.getElementById('header-notif-badge');
    const list = document.getElementById('notif-dropdown-list');
    if (!list) return;
    list.innerHTML = '';

    if (badge) {
      if (data.unread_count > 0) {
        badge.textContent = data.unread_count;
        badge.style.display = 'flex';
      } else {
        badge.style.display = 'none';
      }
    }

    if (!data.notifications || data.notifications.length === 0) {
      list.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px;">No notifications.</div>';
      return;
    }

    data.notifications.forEach(n => {
      const html = `
        <div class="notif-item ${n.is_read ? '' : 'unread'}">
          <div class="n-title">${n.title}</div>
          <div class="n-msg">${n.message}</div>
          <div class="n-time">${formatDateFormatted(n.created_at)}</div>
        </div>
      `;
      list.insertAdjacentHTML('beforeend', html);
    });

  } catch (err) {
    console.error('Error loading notifications:', err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  applySavedTheme();
});
