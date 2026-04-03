'use strict';

const { Router } = require('express');

module.exports = function gardensRoutes(db, auth) {
  const router = Router();

  // GET /api/gardens
  router.get('/', auth, (req, res) => {
    try {
      res.json(db.prepare('SELECT * FROM gardens WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id));
    } catch (e) {
      console.error('[gardens/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/gardens
  router.post('/', auth, (req, res) => {
    try {
      const { name, description, width_ft, height_ft } = req.body;
      if (!name) return res.status(400).json({ error: 'Name required' });
      const result = db.prepare(
        'INSERT INTO gardens (user_id, name, description, width_ft, height_ft) VALUES (?, ?, ?, ?, ?)'
      ).run(req.user.id, name, description || null, width_ft || 20, height_ft || 20);
      res.json(db.prepare('SELECT * FROM gardens WHERE id = ?').get(result.lastInsertRowid));
    } catch (e) {
      console.error('[gardens/create]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // PUT /api/gardens/:id
  router.put('/:id', auth, (req, res) => {
    try {
      const { name, description, width_ft, height_ft } = req.body;
      db.prepare('UPDATE gardens SET name=?, description=?, width_ft=?, height_ft=? WHERE id=? AND user_id=?')
        .run(name, description, width_ft, height_ft, req.params.id, req.user.id);
      res.json(db.prepare('SELECT * FROM gardens WHERE id = ?').get(req.params.id));
    } catch (e) {
      console.error('[gardens/update]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE /api/gardens/:id
  router.delete('/:id', auth, (req, res) => {
    try {
      db.prepare('DELETE FROM gardens WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[gardens/delete]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/gardens/:gardenId/beds
  router.get('/:gardenId/beds', auth, (req, res) => {
    try {
      const beds = db.prepare('SELECT * FROM beds WHERE garden_id = ? ORDER BY name').all(req.params.gardenId);
      for (const bed of beds) {
        bed.plantings = db.prepare(
          `SELECT pl.*, p.name as plant_name, p.variety, p.category, p.spacing_in,
           p.days_to_maturity_min, p.days_to_maturity_max
           FROM plantings pl JOIN plants p ON pl.plant_id = p.id WHERE pl.bed_id = ?`
        ).all(bed.id);
      }
      res.json(beds);
    } catch (e) {
      console.error('[gardens/beds/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/gardens/:gardenId/beds
  router.post('/:gardenId/beds', auth, (req, res) => {
    try {
      const {
        name, x, y, width_ft, height_ft, bed_type, color, notes,
        soil_type, drainage, container_size_gal, material,
        container_shape, container_width, container_length,
        container_depth, container_volume_gal,
      } = req.body;
      if (!name) return res.status(400).json({ error: 'Name required' });
      const result = db.prepare(
        `INSERT INTO beds
         (garden_id, name, x, y, width_ft, height_ft, bed_type, color, notes,
          soil_type, drainage, container_size_gal, material, container_shape,
          container_width, container_length, container_depth, container_volume_gal)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      ).run(
        req.params.gardenId, name, x || 0, y || 0,
        width_ft || 4, height_ft || 8, bed_type || 'raised', color || '#4a7c59',
        notes || null, soil_type || 'loamy', drainage || 'good',
        container_size_gal || null, material || null, container_shape || null,
        container_width || null, container_length || null,
        container_depth || null, container_volume_gal || null,
      );
      res.json(db.prepare('SELECT * FROM beds WHERE id = ?').get(result.lastInsertRowid));
    } catch (e) {
      console.error('[gardens/beds/create]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/gardens/:gardenId/members
  router.get('/:gardenId/members', auth, (req, res) => {
    try {
      const members = db.prepare(`
        SELECT gm.*, u.username, u.email
        FROM garden_members gm
        JOIN users u ON gm.user_id = u.id
        WHERE gm.garden_id = ?
        UNION ALL
        SELECT NULL as id, g.garden_id, g.user_id, 'owner', NULL, NULL,
               u.username, u.email
        FROM (SELECT id as garden_id, user_id FROM gardens WHERE id = ?) g
        JOIN users u ON g.user_id = u.id
      `).all(req.params.gardenId, req.params.gardenId);
      res.json(members);
    } catch (e) {
      console.error('[gardens/members/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/gardens/:gardenId/members
  router.post('/:gardenId/members', auth, (req, res) => {
    try {
      const { username, role = 'member' } = req.body;
      if (!username) return res.status(400).json({ error: 'username required' });
      const user = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (!user) return res.status(404).json({ error: 'User not found' });
      db.prepare('INSERT OR IGNORE INTO garden_members (garden_id, user_id, role, invited_by) VALUES (?,?,?,?)')
        .run(req.params.gardenId, user.id, role, req.user.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[gardens/members/add]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE /api/gardens/:gardenId/members/:userId
  router.delete('/:gardenId/members/:userId', auth, (req, res) => {
    try {
      db.prepare('DELETE FROM garden_members WHERE garden_id = ? AND user_id = ?')
        .run(req.params.gardenId, req.params.userId);
      res.json({ success: true });
    } catch (e) {
      console.error('[gardens/members/remove]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
