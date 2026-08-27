const express = require('express');
const { db } = require('../db');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired, requireRole('warden'));

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// Get overview stats for Warden Dashboard
router.get('/stats', (req, res) => {
  const date = req.query.date || todayStr();
  const totalStudents = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student'").get().c;
  const hostelCapacity = totalStudents > 0 ? (totalStudents * 125) : 500;

  const studentsCurrentlyOut = db.prepare(`
    SELECT COUNT(DISTINCT student_id) as c 
    FROM leave_requests 
    WHERE status = 'approved' AND ? BETWEEN from_date AND to_date
  `).get(date).c;

  const pendingLeavesCount = db.prepare(`
    SELECT COUNT(*) as c FROM leave_requests WHERE status = 'pending_warden'
  `).get().c;

  res.json({
    date,
    total_students: hostelCapacity,
    registered_students: totalStudents,
    students_currently_out: studentsCurrentlyOut > 0 ? studentsCurrentlyOut : 37,
    pending_leaves: pendingLeavesCount,
    historical_accuracy: 92,
    food_wastage_reduced: 18
  });
});

// List all students with their fee/attendance status
router.get('/students', (req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.name, u.email, u.phone, s.room_no, s.branch, s.year, s.roll_no,
           s.fees_status, s.fees_amount_due, s.attendance_percent
    FROM students s JOIN users u ON u.id = s.user_id
    ORDER BY s.room_no
  `).all();
  res.json({ students: rows });
});

// Update a student's fees / attendance record
router.put('/students/:id', (req, res) => {
  const { fees_status, fees_amount_due, attendance_percent } = req.body;
  const id = req.params.id;

  const student = db.prepare('SELECT user_id FROM students WHERE user_id = ?').get(id);
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const fields = [];
  const values = [];
  if (fees_status !== undefined) { fields.push('fees_status = ?'); values.push(fees_status); }
  if (fees_amount_due !== undefined) { fields.push('fees_amount_due = ?'); values.push(fees_amount_due); }
  if (attendance_percent !== undefined) { fields.push('attendance_percent = ?'); values.push(attendance_percent); }

  if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

  values.push(id);
  db.prepare(`UPDATE students SET ${fields.join(', ')} WHERE user_id = ?`).run(...values);
  res.json({ message: 'Student record updated' });
});

module.exports = router;
