const express = require('express');
const { db, createNotification } = require('../db');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function generatePassCode() {
  return 'HM-PASS-' + Math.floor(1000 + Math.random() * 9000);
}

// Student creates an outing/leave request -> starts as pending_parent
router.post('/', requireRole('student'), (req, res) => {
  const { reason, from_date, to_date, leave_type, return_time } = req.body;
  if (!reason || !from_date || !to_date) {
    return res.status(400).json({ error: 'reason, from_date, to_date required' });
  }

  const info = db.prepare(`
    INSERT INTO leave_requests (student_id, leave_type, reason, from_date, to_date, return_time, status)
    VALUES (?, ?, ?, ?, ?, ?, 'pending_parent')
  `).run(req.user.id, leave_type || 'Outing', reason, from_date, to_date, return_time || '9:00 PM');

  // Log activity
  db.prepare(`
    INSERT INTO activity_logs (user_id, student_id, description, type)
    VALUES (?, ?, ?, 'leave')
  `).run(req.user.id, req.user.id, `Submitted ${leave_type || 'Outing'} request (${from_date} to ${to_date})`);

  // Notify parent
  const student = db.prepare('SELECT parent_id FROM students WHERE user_id = ?').get(req.user.id);
  if (student && student.parent_id) {
    createNotification(
      student.parent_id,
      'New Leave Request Awaiting Approval',
      `${req.user.name} submitted a ${leave_type || 'Outing'} request for ${from_date}.`,
      'info'
    );
  }

  res.status(201).json({ message: 'Request submitted to parent for approval', id: info.lastInsertRowid });
});

// Student views their own requests & digital gate pass
router.get('/my', requireRole('student'), (req, res) => {
  const rows = db.prepare(`
    SELECT lr.*, gp.pass_code, gp.status as pass_status
    FROM leave_requests lr
    LEFT JOIN gate_passes gp ON gp.leave_id = lr.id
    WHERE lr.student_id = ?
    ORDER BY lr.created_at DESC
  `).all(req.user.id);
  res.json({ requests: rows });
});

// Parent views requests from their children awaiting their decision
router.get('/pending-parent', requireRole('parent'), (req, res) => {
  const rows = db.prepare(`
    SELECT lr.*, u.name as student_name, st.room_no, st.branch
    FROM leave_requests lr
    JOIN students st ON st.user_id = lr.student_id
    JOIN users u ON u.id = lr.student_id
    WHERE st.parent_id = ? AND lr.status = 'pending_parent'
    ORDER BY lr.created_at DESC
  `).all(req.user.id);
  res.json({ requests: rows });
});

// Parent approves or rejects
router.post('/:id/parent-decision', requireRole('parent'), (req, res) => {
  const { approve } = req.body;
  const id = req.params.id;

  const request = db.prepare(`
    SELECT lr.*, s.parent_id, u.name as student_name
    FROM leave_requests lr
    JOIN students s ON s.user_id = lr.student_id
    JOIN users u ON u.id = lr.student_id
    WHERE lr.id = ?
  `).get(id);

  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.parent_id !== req.user.id) return res.status(403).json({ error: 'Not your child\'s request' });
  if (request.status !== 'pending_parent') return res.status(400).json({ error: 'Request already decided by parent' });

  const newStatus = approve ? 'pending_warden' : 'rejected_by_parent';
  db.prepare(
    "UPDATE leave_requests SET status = ?, parent_decided_at = datetime('now') WHERE id = ?"
  ).run(newStatus, id);

  // Notifications
  if (approve) {
    createNotification(
      request.student_id,
      'Parent Approved Leave Request',
      `Your parent approved your ${request.leave_type || 'Outing'} request. Forwarded to Warden for final approval.`,
      'info'
    );

    const warden = db.prepare("SELECT id FROM users WHERE role = 'warden' LIMIT 1").get();
    if (warden) {
      createNotification(
        warden.id,
        'Leave Request Pending Approval',
        `${request.student_name}'s leave request was approved by parent and awaits your decision.`,
        'warning'
      );
    }
  } else {
    createNotification(
      request.student_id,
      'Leave Request Rejected by Parent',
      `Your parent declined your ${request.leave_type || 'Outing'} request.`,
      'danger'
    );
  }

  res.json({ message: approve ? 'Approved, forwarded to warden' : 'Rejected' });
});

// Warden views requests approved by parent
router.get('/pending-warden', requireRole('warden'), (req, res) => {
  const rows = db.prepare(`
    SELECT lr.*, u.name as student_name, st.room_no, st.branch
    FROM leave_requests lr
    JOIN users u ON u.id = lr.student_id
    JOIN students st ON st.user_id = lr.student_id
    WHERE lr.status = 'pending_warden'
    ORDER BY lr.created_at DESC
  `).all();
  res.json({ requests: rows });
});

// Warden gives final approval or rejection & generates Digital Gate Pass
router.post('/:id/warden-decision', requireRole('warden'), (req, res) => {
  const { approve } = req.body;
  const id = req.params.id;

  const request = db.prepare(`
    SELECT lr.*, u.name as student_name 
    FROM leave_requests lr
    JOIN users u ON u.id = lr.student_id
    WHERE lr.id = ?
  `).get(id);

  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.status !== 'pending_warden') return res.status(400).json({ error: 'Request not awaiting warden decision' });

  const newStatus = approve ? 'approved' : 'rejected_by_warden';
  db.prepare(
    "UPDATE leave_requests SET status = ?, warden_decided_at = datetime('now') WHERE id = ?"
  ).run(newStatus, id);

  if (approve) {
    const passCode = generatePassCode();
    db.prepare(`
      INSERT INTO gate_passes (leave_id, student_id, pass_code, status)
      VALUES (?, ?, ?, 'issued')
    `).run(id, request.student_id, passCode);

    createNotification(
      request.student_id,
      'Leave Request Approved!',
      `Your ${request.leave_type || 'Outing'} request has been approved. Gate pass ${passCode} issued.`,
      'success'
    );
  } else {
    createNotification(
      request.student_id,
      'Leave Request Rejected by Warden',
      `Your ${request.leave_type || 'Outing'} request was rejected by Warden.`,
      'danger'
    );
  }

  res.json({ message: approve ? 'Final approval granted & Gate pass generated' : 'Rejected by warden' });
});

// Warden views students currently out
router.get('/currently-out', requireRole('warden'), (req, res) => {
  const today = todayStr();
  const rows = db.prepare(`
    SELECT lr.*, u.name as student_name, u.phone, st.room_no, st.branch,
           gp.pass_code, gp.status as pass_status, gp.exit_time
    FROM leave_requests lr
    JOIN users u ON u.id = lr.student_id
    JOIN students st ON st.user_id = lr.student_id
    LEFT JOIN gate_passes gp ON gp.leave_id = lr.id
    WHERE lr.status = 'approved' AND ? BETWEEN lr.from_date AND lr.to_date
    ORDER BY lr.return_time ASC
  `).all(today);
  res.json({ students_out: rows });
});

module.exports = router;
