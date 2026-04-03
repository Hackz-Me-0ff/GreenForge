'use strict';

const { Router } = require('express');

module.exports = function bedsRoutes(db, auth) {
  const router = Router();

  // PUT /api/beds/:id
  router.put('/:id', auth, (req, res) => {
    try {
      const {
        name, x, y, width_ft, height_ft, bed_type, color, notes,
        soil_type, drainage, container_size_gal, material,
        container_shape, container_width, container_length,
        container_depth, container_volume_gal,
      } = req.body;
      db.prepare(
        `UPDATE beds SET name=?, x=?, y=?, width_ft=?, height_ft=?, bed_type=?, color=?, notes=?,
         soil_type=?, drainage=?, container_size_gal=?, material=?, container_shape=?,
         container_width=?, container_length=?, container_depth=?, container_volume_gal=?
         WHERE id=?`
      ).run(
        name, x, y, width_ft, height_ft, bed_type, color, notes,
        soil_type, drainage, container_size_gal, material, container_shape,
        container_width, container_length, container_depth, container_volume_gal,
        req.params.id,
      );
      res.json(db.prepare('SELECT * FROM beds WHERE id = ?').get(req.params.id));
    } catch (e) {
      console.error('[beds/update]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // DELETE /api/beds/:id
  router.delete('/:id', auth, (req, res) => {
    try {
      db.prepare('DELETE FROM beds WHERE id = ?').run(req.params.id);
      res.json({ success: true });
    } catch (e) {
      console.error('[beds/delete]', e);
      res.status(500).json({ error: e.message });
    }
  });

  return router;
};
