const express = require('express');
const { db } = require('../db');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired, requireRole('parent'));

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// Overview of each linked child: fees, attendance, today's meal status, recent activity
router.get('/children', (req, res) => {
  const date = req.query.date || todayStr();

  const children = db.prepare(`
    SELECT u.id, u.name, u.email, s.room_no, s.branch, s.year, s.roll_no, 
           s.fees_status, s.fees_amount_due, s.fees_due_date, s.attendance_percent
    FROM students s
    JOIN users u ON u.id = s.user_id
    WHERE s.parent_id = ?
  `).all(req.user.id);

  const result = children.map((child) => {
    const meals = db.prepare(
      'SELECT meal_type, will_eat, taken_status FROM meal_responses WHERE student_id = ? AND date = ?'
    ).all(child.id, date);

    const mealStatus = { 
      tiffin: { will_eat: 1, status: 'Taken' }, 
      lunch: { will_eat: 1, status: 'Taken' }, 
      dinner: { will_eat: 0, status: 'Not Taken' } 
    };

    meals.forEach((m) => {
      mealStatus[m.meal_type] = {
        will_eat: m.will_eat,
        status: m.taken_status === 'taken' ? 'Taken' : (m.will_eat ? 'Opted In' : 'Not Taken')
      };
    });

    const recentActivity = db.prepare(`
      SELECT description, type, created_at
      FROM activity_logs
      WHERE student_id = ?
      ORDER BY id DESC
      LIMIT 10
    `).all(child.id);

    return {
      id: child.id,
      name: child.name,
      room_no: child.room_no,
      branch: child.branch,
      year: child.year,
      roll_no: child.roll_no,
      fees_status: child.fees_status,
      fees_amount_due: child.fees_amount_due,
      fees_due_date: child.fees_due_date || '2026-09-10',
      attendance_percent: child.attendance_percent,
      today_meals: mealStatus,
      recent_activity: recentActivity
    };
  });

  res.json({ date, children: result });
});

module.exports = router;
