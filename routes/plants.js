'use strict';

const { Router } = require('express');

module.exports = function plantsRoutes(db, optionalAuth) {
  const router = Router();

  // GET /api/plants
  router.get('/', optionalAuth, (req, res) => {
    try {
      const { search, category, limit, offset } = req.query;
      let where = '(is_custom = 0';
      const params = [];
      if (req.user) { where += ' OR user_id = ?'; params.push(req.user.id); }
      where += ')';
      if (search) { where += ' AND (name LIKE ? OR variety LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
      if (category) { where += ' AND category = ?'; params.push(category); }

      const total = db.prepare(`SELECT COUNT(*) as n FROM plants WHERE ${where}`).get(...params).n;
      let query = `SELECT * FROM plants WHERE ${where} ORDER BY name, variety`;
      const selectParams = [...params];

      const lim = limit != null && limit !== '' ? Math.min(parseInt(limit, 10) || 24, 200) : null;
      const off = parseInt(offset, 10) || 0;
      if (lim != null) {
        query += ' LIMIT ? OFFSET ?';
        selectParams.push(lim, off);
        return res.json({ plants: db.prepare(query).all(...selectParams), total });
      }
      res.json(db.prepare(query).all(...selectParams));
    } catch (e) {
      console.error('[plants/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/plants/:id
  router.get('/:id', optionalAuth, (req, res) => {
    try {
      const plant = db.prepare('SELECT * FROM plants WHERE id = ?').get(req.params.id);
      if (!plant) return res.status(404).json({ error: 'Plant not found' });
      plant.companions = db.prepare(
        `SELECT c.*, p.name as companion_name, p.variety as companion_variety
         FROM companions c JOIN plants p ON c.companion_plant_id = p.id
         WHERE c.plant_id = ?`
      ).all(req.params.id);
      res.json(plant);
    } catch (e) {
      console.error('[plants/get]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
