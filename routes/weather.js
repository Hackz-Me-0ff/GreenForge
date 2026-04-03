'use strict';

const { Router } = require('express');

module.exports = function weatherRoutes(db, auth) {
  const router = Router();

  // GET /api/weather/forecast
  router.get('/forecast', auth, async (req, res) => {
    try {
      const user = db.prepare('SELECT zip_code FROM users WHERE id = ?').get(req.user.id);
      if (!user?.zip_code) return res.status(400).json({ error: 'ZIP code required. Set it in Settings.' });

      const geoRes = await fetch(`https://api.zippopotam.us/us/${user.zip_code}`);
      if (!geoRes.ok) throw new Error('Could not resolve ZIP code location');
      const geoData = await geoRes.json();
      const { latitude: lat, longitude: lon } = geoData.places[0];

      const pointsRes = await fetch(`https://api.weather.gov/points/${lat},${lon}`, {
        headers: { 'User-Agent': '(greenforge.app)' },
      });
      if (!pointsRes.ok) throw new Error('NWS points API failed');
      const pointsData = await pointsRes.json();

      const forecastRes = await fetch(pointsData.properties.forecast, {
        headers: { 'User-Agent': '(greenforge.app)' },
      });
      if (!forecastRes.ok) throw new Error('NWS forecast API failed');
      const forecastData = await forecastRes.json();
      res.json(forecastData.properties);
    } catch (e) {
      console.error('[weather/forecast]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
