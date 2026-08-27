const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { authRequired } = require('../middleware/auth');

router.use(authRequired);

// GET /api/notifications - Get unread notifications & recent notifications
router.get('/', (req, res) => {
  try {
    const notifications = db.prepare(`
      SELECT * FROM notifications
      WHERE user_id = ?
      ORDER BY id DESC
      LIMIT 20
    `).all(req.user.id);

    const unreadCount = db.prepare(`
      SELECT COUNT(*) as c FROM notifications
      WHERE user_id = ? AND is_read = 0
    `).get(req.user.id).c;

    res.json({ notifications, unread_count: unreadCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/notifications/read-all - Mark all as read
router.put('/read-all', (req, res) => {
  try {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
    res.json({ message: 'Notifications marked as read' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
