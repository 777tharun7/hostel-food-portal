const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const db = new Database(path.join(__dirname, 'hostel.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ---------- SCHEMA ----------
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('student','parent','warden')),
  phone TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS students (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  parent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  room_no TEXT DEFAULT 'A-205',
  branch TEXT DEFAULT 'B.Tech - CSE',
  year TEXT DEFAULT '3rd Year',
  roll_no TEXT DEFAULT '21CS1042',
  fees_status TEXT DEFAULT 'pending' CHECK(fees_status IN ('paid','pending','overdue')),
  fees_amount_due REAL DEFAULT 12500,
  fees_due_date TEXT DEFAULT '2026-09-10',
  attendance_percent REAL DEFAULT 92.5
);

CREATE TABLE IF NOT EXISTS menu (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  meal_type TEXT NOT NULL CHECK(meal_type IN ('tiffin','lunch','dinner')),
  item_description TEXT NOT NULL,
  posted_by INTEGER REFERENCES users(id),
  UNIQUE(date, meal_type)
);

CREATE TABLE IF NOT EXISTS meal_responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  meal_type TEXT NOT NULL CHECK(meal_type IN ('tiffin','lunch','dinner')),
  will_eat INTEGER NOT NULL CHECK(will_eat IN (0,1)),
  taken_status TEXT DEFAULT 'pending' CHECK(taken_status IN ('pending','taken','missed')),
  responded_at TEXT DEFAULT (datetime('now')),
  UNIQUE(student_id, date, meal_type)
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leave_type TEXT DEFAULT 'Outing' CHECK(leave_type IN ('Outing','Home Leave','Medical Leave','Emergency')),
  reason TEXT NOT NULL,
  from_date TEXT NOT NULL,
  to_date TEXT NOT NULL,
  return_time TEXT DEFAULT '9:00 PM',
  status TEXT NOT NULL DEFAULT 'pending_parent'
    CHECK(status IN ('pending_parent','pending_warden','approved','rejected_by_parent','rejected_by_warden')),
  parent_decided_at TEXT,
  warden_decided_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  target_role TEXT DEFAULT 'all' CHECK(target_role IN ('all','student','parent','warden')),
  category TEXT DEFAULT 'Announcement',
  posted_by INTEGER REFERENCES users(id),
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  student_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK(category IN ('Food Quality','Hostel Maintenance','Hygiene & Cleaning','Water / Electricity','Roommate & Noise','Other')),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  is_anonymous INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending' CHECK(status IN ('pending','in_progress','resolved')),
  warden_reply TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  is_read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS gate_passes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  leave_id INTEGER NOT NULL REFERENCES leave_requests(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pass_code TEXT UNIQUE NOT NULL,
  status TEXT DEFAULT 'issued' CHECK(status IN ('issued','checked_out','checked_in')),
  exit_time TEXT,
  entry_time TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fee_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  payment_method TEXT NOT NULL,
  transaction_id TEXT UNIQUE NOT NULL,
  paid_at TEXT DEFAULT (datetime('now'))
);
`);

// Helper to create notification
function createNotification(userId, title, message, type = 'info') {
  try {
    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, ?, ?, ?)
    `).run(userId, title, message, type);
  } catch (e) {
    console.error('Notification error:', e.message);
  }
}

// ---------- SEED DATA ----------
function seedDatabase() {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount > 0) return;

  const pwdHash = bcrypt.hashSync('password123', 10);
  const today = new Date().toISOString().split('T')[0];

  // 1. Create Users
  const wardenStmt = db.prepare(`INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, 'warden', ?)`);
  const wardenRes = wardenStmt.run('Mr. K. Rajesham (Warden)', 'warden@example.com', pwdHash, '+91 9876543210');
  const wardenId = wardenRes.lastInsertRowid;

  const parentStmt = db.prepare(`INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, 'parent', ?)`);
  const parentRes = parentStmt.run('Mr. Rajesh Kumar', 'parent@example.com', pwdHash, '+91 9876543211');
  const parentId = parentRes.lastInsertRowid;

  const studentStmt = db.prepare(`INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, 'student', ?)`);
  const s1 = studentStmt.run('Arjun Kumar', 'student@example.com', pwdHash, '+91 9876543212');
  const s1Id = s1.lastInsertRowid;

  const s2 = studentStmt.run('Rohit Sharma', 'rohit@example.com', pwdHash, '+91 9876543213');
  const s2Id = s2.lastInsertRowid;

  const s3 = studentStmt.run('Karan Verma', 'karan@example.com', pwdHash, '+91 9876543214');
  const s3Id = s3.lastInsertRowid;

  const s4 = studentStmt.run('Vivek Singh', 'vivek@example.com', pwdHash, '+91 9876543215');
  const s4Id = s4.lastInsertRowid;

  // 2. Create Student details
  const studentDetailStmt = db.prepare(`INSERT INTO students (user_id, parent_id, room_no, branch, year, roll_no, fees_status, fees_amount_due, fees_due_date, attendance_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  studentDetailStmt.run(s1Id, parentId, 'A-205', 'B.Tech - CSE', '3rd Year', '21CS1042', 'pending', 12500, '2026-09-10', 92.5);
  studentDetailStmt.run(s2Id, parentId, 'A-101', 'B.Tech - ECE', '2nd Year', '22EC1012', 'paid', 0, '2026-09-10', 96.0);
  studentDetailStmt.run(s3Id, null, 'B-112', 'B.Tech - ME', '4th Year', '20ME1088', 'overdue', 15000, '2026-08-15', 88.0);
  studentDetailStmt.run(s4Id, null, 'B-301', 'B.Tech - IT', '3rd Year', '21IT1024', 'paid', 0, '2026-09-10', 94.2);

  // 3. Menu items
  const menuStmt = db.prepare(`INSERT OR REPLACE INTO menu (date, meal_type, item_description, posted_by) VALUES (?, ?, ?, ?)`);
  menuStmt.run(today, 'tiffin', 'Idli, Wada & Sambar with Coconut Chutney', wardenId);
  menuStmt.run(today, 'lunch', 'Jeera Rice, Paneer Butter Masala, Dal Tadka & Curd', wardenId);
  menuStmt.run(today, 'dinner', 'Chapati, Veg Kurma, Veg Biryani & Gulab Jamun', wardenId);

  // 4. Meal responses for today
  const mealRespStmt = db.prepare(`INSERT OR REPLACE INTO meal_responses (student_id, date, meal_type, will_eat, taken_status) VALUES (?, ?, ?, ?, ?)`);
  mealRespStmt.run(s1Id, today, 'tiffin', 1, 'taken');
  mealRespStmt.run(s1Id, today, 'lunch', 1, 'taken');
  mealRespStmt.run(s1Id, today, 'dinner', 0, 'pending');

  mealRespStmt.run(s2Id, today, 'tiffin', 1, 'taken');
  mealRespStmt.run(s2Id, today, 'lunch', 1, 'taken');
  mealRespStmt.run(s2Id, today, 'dinner', 1, 'pending');

  mealRespStmt.run(s3Id, today, 'tiffin', 0, 'missed');
  mealRespStmt.run(s3Id, today, 'lunch', 1, 'taken');
  mealRespStmt.run(s3Id, today, 'dinner', 1, 'pending');

  mealRespStmt.run(s4Id, today, 'tiffin', 1, 'taken');
  mealRespStmt.run(s4Id, today, 'lunch', 0, 'pending');
  mealRespStmt.run(s4Id, today, 'dinner', 1, 'pending');

  // 5. Leave requests
  const leaveStmt = db.prepare(`INSERT INTO leave_requests (student_id, leave_type, reason, from_date, to_date, return_time, status) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const l1 = leaveStmt.run(s1Id, 'Outing', 'Family Function & Relative Visit', today, today, '9:00 PM', 'approved');
  const l2 = leaveStmt.run(s2Id, 'Outing', 'Project Study at City Library', today, today, '8:00 PM', 'pending_warden');
  leaveStmt.run(s3Id, 'Medical Leave', 'Doctor Consultation & Health Checkup', today, '2026-08-30', '7:00 PM', 'approved');

  // Gate pass for approved leave
  const gatePassStmt = db.prepare(`INSERT INTO gate_passes (leave_id, student_id, pass_code, status) VALUES (?, ?, ?, ?)`);
  gatePassStmt.run(l1.lastInsertRowid, s1Id, 'HM-PASS-8842', 'issued');

  // 6. Notices
  const noticeStmt = db.prepare(`INSERT INTO notices (title, content, target_role, category, posted_by) VALUES (?, ?, ?, ?, ?)`);
  noticeStmt.run('Mess Schedule Change', 'Mess will remain closed on Wednesday afternoon for deep cleaning & maintenance. Special dinner served at 7:30 PM.', 'all', 'Announcement', wardenId);
  noticeStmt.run('Meal Opt-in Cutoff Time', 'Please complete your daily meal opt-in/out before 10:00 PM for the next day to prevent food wastage.', 'student', 'Urgent', wardenId);
  noticeStmt.run('Term Fee Payment Reminder', 'Second installment term fee payments due by 10th September 2026. Please check status in parent dashboard.', 'parent', 'Fee Alert', wardenId);

  // 7. Complaints
  const compStmt = db.prepare(`INSERT INTO complaints (student_id, category, subject, description, is_anonymous, status, warden_reply) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  compStmt.run(s1Id, 'Food Quality', 'Chapati was uncooked during yesterday dinner', 'The chapatis served in dinner yesterday were undercooked. Please inform the kitchen staff.', 0, 'in_progress', 'Noted. Warden instructed the head cook to check dough quality and baking time.');
  compStmt.run(s1Id, 'Water / Electricity', 'Hot water geyser not working in Room A-205 bathroom', 'The bathroom geyser in A-205 is tripping the main switch whenever turned on.', 0, 'pending', null);

  // 8. Notifications
  createNotification(s1Id, 'Outing Request Approved', 'Your Outing request for 27 May 2026 has been approved by Warden. Digital QR pass generated.', 'success');
  createNotification(parentId, 'Outing Request Forwarded', 'Arjun Kumar submitted an outing request for your approval.', 'info');
  createNotification(wardenId, 'New Complaint Received', 'Arjun Kumar filed a complaint regarding Water / Electricity.', 'warning');
}

try {
  seedDatabase();
} catch (e) {
  console.log('Seed warning:', e.message);
}

module.exports = { db, createNotification };
