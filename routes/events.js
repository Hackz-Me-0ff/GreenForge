'use strict';

const { Router } = require('express');

module.exports = function eventsRoutes(db, auth, upload) {
  const router = Router();

  // GET /api/events/reminders — upcoming care events due within 7 days
  router.get('/reminders', auth, (req, res) => {
    try {
      const uid = req.user.id;
      const reminders = [];
      const plantings = db.prepare(`
        SELECT pl.*, p.name as plant_name, p.water_needs, p.fertilizer_interval_days, p.prune_interval_days
        FROM plantings pl JOIN plants p ON pl.plant_id = p.id
        WHERE pl.user_id = ? AND pl.status IN ('planted','growing','germinating')
      `).all(uid);

      for (const pl of plantings) {
        const lastWater = db.prepare(
          "SELECT event_date FROM events WHERE planting_id=? AND event_type='watering' ORDER BY event_date DESC LIMIT 1"
        ).get(pl.id);
        const baseInterval = pl.water_needs === 'high' ? 2 : pl.water_needs === 'low' ? 7 : 4;
        const daysSince = lastWater ? (Date.now() - new Date(lastWater.event_date)) / 86400000 : 99;
        if (daysSince >= baseInterval) {
          reminders.push({ planting_id: pl.id, plant_name: pl.plant_name, type: 'watering', overdue_days: Math.floor(daysSince - baseInterval) });
        }
        if (pl.fertilizer_interval_days) {
          const lastFert = db.prepare(
            "SELECT event_date FROM events WHERE planting_id=? AND event_type='fertilizing' ORDER BY event_date DESC LIMIT 1"
          ).get(pl.id);
          const dF = lastFert ? (Date.now() - new Date(lastFert.event_date)) / 86400000 : 99;
          if (dF >= pl.fertilizer_interval_days) {
            reminders.push({ planting_id: pl.id, plant_name: pl.plant_name, type: 'fertilizing', overdue_days: Math.floor(dF - pl.fertilizer_interval_days) });
          }
        }
      }
      reminders.sort((a, b) => b.overdue_days - a.overdue_days);
      res.json(reminders);
    } catch (e) {
      console.error('[events/reminders]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/events
  router.get('/', auth, (req, res) => {
    try {
      const { planting_id, plant_id, bed_id, garden_id, event_type } = req.query;
      let query = `
        SELECT e.*,
               p.name as plant_name, p.variety as plant_variety,
               pl.id as planting_id_ref,
               b.name as bed_name,
               g.name as garden_name
        FROM events e
        LEFT JOIN plants p ON e.plant_id = p.id
        LEFT JOIN plantings pl ON e.planting_id = pl.id
        LEFT JOIN beds b ON e.bed_id = b.id OR pl.bed_id = b.id
        LEFT JOIN gardens g ON e.garden_id = g.id OR pl.garden_id = g.id
        WHERE e.user_id = ?
      `;
      const params = [req.user.id];
      if (planting_id) { query += ' AND e.planting_id = ?'; params.push(planting_id); }
      if (plant_id) { query += ' AND e.plant_id = ?'; params.push(plant_id); }
      if (bed_id) { query += ' AND (e.bed_id = ? OR pl.bed_id = ?)'; params.push(bed_id, bed_id); }
      if (garden_id) { query += ' AND (e.garden_id = ? OR pl.garden_id = ?)'; params.push(garden_id, garden_id); }
      if (event_type) { query += ' AND e.event_type = ?'; params.push(event_type); }
      res.json(db.prepare(query + ' ORDER BY e.event_date DESC').all(...params));
    } catch (e) {
      console.error('[events/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/events
  router.post('/', auth, upload.single('photo'), (req, res) => {
    try {
      const {
        planting_id, plant_id, bed_id, garden_id, event_type, notes, event_date,
        fertilizer_type, fertilizer_amount, fertilizer_unit, npk, compost_type, symptoms,
      } = req.body;
      if (!event_type) return res.status(400).json({ error: 'event_type required' });

      const actualPlantId =
        plant_id ||
        (planting_id ? db.prepare('SELECT plant_id FROM plantings WHERE id=?').get(planting_id)?.plant_id : null);
      if (!actualPlantId && !bed_id && !garden_id) {
        return res.status(400).json({ error: 'plant_id, planting_id, bed_id, or garden_id required' });
      }

      const photoPath = req.file ? `/img/${req.file.filename}` : null;
      const result = db.prepare(
        `INSERT INTO events
         (planting_id, plant_id, bed_id, garden_id, user_id, event_type, notes, photo_path,
          event_date, fertilizer_type, fertilizer_amount, fertilizer_unit, npk, compost_type, symptoms)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      ).run(
        planting_id || null, actualPlantId || null, bed_id || null, garden_id || null,
        req.user.id, event_type, notes || null, photoPath,
        event_date || new Date().toISOString(),
        fertilizer_type || null, fertilizer_amount || null, fertilizer_unit || null,
        npk || null, compost_type || null, symptoms || null,
      );
      res.json(db.prepare('SELECT * FROM events WHERE id = ?').get(result.lastInsertRowid));
    } catch (e) {
      console.error('[events/create]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE /api/events/:id
  router.delete('/:id', auth, (req, res) => {
    try {
      db.prepare('DELETE FROM events WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[events/delete]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
