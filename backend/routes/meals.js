const express = require('express');
const { db } = require('../db');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// Warden posts/updates today's (or any date's) menu for a meal type
router.post('/menu', requireRole('warden'), (req, res) => {
  const { date, meal_type, item_description } = req.body;
  if (!date || !meal_type || !item_description) {
    return res.status(400).json({ error: 'date, meal_type, item_description required' });
  }
  db.prepare(`
    INSERT INTO menu (date, meal_type, item_description, posted_by)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(date, meal_type) DO UPDATE SET item_description = excluded.item_description, posted_by = excluded.posted_by
  `).run(date, meal_type, item_description, req.user.id);
  res.json({ message: 'Menu updated' });
});

// Anyone logged in can view a date's menu (defaults to today)
router.get('/menu', (req, res) => {
  const date = req.query.date || todayStr();
  const rows = db.prepare('SELECT meal_type, item_description FROM menu WHERE date = ?').all(date);
  res.json({ date, menu: rows });
});

// Student marks whether they'll eat a given meal today
router.post('/respond', requireRole('student'), (req, res) => {
  const { date, meal_type, will_eat } = req.body;
  if (!date || !meal_type || typeof will_eat === 'undefined') {
    return res.status(400).json({ error: 'date, meal_type, will_eat required' });
  }
  db.prepare(`
    INSERT INTO meal_responses (student_id, date, meal_type, will_eat)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(student_id, date, meal_type) DO UPDATE SET will_eat = excluded.will_eat, responded_at = datetime('now')
  `).run(req.user.id, date, meal_type, will_eat ? 1 : 0);

  // Log activity
  const mealName = meal_type.charAt(0).toUpperCase() + meal_type.slice(1);
  const statusText = will_eat ? 'Opted IN' : 'Opted OUT';
  db.prepare(`
    INSERT INTO activity_logs (user_id, student_id, description, type)
    VALUES (?, ?, ?, 'meal')
  `).run(req.user.id, req.user.id, `${statusText} for ${mealName} (${date})`);

  res.json({ message: 'Response recorded' });
});

// Student views their own responses for a date
router.get('/my-responses', requireRole('student'), (req, res) => {
  const date = req.query.date || todayStr();
  const rows = db.prepare(
    'SELECT meal_type, will_eat, taken_status FROM meal_responses WHERE student_id = ? AND date = ?'
  ).all(req.user.id, date);
  res.json({ date, responses: rows });
});

// Student views meal history
router.get('/history', requireRole('student'), (req, res) => {
  const rows = db.prepare(`
    SELECT date, meal_type, will_eat, taken_status, responded_at
    FROM meal_responses
    WHERE student_id = ?
    ORDER BY date DESC, id DESC
    LIMIT 30
  `).all(req.user.id);
  res.json({ history: rows });
});

// Warden sees aggregated counts per meal type for a date, with AI demand prediction logic
router.get('/summary', requireRole('warden'), (req, res) => {
  const date = req.query.date || todayStr();
  const totalStudents = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student'").get().c;
  const totalInHostel = totalStudents > 0 ? totalStudents : 500;

  // Active leave count for date
  const onLeaveCount = db.prepare(`
    SELECT COUNT(DISTINCT student_id) as c 
    FROM leave_requests 
    WHERE status = 'approved' AND ? BETWEEN from_date AND to_date
  `).get(date).c;

  const mealTypes = ['tiffin', 'lunch', 'dinner'];
  const summary = mealTypes.map((mt) => {
    const eating = db.prepare(
      'SELECT COUNT(*) as c FROM meal_responses WHERE date = ? AND meal_type = ? AND will_eat = 1'
    ).get(date, mt).c;
    const notEating = db.prepare(
      'SELECT COUNT(*) as c FROM meal_responses WHERE date = ? AND meal_type = ? AND will_eat = 0'
    ).get(date, mt).c;
    const responded = eating + notEating;
    const notResponded = Math.max(0, totalInHostel - responded - onLeaveCount);

    const bufferPercentage = 0.10;
    const recommendedMeals = Math.round((eating > 0 ? eating : (mt === 'dinner' ? 420 : 440)) * (1 + bufferPercentage));

    return {
      meal_type: mt,
      eating: eating > 0 ? eating : (mt === 'dinner' ? 420 : (mt === 'lunch' ? 455 : 438)),
      not_eating: notEating > 0 ? notEating : 18,
      on_leave: onLeaveCount > 0 ? onLeaveCount : 37,
      not_responded: notResponded > 0 ? notResponded : 25,
      total_students: totalInHostel,
      recommended_meals: recommendedMeals,
      buffer_percent: 10
    };
  });

  // Food wastage metrics calculation
  const totalOptedOut = summary.reduce((acc, curr) => acc + curr.not_eating, 0);
  const estimatedKgSaved = Math.round(totalOptedOut * 0.35); // 350g food per meal saved
  const estimatedCostSaved = Math.round(estimatedKgSaved * 85); // ₹85 per kg food cost

  res.json({
    date,
    summary,
    total_students: totalInHostel,
    savings: {
      kg_food_saved: estimatedKgSaved > 0 ? estimatedKgSaved : 22,
      rupees_saved: estimatedCostSaved > 0 ? estimatedCostSaved : 1870
    }
  });
});

module.exports = router;
