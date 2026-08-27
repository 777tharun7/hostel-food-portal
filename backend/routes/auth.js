const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', (req, res) => {
  const { name, email, password, role, room_no, parent_email } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'name, email, password, and role are required' });
  }
  if (!['student', 'parent', 'warden'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const password_hash = bcrypt.hashSync(password, 10);

  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
  );

  let parentId = null;
  if (role === 'student') {
    if (parent_email) {
      const parent = db.prepare("SELECT id FROM users WHERE email = ? AND role = 'parent'").get(parent_email);
      if (!parent) {
        return res.status(400).json({ error: 'No parent account found with that email.' });
      }
      parentId = parent.id;
    }
  }

  const tx = db.transaction(() => {
    const info = insertUser.run(name, email, password_hash, role);
    const userId = info.lastInsertRowid;
    if (role === 'student') {
      db.prepare(
        'INSERT INTO students (user_id, parent_id, room_no) VALUES (?, ?, ?)'
      ).run(userId, parentId, room_no || null);
    }
    return userId;
  });

  const userId = tx();

  const token = jwt.sign({ id: userId, name, role }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user: { id: userId, name, role } });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign({ id: user.id, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
});

router.post('/link-parent', require('../middleware/auth').authRequired, (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Only students can link a parent' });
  const { parent_email } = req.body;
  const parent = db.prepare("SELECT id FROM users WHERE email = ? AND role = 'parent'").get(parent_email);
  if (!parent) return res.status(404).json({ error: 'No parent account found with that email' });
  db.prepare('UPDATE students SET parent_id = ? WHERE user_id = ?').run(parent.id, req.user.id);
  res.json({ message: 'Parent linked successfully' });
});

module.exports = router;
