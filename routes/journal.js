'use strict';

const { Router } = require('express');

module.exports = function journalRoutes(db, auth, upload) {
  const router = Router();

  // GET /api/journal
  router.get('/', auth, (req, res) => {
    try {
      const { garden_id, limit = 200, offset = 0 } = req.query;
      let query = `
        SELECT j.*, g.name as garden_name, b.name as bed_name
        FROM journal_entries j
        LEFT JOIN gardens g ON j.garden_id = g.id
        LEFT JOIN beds b ON j.bed_id = b.id
        WHERE j.user_id = ?
      `;
      const params = [req.user.id];
      if (garden_id) { query += ' AND j.garden_id = ?'; params.push(garden_id); }
      query += ' ORDER BY j.entry_date DESC, j.created_at DESC LIMIT ? OFFSET ?';
      params.push(parseInt(limit), parseInt(offset));
      res.json(db.prepare(query).all(...params));
    } catch (e) {
      console.error('[journal/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/journal
  router.post('/', auth, upload.single('photo'), (req, res) => {
    try {
      const { garden_id, bed_id, planting_id, title, content, tags, entry_date } = req.body;
      if (!title) return res.status(400).json({ error: 'Title required' });
      const photoPath = req.file ? `/img/${req.file.filename}` : null;
      const result = db.prepare(
        `INSERT INTO journal_entries (user_id, garden_id, bed_id, planting_id, title, content, photo_path, tags, entry_date)
         VALUES (?,?,?,?,?,?,?,?,?)`
      ).run(
        req.user.id, garden_id || null, bed_id || null, planting_id || null,
        title, content || null, photoPath,
        tags || null, entry_date || new Date().toISOString().split('T')[0],
      );
      res.json(db.prepare('SELECT * FROM journal_entries WHERE id = ?').get(result.lastInsertRowid));
    } catch (e) {
      console.error('[journal/create]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // PUT /api/journal/:id
  router.put('/:id', auth, upload.single('photo'), (req, res) => {
    try {
      const { title, content, tags, entry_date, garden_id, bed_id } = req.body;
      const existing = db.prepare('SELECT * FROM journal_entries WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
      if (!existing) return res.status(404).json({ error: 'Entry not found' });
      const photoPath = req.file ? `/img/${req.file.filename}` : existing.photo_path;
      db.prepare(
        `UPDATE journal_entries SET title=?, content=?, tags=?, entry_date=?, garden_id=?, bed_id=?, photo_path=? WHERE id=? AND user_id=?`
      ).run(title, content || null, tags || null, entry_date, garden_id || null, bed_id || null, photoPath, req.params.id, req.user.id);
      res.json(db.prepare('SELECT * FROM journal_entries WHERE id = ?').get(req.params.id));
    } catch (e) {
      console.error('[journal/update]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE /api/journal/:id
  router.delete('/:id', auth, (req, res) => {
    try {
      db.prepare('DELETE FROM journal_entries WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[journal/delete]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
