'use strict';

const { Router } = require('express');

module.exports = function tasksRoutes(db, auth) {
  const router = Router();

  // GET /api/tasks
  router.get('/', auth, (req, res) => {
    try {
      let { completed, status } = req.query;
      let query = `
        SELECT t.*, g.name as garden_name, p.name as plant_name
        FROM tasks t
        LEFT JOIN gardens g ON t.garden_id = g.id
        LEFT JOIN plantings pl ON t.planting_id = pl.id
        LEFT JOIN plants p ON pl.plant_id = p.id
        WHERE t.user_id = ?
      `;
      const params = [req.user.id];

      if (status === 'completed') completed = 1;
      if (status === 'pending') completed = 0;

      if (completed !== undefined) { query += ' AND t.completed = ?'; params.push(parseInt(completed)); }
      res.json(db.prepare(query + ' ORDER BY t.completed ASC, t.due_date ASC').all(...params));
    } catch (e) {
      console.error('[tasks/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/tasks
  router.post('/', auth, (req, res) => {
    try {
      const { garden_id, planting_id, title, description, due_date, task_type, priority } = req.body;
      if (!title) return res.status(400).json({ error: 'Title required' });
      const result = db.prepare(
        'INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority) VALUES (?,?,?,?,?,?,?,?)'
      ).run(req.user.id, garden_id || null, planting_id || null, title, description || null, due_date || null, task_type || 'manual', priority || 'medium');
      res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid));
    } catch (e) {
      console.error('[tasks/create]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // PUT /api/tasks/:id
  router.put('/:id', auth, (req, res) => {
    try {
      let { completed, status, title, description, due_date, priority } = req.body;

      if (status === 'completed') completed = 1;
      if (status === 'pending') completed = 0;

      if (completed !== undefined) {
        db.prepare('UPDATE tasks SET completed=?, completed_at=? WHERE id=? AND user_id=?')
          .run(completed ? 1 : 0, completed ? new Date().toISOString() : null, req.params.id, req.user.id);
      } else {
        db.prepare('UPDATE tasks SET title=?, description=?, due_date=?, priority=? WHERE id=? AND user_id=?')
          .run(title, description, due_date, priority, req.params.id, req.user.id);
      }
      res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id));
    } catch (e) {
      console.error('[tasks/update]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE /api/tasks/:id
  router.delete('/:id', auth, (req, res) => {
    try {
      db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[tasks/delete]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/smart-tasks/generate
  router.get('/generate', auth, async (req, res) => {
    try {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      const plantings = db.prepare(
        `SELECT pl.*, p.name as plant_name, p.category, p.water_needs,
         b.bed_type, b.container_volume_gal, b.soil_type, b.drainage
         FROM plantings pl JOIN plants p ON pl.plant_id = p.id
         LEFT JOIN beds b ON pl.bed_id = b.id
         WHERE pl.user_id = ? AND pl.status IN ('planted', 'growing', 'germinating')`
      ).all(req.user.id);

      let avgHighTemp = 75, recentRain = 0;
      if (user?.zip_code) {
        try {
          const geoRes = await fetch(`https://api.zippopotam.us/us/${user.zip_code}`);
          if (geoRes.ok) {
            const geoData = await geoRes.json();
            const { latitude: lat, longitude: lon } = geoData.places[0];
            const pointsRes = await fetch(`https://api.weather.gov/points/${lat},${lon}`, {
              headers: { 'User-Agent': '(greenforge.app)' },
            });
            if (pointsRes.ok) {
              const pointsData = await pointsRes.json();
              const forecastRes = await fetch(pointsData.properties.forecast, {
                headers: { 'User-Agent': '(greenforge.app)' },
              });
              if (forecastRes.ok) {
                const { periods } = (await forecastRes.json()).properties;
                if (periods.length > 0) {
                  const nextFew = periods.slice(0, 6);
                  const highs = nextFew.filter(p => p.isDaytime).map(p => p.temperature);
                  if (highs.length) avgHighTemp = highs.reduce((a, b) => a + b, 0) / highs.length;
                  if (nextFew.some(p => p.shortForecast.toLowerCase().includes('rain'))) recentRain = 0.5;
                }
              }
            }
          }
        } catch (err) { console.error('Smart task weather fetch failed:', err); }
      }

      const smartTasks = [];
      for (const p of plantings) {
        const lastWater = db.prepare(
          "SELECT event_date FROM events WHERE planting_id = ? AND event_type = 'watering' ORDER BY event_date DESC LIMIT 1"
        ).get(p.id);
        const healthLogs = db.prepare(
          "SELECT symptoms FROM events WHERE planting_id = ? AND (event_type = 'observation' OR event_type = 'pest_treatment') ORDER BY event_date DESC LIMIT 3"
        ).all(p.id);

        let baseInterval = p.water_needs === 'high' ? 2 : p.water_needs === 'low' ? 7 : 4;
        if (p.bed_type === 'container') baseInterval *= 0.6;
        if (p.soil_type === 'sandy') baseInterval *= 0.8;
        if (p.soil_type === 'clay') baseInterval *= 1.4;
        if (avgHighTemp > 90) baseInterval -= 1;
        if (avgHighTemp < 65) baseInterval += 1;

        const isWilting = healthLogs.some(l => l.symptoms?.includes('wilting'));
        if (isWilting) baseInterval -= 1;
        baseInterval = Math.max(1, baseInterval);

        const daysSinceWater = lastWater ? (Date.now() - new Date(lastWater.event_date)) / 86400000 : 99;
        if (daysSinceWater >= baseInterval && recentRain < 0.5) {
          smartTasks.push({
            planting_id: p.id,
            title: `Water ${p.plant_name}`,
            description: `Base interval: ${baseInterval.toFixed(1)} days. Last watered ${lastWater ? Math.floor(daysSinceWater) : 'a long time'} ago.`,
            task_type: 'smart_water',
            priority: isWilting ? 'high' : 'medium',
          });
        }

        const lastPrune = db.prepare(
          "SELECT event_date FROM events WHERE planting_id = ? AND event_type = 'pruning' ORDER BY event_date DESC LIMIT 1"
        ).get(p.id);
        const daysSincePrune = lastPrune ? (Date.now() - new Date(lastPrune.event_date)) / 86400000 : 99;
        if (daysSincePrune > 14 && (p.plant_name.toLowerCase().includes('tomato') || p.plant_name.toLowerCase().includes('basil'))) {
          smartTasks.push({
            planting_id: p.id,
            title: `Prune ${p.plant_name}`,
            description: `Regular pruning maintenance for ${p.plant_name}.`,
            task_type: 'smart_prune',
            priority: 'low',
          });
        }

        const lastFert = db.prepare(
          "SELECT event_date FROM events WHERE planting_id = ? AND event_type = 'fertilizing' ORDER BY event_date DESC LIMIT 1"
        ).get(p.id);
        const daysSinceFert = lastFert ? (Date.now() - new Date(lastFert.event_date)) / 86400000 : 99;
        const flowering = db.prepare("SELECT id FROM events WHERE planting_id = ? AND event_type = 'flowering' LIMIT 1").get(p.id);
        const hasDeficiency = healthLogs.some(l => l.symptoms && (l.symptoms.includes('yellowing leaves') || l.symptoms.includes('stunted')));
        const hasExcessN = healthLogs.some(l => l.symptoms?.includes('lush foliage'));
        if (daysSinceFert > 14 && (flowering || hasDeficiency)) {
          const rec = hasExcessN ? 'zero-N, high-K' : flowering ? 'low-N, high-P/K' : 'balanced';
          smartTasks.push({
            planting_id: p.id,
            title: `Fertilize ${p.plant_name}`,
            description: `${rec} feed recommended based on ${flowering ? 'flowering stage' : 'observed symptoms'}.`,
            task_type: 'smart_fertilize',
            priority: 'medium',
          });
        }
      }
      res.json(smartTasks);
    } catch (e) {
      console.error('[smart-tasks/generate]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
