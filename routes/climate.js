'use strict';

const { Router } = require('express');

module.exports = function climateRoutes(db, auth) {
  const router = Router();

  // GET /api/climate/lookup?zip=XXXXX
  router.get('/lookup', auth, async (req, res) => {
    const { zip } = req.query;
    if (!zip) return res.status(400).json({ error: 'ZIP required' });
    try {
      const phzRes = await fetch(`https://phzmapi.org/${zip}.json`);
      const phzData = phzRes.ok ? await phzRes.json() : { zone: '7b' };
      const zoneBase = parseInt(phzData.zone);
      const spring = `2026-0${Math.max(1, 6 - (zoneBase - 5))}-15`;
      const fall = `2026-${String(Math.min(12, 9 + (zoneBase - 5))).padStart(2, '0')}-20`;
      res.json({ zone: phzData.zone, frost_date_spring: spring, frost_date_fall: fall });
    } catch (e) {
      console.error('[climate/lookup]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
