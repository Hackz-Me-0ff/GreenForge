'use strict';

const { Router } = require('express');

module.exports = function sensorsRoutes(db, auth) {
  const router = Router();

  // GET /api/sensors — list all sensors for user's gardens
  router.get('/', auth, (req, res) => {
    try {
      const sensors = db.prepare(`
        SELECT s.*, g.name as garden_name, b.name as bed_name
        FROM sensors s
        LEFT JOIN gardens g ON s.garden_id = g.id
        LEFT JOIN beds b ON s.bed_id = b.id
        WHERE s.garden_id IN (SELECT id FROM gardens WHERE user_id = ?)
           OR s.garden_id IS NULL
        ORDER BY s.created_at DESC
      `).all(req.user.id);
      res.json(sensors);
    } catch (e) {
      console.error('[sensors/list]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/sensors — register a new sensor
  router.post('/', auth, (req, res) => {
    try {
      const { id, name, sensor_type, garden_id, bed_id, location_description } = req.body;
      if (!id || !name || !sensor_type) return res.status(400).json({ error: 'id, name, and sensor_type required' });
      db.prepare(
        `INSERT OR REPLACE INTO sensors (id, name, sensor_type, garden_id, bed_id, location_description)
         VALUES (?,?,?,?,?,?)`
      ).run(id, name, sensor_type, garden_id || null, bed_id || null, location_description || null);
      res.json(db.prepare('SELECT * FROM sensors WHERE id = ?').get(id));
    } catch (e) {
      console.error('[sensors/create]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE /api/sensors/:id
  router.delete('/:id', auth, (req, res) => {
    try {
      db.prepare('DELETE FROM sensors WHERE id = ?').run(req.params.id);
      db.prepare('DELETE FROM sensor_data WHERE sensor_id = ?').run(req.params.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[sensors/delete]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/sensors/data — query sensor readings
  router.get('/data', auth, (req, res) => {
    try {
      const { sensor_id, garden_id, bed_id, sensor_type, limit = 100 } = req.query;
      let query = 'SELECT * FROM sensor_data WHERE 1=1';
      const params = [];
      if (sensor_id)   { query += ' AND sensor_id = ?';   params.push(sensor_id); }
      if (garden_id)   { query += ' AND garden_id = ?';   params.push(garden_id); }
      if (bed_id)      { query += ' AND bed_id = ?';      params.push(bed_id); }
      if (sensor_type) { query += ' AND sensor_type = ?'; params.push(sensor_type); }
      query += ' ORDER BY timestamp DESC LIMIT ?';
      params.push(Math.min(parseInt(limit), 500));
      res.json(db.prepare(query).all(...params));
    } catch (e) {
      console.error('[sensors/data]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // POST /api/sensors/data — ingest a reading (used by IoT devices / manual entry)
  router.post('/data', (req, res) => {
    try {
      const { sensor_id, sensor_type, value, unit, garden_id, bed_id, timestamp } = req.body;
      if (!sensor_id || !sensor_type || value == null) {
        return res.status(400).json({ error: 'sensor_id, sensor_type, and value required' });
      }

      // Ensure the sensor exists (auto-registration)
      const existing = db.prepare('SELECT id FROM sensors WHERE id = ?').get(sensor_id);
      if (!existing) {
        db.prepare(
          'INSERT INTO sensors (id, name, sensor_type, garden_id, bed_id, is_active) VALUES (?,?,?,?,?,?)'
        ).run(sensor_id, sensor_id, sensor_type, garden_id || null, bed_id || null, 1);
      }

      const result = db.prepare(
        `INSERT INTO sensor_data (sensor_id, sensor_type, value, unit, garden_id, bed_id, timestamp)
         VALUES (?,?,?,?,?,?,?)`
      ).run(
        sensor_id, sensor_type, value, unit || null,
        garden_id || null, bed_id || null,
        timestamp || new Date().toISOString(),
      );
      // Update sensor's last_reading_at
      db.prepare('UPDATE sensors SET last_reading_at = ? WHERE id = ?')
        .run(new Date().toISOString(), sensor_id);
      res.json({ id: result.lastInsertRowid, success: true });
    } catch (e) {
      console.error('[sensors/data/ingest]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // GET /api/sensors/summary — latest reading per sensor
  router.get('/summary', auth, (req, res) => {
    try {
      const summary = db.prepare(`
        SELECT sd.sensor_id, sd.sensor_type, sd.value, sd.unit, sd.timestamp,
               s.name as sensor_name, s.garden_id, s.bed_id,
               g.name as garden_name, b.name as bed_name
        FROM sensor_data sd
        JOIN sensors s ON sd.sensor_id = s.id
        LEFT JOIN gardens g ON s.garden_id = g.id
        LEFT JOIN beds b ON s.bed_id = b.id
        WHERE sd.timestamp = (
          SELECT MAX(timestamp) FROM sensor_data sd2 WHERE sd2.sensor_id = sd.sensor_id
        )
        AND s.garden_id IN (SELECT id FROM gardens WHERE user_id = ?)
        ORDER BY sd.timestamp DESC
      `).all(req.user.id);
      res.json(summary);
    } catch (e) {
      console.error('[sensors/summary]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
