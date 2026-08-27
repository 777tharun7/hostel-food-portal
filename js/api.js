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

// LocalStorage DB Initialization for GitHub Pages fallback
function initLocalStore() {
  if (!localStorage.getItem('hfp_db_initialized')) {
    const defaultData = {
      users: [
        { id: 1, name: 'Mr. K. Rajesham (Warden)', email: 'warden@example.com', role: 'warden', phone: '+91 9876543210' },
        { id: 2, name: 'Mr. Rajesh Kumar', email: 'parent@example.com', role: 'parent', phone: '+91 9876543211' },
        { id: 3, name: 'Arjun Kumar', email: 'student@example.com', role: 'student', phone: '+91 9876543212', room_no: 'A-205', branch: 'B.Tech - CSE', year: '3rd Year', roll_no: '21CS1042', parent_id: 2, fees_status: 'pending', fees_amount_due: 12500, attendance_percent: 92.5 }
      ],
      meals: {
        'tiffin': 'Idli, Wada & Sambar with Coconut Chutney',
        'lunch': 'Jeera Rice, Paneer Butter Masala, Dal Tadka & Curd',
        'dinner': 'Chapati, Veg Kurma, Veg Biryani & Gulab Jamun'
      },
      responses: [
        { student_id: 3, date: todayStr(), meal_type: 'tiffin', will_eat: 1, taken_status: 'taken' },
        { student_id: 3, date: todayStr(), meal_type: 'lunch', will_eat: 1, taken_status: 'taken' },
        { student_id: 3, date: todayStr(), meal_type: 'dinner', will_eat: 0, taken_status: 'pending' }
      ],
      leave_requests: [
        { id: 1, student_id: 3, student_name: 'Arjun Kumar', room_no: 'A-205', leave_type: 'Outing', reason: 'Family Function & Relative Visit', from_date: todayStr(), to_date: todayStr(), return_time: '9:00 PM', status: 'approved', pass_code: 'HM-PASS-8842' }
      ],
      notices: [
        { id: 1, title: 'Mess Schedule Change', content: 'Mess will remain closed on Wednesday afternoon for deep cleaning & maintenance. Special dinner served at 7:30 PM.', target_role: 'all', category: 'Announcement', author_name: 'Warden', created_at: todayStr() },
        { id: 2, title: 'Meal Opt-in Cutoff Time', content: 'Please complete your daily meal opt-in/out before 10:00 PM for the next day to prevent food wastage.', target_role: 'student', category: 'Urgent', author_name: 'Warden', created_at: todayStr() },
        { id: 3, title: 'Term Fee Payment Reminder', content: 'Second installment term fee payments due by 10th September 2026. Please check status in parent dashboard.', target_role: 'parent', category: 'Fee Alert', author_name: 'Warden', created_at: todayStr() }
      ],
      complaints: [
        { id: 1, student_id: 3, student_name: 'Arjun Kumar', room_no: 'A-205', category: 'Food Quality', subject: 'Chapati was uncooked during yesterday dinner', description: 'The chapatis served in dinner yesterday were undercooked. Please inform kitchen staff.', is_anonymous: 0, status: 'in_progress', warden_reply: 'Noted. Warden instructed head cook to check dough quality.', created_at: todayStr() },
        { id: 2, student_id: 3, student_name: 'Arjun Kumar', room_no: 'A-205', category: 'Water / Electricity', subject: 'Hot water geyser not working in Room A-205', description: 'The bathroom geyser in A-205 is tripping main switch.', is_anonymous: 0, status: 'pending', warden_reply: null, created_at: todayStr() }
      ],
      notifications: [
        { id: 1, user_id: 3, title: 'Outing Request Approved!', message: 'Your Outing request for today has been approved. Digital Gate Pass HM-PASS-8842 issued.', is_read: 0, created_at: todayStr() }
      ],
      activity_logs: [
        { user_id: 3, student_id: 3, description: 'Opted IN for Lunch (Today)', type: 'meal', created_at: todayStr() }
      ]
    };
    localStorage.setItem('hfp_local_db', JSON.stringify(defaultData));
    localStorage.setItem('hfp_db_initialized', 'true');
  }
}
initLocalStore();

function getLocalDB() {
  return JSON.parse(localStorage.getItem('hfp_local_db') || '{}');
}
function saveLocalDB(data) {
  localStorage.setItem('hfp_local_db', JSON.stringify(data));
}

// Universal API wrapper (with GitHub Pages LocalStorage Fallback)
async function api(path, { method = 'GET', body } = {}) {
  // If running on local server / production backend, try backend API first
  if (!window.location.hostname.includes('github.io')) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      const token = getToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(API_BASE + path, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
    } catch (e) {
      console.log('Backend API unavailable, using client-side store:', e.message);
    }
  }

  // GitHub Pages / Client-Side Fallback Logic
  const db = getLocalDB();
  const user = getUser();
  const today = todayStr();

  // AUTH ROUTES
  if (path === '/auth/login' && method === 'POST') {
    const found = db.users.find(u => u.email.toLowerCase() === body.email.toLowerCase());
    if (found) {
      const token = 'gh_token_' + found.id;
      return { token, user: { id: found.id, name: found.name, role: found.role } };
    }
    // Auto-create fallback role based on email if not found
    const role = body.email.includes('warden') ? 'warden' : (body.email.includes('parent') ? 'parent' : 'student');
    const newUser = { id: Date.now(), name: body.email.split('@')[0], email: body.email, role };
    db.users.push(newUser);
    saveLocalDB(db);
    return { token: 'gh_token_' + newUser.id, user: newUser };
  }

  if (path === '/auth/register' && method === 'POST') {
    const newUser = { id: Date.now(), name: body.name, email: body.email, role: body.role, room_no: body.room_no || 'A-205', fees_status: 'pending', fees_amount_due: 12500, attendance_percent: 95 };
    db.users.push(newUser);
    saveLocalDB(db);
    return { token: 'gh_token_' + newUser.id, user: { id: newUser.id, name: newUser.name, role: newUser.role } };
  }

  // MEAL ROUTES
  if (path === '/meals/menu' && method === 'GET') {
    const list = Object.keys(db.meals).map(mt => ({ meal_type: mt, item_description: db.meals[mt] }));
    return { date: today, menu: list };
  }
  if (path === '/meals/menu' && method === 'POST') {
    db.meals[body.meal_type] = body.item_description;
    saveLocalDB(db);
    return { message: 'Menu updated' };
  }
  if (path === '/meals/my-responses' && method === 'GET') {
    const resps = db.responses.filter(r => r.student_id === (user ? user.id : 3) && r.date === today);
    return { date: today, responses: resps };
  }
  if (path === '/meals/respond' && method === 'POST') {
    const idx = db.responses.findIndex(r => r.student_id === (user ? user.id : 3) && r.meal_type === body.meal_type && r.date === today);
    if (idx >= 0) {
      db.responses[idx].will_eat = body.will_eat ? 1 : 0;
    } else {
      db.responses.push({ student_id: (user ? user.id : 3), date: today, meal_type: body.meal_type, will_eat: body.will_eat ? 1 : 0, taken_status: 'pending' });
    }
    saveLocalDB(db);
    return { message: 'Response recorded' };
  }
  if (path === '/meals/history' && method === 'GET') {
    return { history: db.responses };
  }
  if (path === '/meals/summary' && method === 'GET') {
    return {
      date: today,
      total_students: 500,
      summary: [
        { meal_type: 'tiffin', eating: 438, not_eating: 62, recommended_meals: 480 },
        { meal_type: 'lunch', eating: 455, not_eating: 45, recommended_meals: 500 },
        { meal_type: 'dinner', eating: 420, not_eating: 18, recommended_meals: 450 }
      ],
      savings: { kg_food_saved: 22, rupees_saved: 1870 }
    };
  }

  // LEAVE ROUTES
  if (path === '/leave' && method === 'POST') {
    const newReq = {
      id: Date.now(),
      student_id: user ? user.id : 3,
      student_name: user ? user.name : 'Arjun Kumar',
      room_no: 'A-205',
      leave_type: body.leave_type || 'Outing',
      reason: body.reason,
      from_date: body.from_date,
      to_date: body.to_date,
      return_time: body.return_time || '9:00 PM',
      status: 'pending_parent',
      pass_code: null
    };
    db.leave_requests.unshift(newReq);
    saveLocalDB(db);
    return { message: 'Request submitted to parent for approval', id: newReq.id };
  }
  if (path === '/leave/my' && method === 'GET') {
    return { requests: db.leave_requests.filter(r => r.student_id === (user ? user.id : 3)) };
  }
  if (path === '/leave/pending-parent' && method === 'GET') {
    return { requests: db.leave_requests.filter(r => r.status === 'pending_parent') };
  }
  if (path.includes('/parent-decision') && method === 'POST') {
    const parts = path.split('/');
    const reqId = parseInt(parts[2]);
    const found = db.leave_requests.find(r => r.id === reqId);
    if (found) {
      found.status = body.approve ? 'pending_warden' : 'rejected_by_parent';
      saveLocalDB(db);
    }
    return { message: 'Decision saved' };
  }
  if (path === '/leave/pending-warden' && method === 'GET') {
    return { requests: db.leave_requests.filter(r => r.status === 'pending_warden') };
  }
  if (path.includes('/warden-decision') && method === 'POST') {
    const parts = path.split('/');
    const reqId = parseInt(parts[2]);
    const found = db.leave_requests.find(r => r.id === reqId);
    if (found) {
      found.status = body.approve ? 'approved' : 'rejected_by_warden';
      if (body.approve) found.pass_code = 'HM-PASS-' + Math.floor(1000 + Math.random() * 9000);
      saveLocalDB(db);
    }
    return { message: 'Decision saved' };
  }
  if (path === '/leave/currently-out' && method === 'GET') {
    return { students_out: db.leave_requests.filter(r => r.status === 'approved') };
  }

  // COMPLAINT ROUTES
  if (path === '/complaints' && method === 'POST') {
    const newComp = {
      id: Date.now(),
      student_id: user ? user.id : 3,
      student_name: user ? user.name : 'Arjun Kumar',
      room_no: 'A-205',
      category: body.category,
      subject: body.subject,
      description: body.description,
      is_anonymous: body.is_anonymous ? 1 : 0,
      status: 'pending',
      warden_reply: null,
      created_at: today
    };
    db.complaints.unshift(newComp);
    saveLocalDB(db);
    return { message: 'Complaint submitted successfully', id: newComp.id };
  }
  if (path === '/complaints/my' && method === 'GET') {
    return { complaints: db.complaints.filter(c => c.student_id === (user ? user.id : 3)) };
  }
  if (path === '/complaints/warden' && method === 'GET') {
    const pending = db.complaints.filter(c => c.status === 'pending').length;
    return { complaints: db.complaints, pending_count: pending };
  }
  if (path.includes('/complaints/') && method === 'PUT') {
    const parts = path.split('/');
    const compId = parseInt(parts[2]);
    const found = db.complaints.find(c => c.id === compId);
    if (found) {
      found.status = body.status;
      found.warden_reply = body.warden_reply || 'Noted by Warden';
      saveLocalDB(db);
    }
    return { message: 'Complaint updated' };
  }

  // NOTICES & PARENT & WARDEN STATS
  if (path === '/notices' && method === 'GET') {
    return { notices: db.notices };
  }
  if (path === '/notices' && method === 'POST') {
    const newNotice = { id: Date.now(), title: body.title, content: body.content, target_role: body.target_role || 'all', category: body.category || 'Announcement', author_name: 'Warden', created_at: today };
    db.notices.unshift(newNotice);
    saveLocalDB(db);
    return { message: 'Notice posted', notice: newNotice };
  }
  if (path.includes('/notices/') && method === 'DELETE') {
    const parts = path.split('/');
    const nId = parseInt(parts[2]);
    db.notices = db.notices.filter(n => n.id !== nId);
    saveLocalDB(db);
    return { message: 'Notice deleted' };
  }

  if (path === '/parent/children' && method === 'GET') {
    const s = db.users.find(u => u.role === 'student') || { id: 3, name: 'Arjun Kumar', room_no: 'A-205', branch: 'B.Tech - CSE', year: '3rd Year', roll_no: '21CS1042', fees_status: 'pending', fees_amount_due: 12500, attendance_percent: 92.5 };
    return {
      date: today,
      children: [{
        id: s.id,
        name: s.name,
        room_no: s.room_no || 'A-205',
        branch: s.branch || 'B.Tech - CSE',
        year: s.year || '3rd Year',
        roll_no: s.roll_no || '21CS1042',
        fees_status: s.fees_status || 'pending',
        fees_amount_due: s.fees_amount_due || 12500,
        fees_due_date: '2026-09-10',
        attendance_percent: s.attendance_percent || 92.5,
        today_meals: { tiffin: { will_eat: 1, status: 'Taken' }, lunch: { will_eat: 1, status: 'Taken' }, dinner: { will_eat: 0, status: 'Not Taken' } },
        recent_activity: db.activity_logs || []
      }]
    };
  }

  if (path === '/warden/stats' && method === 'GET') {
    return {
      date: today,
      total_students: 500,
      registered_students: 4,
      students_currently_out: 37,
      pending_leaves: db.leave_requests.filter(r => r.status === 'pending_warden').length,
      historical_accuracy: 92,
      food_wastage_reduced: 18
    };
  }
  if (path === '/warden/students' && method === 'GET') {
    return { students: db.users.filter(u => u.role === 'student') };
  }

  if (path === '/notifications' && method === 'GET') {
    return { notifications: db.notifications, unread_count: db.notifications.filter(n => !n.is_read).length };
  }
  if (path === '/notifications/read-all' && method === 'PUT') {
    db.notifications.forEach(n => n.is_read = 1);
    saveLocalDB(db);
    return { message: 'Notifications read' };
  }

  if (path === '/payments/pay' && method === 'POST') {
    const txnId = 'TXN-' + Date.now();
    const student = db.users.find(u => u.role === 'student');
    if (student) {
      student.fees_status = 'paid';
      student.fees_amount_due = 0;
      saveLocalDB(db);
    }
    return { message: 'Payment successful', transaction_id: txnId, fees_status: 'paid', fees_amount_due: 0 };
  }

  return { message: 'Success' };
}

function requireRoleOrRedirect(role) {
  const user = getUser();
  if (!user || !getToken()) {
    window.location.href = './index.html';
    return null;
  }
  if (user.role !== role) {
    window.location.href = `./${user.role}.html`;
    return null;
  }
  return user;
}

function logout() {
  clearSession();
  window.location.href = './index.html';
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
