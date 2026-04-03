'use strict';

const { Router } = require('express');

module.exports = function calendarRoutes(db, auth) {
  const router = Router();

  // GET /api/calendar?year=YYYY
  // Returns plantings with seed/transplant/harvest dates and tasks for the given year
  router.get('/', auth, (req, res) => {
    try {
      const year = parseInt(req.query.year) || new Date().getFullYear();
      const uid = req.user.id;

      const plantings = db.prepare(`
        SELECT pl.id, pl.seed_start_date, pl.transplant_date, pl.harvest_date, pl.status,
               p.name as plant_name, p.variety, p.category,
               b.name as bed_name, g.name as garden_name
        FROM plantings pl
        JOIN plants p ON pl.plant_id = p.id
        LEFT JOIN beds b ON pl.bed_id = b.id
        LEFT JOIN gardens g ON pl.garden_id = g.id
        WHERE pl.user_id = ?
        AND (
          strftime('%Y', pl.seed_start_date) = ? OR
          strftime('%Y', pl.transplant_date) = ? OR
          strftime('%Y', pl.harvest_date) = ?
        )
      `).all(uid, String(year), String(year), String(year));

      const tasks = db.prepare(`
        SELECT t.id, t.title, t.due_date, t.completed, t.priority, t.task_type,
               g.name as garden_name, p.name as plant_name
        FROM tasks t
        LEFT JOIN gardens g ON t.garden_id = g.id
        LEFT JOIN plantings pl ON t.planting_id = pl.id
        LEFT JOIN plants p ON pl.plant_id = p.id
        WHERE t.user_id = ? AND strftime('%Y', t.due_date) = ?
        ORDER BY t.due_date ASC
      `).all(uid, String(year));

      const events = db.prepare(`
        SELECT e.id, e.event_type, e.event_date, e.notes,
               p.name as plant_name, b.name as bed_name
        FROM events e
        LEFT JOIN plants p ON e.plant_id = p.id
        LEFT JOIN plantings pl ON e.planting_id = pl.id
        LEFT JOIN beds b ON COALESCE(e.bed_id, pl.bed_id) = b.id
        WHERE e.user_id = ? AND strftime('%Y', e.event_date) = ?
        ORDER BY e.event_date ASC
      `).all(uid, String(year));

      res.json({ plantings, tasks, events });
    } catch (e) {
      console.error('[calendar]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
