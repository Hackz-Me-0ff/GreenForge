'use strict';

const { Router } = require('express');

module.exports = function harvestsRoutes(db, auth) {
  const router = Router();

  // GET /api/harvests/summary — totals by plant for current and prior year
  router.get('/summary', auth, (req, res) => {
    try {
      const uid = req.user.id;
      const byPlant = db.prepare(`
        SELECT p.name as plant_name, p.id as plant_id,
               SUM(h.quantity) as total_quantity, h.unit,
               COUNT(*) as harvest_count,
               MAX(h.harvest_date) as last_harvest
        FROM harvests h
        JOIN plants p ON h.plant_id = p.id
        WHERE h.user_id = ?
        GROUP BY h.plant_id, h.unit
        ORDER BY total_quantity DESC
      `).all(uid);
      const byMonth = db.prepare(`
        SELECT strftime('%Y-%m', harvest_date) as month,
               SUM(quantity) as total, unit
        FROM harvests
        WHERE user_id = ?
        GROUP BY month, unit
        ORDER BY month ASC
      `).all(uid);
      const byYear = db.prepare(`
        SELECT strftime('%Y', harvest_date) as year,
               SUM(quantity) as total, unit
        FROM harvests
        WHERE user_id = ?
        GROUP BY year, unit
        ORDER BY year DESC
      `).all(uid);
      const totals = db.prepare(`
        SELECT SUM(quantity) as grand_total, unit,
               COUNT(*) as total_harvests
        FROM harvests WHERE user_id = ?
        GROUP BY unit
      `).all(uid);
      res.json({ byPlant, byMonth, byYear, totals });
    } catch (e) {
      console.error('[harvests/summary]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/harvests
  router.get('/', auth, (req, res) => {
    try {
      const harvests = db.prepare(
        'SELECT h.*, p.name as plant_name FROM harvests h JOIN plants p ON h.plant_id = p.id WHERE h.user_id = ? ORDER BY h.harvest_date DESC'
      ).all(req.user.id);
      res.json(harvests);
    } catch (e) {
      console.error('[harvests/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/harvests
  router.post('/', auth, (req, res) => {
    try {
      const { planting_id, plant_id, garden_id, quantity, unit, harvest_date, notes } = req.body;
      if (!plant_id) return res.status(400).json({ error: 'plant_id required' });
      const result = db.prepare(
        'INSERT INTO harvests (user_id, planting_id, plant_id, garden_id, quantity, unit, harvest_date, notes) VALUES (?,?,?,?,?,?,?,?)'
      ).run(
        req.user.id, planting_id || null, plant_id, garden_id || null,
        quantity, unit || 'g',
        harvest_date || new Date().toISOString().split('T')[0],
        notes || null,
      );
      res.json(db.prepare('SELECT * FROM harvests WHERE id = ?').get(result.lastInsertRowid));
    } catch (e) {
      console.error('[harvests/create]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // PUT /api/harvests/:id
  router.put('/:id', auth, (req, res) => {
    try {
      const { quantity, unit, harvest_date, notes, quality } = req.body;
      db.prepare('UPDATE harvests SET quantity=?, unit=?, harvest_date=?, notes=?, quality=? WHERE id=? AND user_id=?')
        .run(quantity, unit, harvest_date, notes || null, quality || 'good', req.params.id, req.user.id);
      res.json(db.prepare('SELECT * FROM harvests WHERE id = ?').get(req.params.id));
    } catch (e) {
      console.error('[harvests/update]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE /api/harvests/:id
  router.delete('/:id', auth, (req, res) => {
    try {
      db.prepare('DELETE FROM harvests WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[harvests/delete]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
