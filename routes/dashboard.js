'use strict';

const { Router } = require('express');

module.exports = function dashboardRoutes(db, auth) {
  const router = Router();

  // GET /api/dashboard
  router.get('/', auth, (req, res) => {
    try {
      const uid = req.user.id;
      const gardens = db.prepare('SELECT COUNT(*) as count FROM gardens WHERE user_id = ?').get(uid);
      const plantings = db.prepare('SELECT COUNT(*) as count FROM plantings WHERE user_id = ?').get(uid);
      const pendingTasks = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND completed = 0').get(uid);
      const activePlantings = db.prepare(
        "SELECT COUNT(*) as count FROM plantings WHERE user_id = ? AND status IN ('planted', 'growing')"
      ).get(uid);
      const totalHarvest = db.prepare(
        "SELECT COALESCE(SUM(quantity), 0) as total FROM harvests WHERE user_id = ? AND harvest_date >= date('now', '-1 year')"
      ).get(uid);
      const recentHarvests = db.prepare(
        'SELECT h.*, p.name as plant_name FROM harvests h JOIN plants p ON h.plant_id = p.id WHERE h.user_id = ? ORDER BY h.harvest_date DESC LIMIT 5'
      ).all(uid);
      const upcomingTasks = db.prepare(
        'SELECT t.*, g.name as garden_name FROM tasks t LEFT JOIN gardens g ON t.garden_id = g.id WHERE t.user_id = ? AND t.completed = 0 ORDER BY t.due_date ASC LIMIT 8'
      ).all(uid);
      const recentEvents = db.prepare(
        'SELECT e.*, p.name as plant_name FROM events e LEFT JOIN plants p ON e.plant_id = p.id WHERE e.user_id = ? ORDER BY e.event_date DESC LIMIT 8'
      ).all(uid);

      res.json({
        stats: {
          gardens: gardens.count,
          plantings: plantings.count,
          activePlantings: activePlantings.count,
          pendingTasks: pendingTasks.count,
          totalHarvestLbs: totalHarvest.total,
        },
        recentHarvests,
        upcomingTasks,
        recentEvents,
      });
    } catch (e) {
      console.error('[dashboard]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
