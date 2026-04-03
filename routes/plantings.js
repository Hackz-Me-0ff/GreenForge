'use strict';

const { Router } = require('express');

module.exports = function plantingsRoutes(db, auth) {
  const router = Router();

  // GET /api/plantings
  router.get('/', auth, (req, res) => {
    try {
      const { garden_id, bed_id, status } = req.query;
      let query = `
        SELECT pl.*, p.name as plant_name, p.variety, p.category,
               p.days_to_maturity_min, p.days_to_maturity_max,
               b.name as bed_name, g.name as garden_name
        FROM plantings pl
        JOIN plants p ON pl.plant_id = p.id
        LEFT JOIN beds b ON pl.bed_id = b.id
        LEFT JOIN gardens g ON pl.garden_id = g.id
        WHERE pl.user_id = ?
      `;
      const params = [req.user.id];
      if (garden_id) { query += ' AND pl.garden_id = ?'; params.push(garden_id); }
      if (bed_id) { query += ' AND pl.bed_id = ?'; params.push(bed_id); }
      if (status) { query += ' AND pl.status = ?'; params.push(status); }
      res.json(db.prepare(query + ' ORDER BY pl.created_at DESC').all(...params));
    } catch (e) {
      console.error('[plantings/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/plantings
  router.post('/', auth, (req, res) => {
    try {
      const { bed_id, plant_id, garden_id, quantity, seed_start_date, transplant_date, harvest_date, status, notes } = req.body;
      if (!plant_id || !garden_id) return res.status(400).json({ error: 'plant_id and garden_id required' });

      const result = db.prepare(
        `INSERT INTO plantings (bed_id, plant_id, garden_id, user_id, quantity, seed_start_date, transplant_date, harvest_date, status, notes)
         VALUES (?,?,?,?,?,?,?,?,?,?)`
      ).run(
        bed_id || null, plant_id, garden_id, req.user.id,
        quantity || 1, seed_start_date || null, transplant_date || null,
        harvest_date || null, status || 'planned', notes || null,
      );

      const planting = db.prepare(
        'SELECT pl.*, p.name as plant_name FROM plantings pl JOIN plants p ON pl.plant_id = p.id WHERE pl.id = ?'
      ).get(result.lastInsertRowid);

      // Auto-generate milestone tasks
      const taskInsert = db.prepare(
        `INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority)
         VALUES (?,?,?,?,?,?,?,?)`
      );
      if (planting.seed_start_date) {
        taskInsert.run(req.user.id, garden_id, planting.id, `Start ${planting.plant_name} seeds indoors`, 'Begin seed starting indoors', planting.seed_start_date, 'auto', 'high');
      }
      if (planting.transplant_date) {
        taskInsert.run(req.user.id, garden_id, planting.id, `Transplant ${planting.plant_name} outdoors`, 'Transplant seedlings', planting.transplant_date, 'auto', 'high');
      }
      if (planting.harvest_date) {
        taskInsert.run(req.user.id, garden_id, planting.id, `Harvest ${planting.plant_name}`, 'Expected harvest date', planting.harvest_date, 'auto', 'medium');
      }
      res.json(planting);
    } catch (e) {
      console.error('[plantings/create]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // PUT /api/plantings/:id
  router.put('/:id', auth, (req, res) => {
    try {
      const { bed_id, quantity, seed_start_date, transplant_date, harvest_date, status, notes } = req.body;
      db.prepare(
        'UPDATE plantings SET bed_id=?, quantity=?, seed_start_date=?, transplant_date=?, harvest_date=?, status=?, notes=? WHERE id=? AND user_id=?'
      ).run(bed_id, quantity, seed_start_date, transplant_date, harvest_date, status, notes, req.params.id, req.user.id);
      res.json(db.prepare('SELECT * FROM plantings WHERE id = ?').get(req.params.id));
    } catch (e) {
      console.error('[plantings/update]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE /api/plantings/:id
  router.delete('/:id', auth, (req, res) => {
    try {
      db.prepare('DELETE FROM plantings WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[plantings/delete]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
