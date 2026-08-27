const express = require('express');
const router = express.Router();
const { db, createNotification } = require('../db');
const { authRequired, requireRole } = require('../middleware/auth');

router.use(authRequired);

// POST /api/complaints - Student submits a complaint
router.post('/', requireRole('student'), (req, res) => {
  const { category, subject, description, is_anonymous } = req.body;

  if (!category || !subject || !description) {
    return res.status(400).json({ error: 'Category, subject, and description are required' });
  }

  try {
    const stmt = db.prepare(`
      INSERT INTO complaints (student_id, category, subject, description, is_anonymous, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `);
    const info = stmt.run(req.user.id, category, subject, description, is_anonymous ? 1 : 0);

    // Log activity
    db.prepare(`
      INSERT INTO activity_logs (user_id, student_id, description, type)
      VALUES (?, ?, ?, 'complaint')
    `).run(req.user.id, req.user.id, `Submitted complaint regarding ${category}`);

    // Notify warden
    const warden = db.prepare("SELECT id FROM users WHERE role = 'warden' LIMIT 1").get();
    if (warden) {
      createNotification(
        warden.id,
        `New Complaint: ${category}`,
        `${is_anonymous ? 'An anonymous student' : req.user.name} reported: ${subject}`,
        'warning'
      );
    }

    res.status(201).json({ message: 'Complaint submitted successfully', id: info.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/complaints/my - Student views their submitted complaints
router.get('/my', requireRole('student'), (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT * FROM complaints 
      WHERE student_id = ? 
      ORDER BY id DESC
    `).all(req.user.id);
    res.json({ complaints: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/complaints/warden - Warden views all complaints
router.get('/warden', requireRole('warden'), (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT c.*, 
             CASE WHEN c.is_anonymous = 1 THEN 'Anonymous Student' ELSE u.name END as student_name,
             CASE WHEN c.is_anonymous = 1 THEN 'Hidden' ELSE st.room_no END as room_no
      FROM complaints c
      JOIN users u ON u.id = c.student_id
      LEFT JOIN students st ON st.user_id = c.student_id
      ORDER BY 
        CASE WHEN c.status = 'pending' THEN 1 WHEN c.status = 'in_progress' THEN 2 ELSE 3 END,
        c.id DESC
    `).all();

    const pendingCount = rows.filter(r => r.status === 'pending').length;
    res.json({ complaints: rows, pending_count: pendingCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/complaints/:id/reply - Warden updates status and adds warden reply
router.put('/:id/reply', requireRole('warden'), (req, res) => {
  const { status, warden_reply } = req.body;
  const id = req.params.id;

  if (!status) {
    return res.status(400).json({ error: 'Status is required' });
  }

  try {
    const complaint = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id);
    if (!complaint) return res.status(404).json({ error: 'Complaint not found' });

    const resolvedAt = status === 'resolved' ? new Date().toISOString() : null;
    const stmt = db.prepare(`
      UPDATE complaints 
      SET status = ?, warden_reply = ?, resolved_at = COALESCE(?, resolved_at)
      WHERE id = ?
    `);
    stmt.run(status, warden_reply || null, resolvedAt, id);

    // Notify student
    const statusText = status === 'resolved' ? 'Resolved' : 'In Progress';
    createNotification(
      complaint.student_id,
      `Complaint Update: ${statusText}`,
      `Warden responded to your complaint "${complaint.subject}": ${warden_reply || 'Status updated'}`,
      status === 'resolved' ? 'success' : 'info'
    );

    res.json({ message: 'Complaint response updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
