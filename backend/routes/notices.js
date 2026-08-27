const express = require('express');
const router = express.Router();
const { db, createNotification } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');

// GET /api/notices - List notices for the logged-in user role
router.get('/', verifyToken, (req, res) => {
  try {
    const notices = db.prepare(`
      SELECT n.*, u.name as author_name 
      FROM notices n
      LEFT JOIN users u ON n.posted_by = u.id
      WHERE n.target_role = 'all' OR n.target_role = ?
      ORDER BY n.id DESC
    `).all(req.user.role);
    res.json({ notices });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/notices - Warden posts a new notice
router.post('/', verifyToken, requireRole('warden'), (req, res) => {
  const { title, content, target_role, category } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  try {
    const stmt = db.prepare(`
      INSERT INTO notices (title, content, target_role, category, posted_by)
      VALUES (?, ?, ?, ?, ?)
    `);
    const info = stmt.run(title, content, target_role || 'all', category || 'Announcement', req.user.id);
    const notice = db.prepare('SELECT * FROM notices WHERE id = ?').get(info.lastInsertRowid);

    // Notify targeted users
    const users = db.prepare("SELECT id FROM users WHERE role = ? OR ? = 'all'").all(target_role || 'all', target_role || 'all');
    users.forEach(u => {
      createNotification(u.id, `New Notice: ${title}`, content.substring(0, 100) + '...', 'info');
    });

    res.status(201).json({ message: 'Notice posted successfully', notice });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/notices/:id - Warden deletes a notice
router.delete('/:id', verifyToken, requireRole('warden'), (req, res) => {
  try {
    const info = db.prepare('DELETE FROM notices WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Notice not found' });
    }
    res.json({ message: 'Notice deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
