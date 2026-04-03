'use strict';

const { Router } = require('express');

module.exports = function companionsRoutes(db, auth, optionalAuth) {
  const router = Router();

  // GET /api/companions/:plantId
  router.get('/:plantId', optionalAuth, (req, res) => {
    try {
      const { plantId } = req.params;
      const beneficial = db.prepare(
        `SELECT c.*, p.name, p.variety FROM companions c
         JOIN plants p ON c.companion_plant_id = p.id
         WHERE c.plant_id = ? AND c.relationship = 'beneficial'`
      ).all(plantId);
      const antagonist = db.prepare(
        `SELECT c.*, p.name, p.variety FROM companions c
         JOIN plants p ON c.companion_plant_id = p.id
         WHERE c.plant_id = ? AND c.relationship = 'antagonist'`
      ).all(plantId);
      res.json({ beneficial, antagonist });
    } catch (e) {
      console.error('[companions/get]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/companions/check-bed/:bedId/:plantId
  router.get('/check-bed/:bedId/:plantId', auth, (req, res) => {
    try {
      const { bedId, plantId } = req.params;
      const targetPlantId = parseInt(plantId);
      const bedPlants = db.prepare(
        'SELECT DISTINCT p.id, p.name FROM plantings pl JOIN plants p ON pl.plant_id = p.id WHERE pl.bed_id = ?'
      ).all(bedId);

      const goodCompanions = [], badCompanions = [];
      for (const bp of bedPlants) {
        if (bp.id === targetPlantId) continue;
        const rel = db.prepare(
          'SELECT relationship, notes FROM companions WHERE plant_id = ? AND companion_plant_id = ?'
        ).get(targetPlantId, bp.id);
        if (rel) {
          if (rel.relationship === 'beneficial') goodCompanions.push({ ...bp, notes: rel.notes });
          else badCompanions.push({ ...bp, notes: rel.notes });
        }
      }
      const suggestions = db.prepare(
        `SELECT c.companion_plant_id, p.name, p.variety, c.notes
         FROM companions c JOIN plants p ON c.companion_plant_id = p.id
         WHERE c.plant_id = ? AND c.relationship = 'beneficial'
         AND c.companion_plant_id NOT IN (SELECT plant_id FROM plantings WHERE bed_id = ?)
         LIMIT 10`
      ).all(targetPlantId, bedId);
      res.json({ goodCompanions, badCompanions, suggestions });
    } catch (e) {
      console.error('[companions/check-bed]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/companions/suggest-for-bed/:bedId
  router.get('/suggest-for-bed/:bedId', auth, (req, res) => {
    try {
      const bedPlantIds = db.prepare(
        'SELECT DISTINCT plant_id FROM plantings WHERE bed_id = ?'
      ).all(req.params.bedId).map(r => r.plant_id);
      if (bedPlantIds.length === 0) return res.json([]);

      const placeholders = bedPlantIds.map(() => '?').join(',');
      const results = db.prepare(
        `SELECT p.id, p.name, p.variety, COUNT(*) as match_count,
         GROUP_CONCAT(p2.name, ', ') as benefits
         FROM companions c JOIN plants p ON c.companion_plant_id = p.id
         JOIN plants p2 ON c.plant_id = p2.id
         WHERE c.plant_id IN (${placeholders})
         AND c.relationship = 'beneficial'
         AND c.companion_plant_id NOT IN (${placeholders})
         GROUP BY c.companion_plant_id
         ORDER BY match_count DESC LIMIT 10`
      ).all(...bedPlantIds, ...bedPlantIds);
      res.json(results);
    } catch (e) {
      console.error('[companions/suggest-for-bed]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
