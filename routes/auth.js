'use strict';

const { Router } = require('express');

module.exports = function authRoutes(db, JWT_SECRET, bcrypt, jwt, auth) {
  const router = Router();

  // POST /api/auth/register
  router.post('/register', (req, res) => {
    try {
      const { username, password, email } = req.body;
      if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
      const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (existing) return res.status(409).json({ error: 'Username already exists' });
      const hash = bcrypt.hashSync(password, 10);
      const result = db.prepare('INSERT INTO users (username, password_hash, email) VALUES (?, ?, ?)').run(username, hash, email || null);
      const token = jwt.sign({ id: result.lastInsertRowid, username }, JWT_SECRET, { expiresIn: '7d' });
      res.json({ token, user: { id: result.lastInsertRowid, username, email } });
    } catch (e) {
      console.error('[auth/register]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/auth/login
  router.post('/login', (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
      const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
      if (!user || !bcrypt.compareSync(password, user.password_hash)) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
      res.json({
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          frost_date_spring: user.frost_date_spring,
          frost_date_fall: user.frost_date_fall,
          zip_code: user.zip_code,
          zone: user.zone,
        },
      });
    } catch (e) {
      console.error('[auth/login]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/auth/me
  router.get('/me', auth, (req, res) => {
    try {
      const user = db.prepare(
        'SELECT id, username, email, frost_date_spring, frost_date_fall, zip_code, zone FROM users WHERE id = ?'
      ).get(req.user.id);
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json(user);
    } catch (e) {
      console.error('[auth/me]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // PUT /api/auth/settings
  router.put('/settings', auth, (req, res) => {
    try {
      const { frost_date_spring, frost_date_fall, zip_code, zone, email } = req.body;
      db.prepare(
        'UPDATE users SET frost_date_spring=?, frost_date_fall=?, zip_code=?, zone=?, email=? WHERE id=?'
      ).run(frost_date_spring, frost_date_fall, zip_code, zone, email, req.user.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[auth/settings]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // PUT /api/auth/password
  router.put('/password', auth, (req, res) => {
    try {
      const { current_password, new_password } = req.body;
      if (!current_password || !new_password) return res.status(400).json({ error: 'current_password and new_password required' });
      if (new_password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      if (!user || !bcrypt.compareSync(current_password, user.password_hash)) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }
      const hash = bcrypt.hashSync(new_password, 10);
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.user.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[auth/password]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
