
const express = require('express');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { initDatabase, seedDatabase } = require('./db/init');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'greenforge-secret-key-change-in-production';

// ── Database ──
const db = initDatabase();
// ── Schema Migrations ──────────────────────────────────────────────────
[
  "ALTER TABLE beds ADD COLUMN soil_type TEXT DEFAULT 'loamy'",
  "ALTER TABLE beds ADD COLUMN drainage TEXT DEFAULT 'good'",
  "ALTER TABLE beds ADD COLUMN material TEXT",
  "ALTER TABLE beds ADD COLUMN container_size_gal REAL",
  "ALTER TABLE plants ADD COLUMN photo_path TEXT",
  "ALTER TABLE plants ADD COLUMN stock_photo_url TEXT",
  "ALTER TABLE plants ADD COLUMN fertilizer_npk TEXT",
  "ALTER TABLE plants ADD COLUMN fertilizer_type TEXT DEFAULT 'either'",
  "ALTER TABLE plants ADD COLUMN fertilizer_interval_days INTEGER",
  "ALTER TABLE plants ADD COLUMN fertilizer_notes TEXT",
  "ALTER TABLE plants ADD COLUMN prune_interval_days INTEGER",
  "ALTER TABLE plants ADD COLUMN prune_notes TEXT",
  "ALTER TABLE plants ADD COLUMN prune_type TEXT",
  "ALTER TABLE plantings ADD COLUMN photo_paths TEXT DEFAULT '[]'",
  `CREATE TABLE IF NOT EXISTS garden_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    garden_id INTEGER NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
    user_id   INTEGER NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
    role TEXT DEFAULT 'member',
    invited_by INTEGER REFERENCES users(id),
    invited_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(garden_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS care_schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    planting_id   INTEGER REFERENCES plantings(id) ON DELETE CASCADE,
    schedule_type TEXT NOT NULL,
    interval_days REAL,
    last_done DATETIME,
    next_due  DATETIME,
    notes TEXT,
    auto_calculated INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`
].forEach(sql => { try { db.exec(sql); } catch(e) {} });

const npkRows = [
  ['Tomato','5-10-10','either',14,'Switch to 5-10-10 once flowering. Liquid gives faster uptake.',7,'Pinch suckers weekly. Remove growth between main stem and branch.','sucker_removal'],
  ['Pepper','5-10-10','either',21,'Low nitrogen — excess N causes bushy plant with no fruit.',30,'Remove first flower bud to encourage branching.','light_shaping'],
  ['Cucumber','5-10-10','liquid',14,'Liquid preferred. Avoid high N after vines run.',14,'Pinch main tip after 5-6 leaves. Remove yellowing leaves.','tip_pinching'],
  ['Squash','10-10-10','granular',21,'Heavy feeder early. Switch to 5-10-10 once flowering.',21,'Remove dead/yellowing leaves for airflow.','cleanup'],
  ['Zucchini','10-10-10','granular',21,'Heavy feeder. Granular side-dress works well.',21,'Remove dead leaves. Cut back vines if overcrowding.','cleanup'],
  ['Pumpkin','10-10-10','granular',21,'Balanced at planting. Switch to 5-10-10 once fruit sets.',30,'Limit to 2-3 fruits per vine.','fruit_thinning'],
  ['Corn','10-10-10','granular',14,'Side-dress when knee high. Repeat when tassels form.',null,null,null],
  ['Bean','0-10-10','either',30,'Nitrogen fixer — do NOT use high-N.',null,'Pinch tips when plants reach desired height.','tip_pinching'],
  ['Pea','0-10-10','either',30,'Nitrogen fixer. Low or zero N.',null,'Pinch tips to promote bushing.','tip_pinching'],
  ['Lettuce','10-5-5','liquid',14,'High N for leafy growth. Fish emulsion every 2 weeks.',14,'Harvest outer leaves regularly.','harvest_pruning'],
  ['Spinach','10-5-5','liquid',14,'High N liquid every 2 weeks.',14,'Pinch flower stalks immediately to extend harvest.','bolt_removal'],
  ['Kale','10-5-5','either',21,'Moderate feeder.',14,'Harvest lowest leaves first. Remove yellowing leaves.','harvest_pruning'],
  ['Carrot','5-10-10','granular',30,'Low N — high N causes forked roots.',null,null,null],
  ['Beet','5-10-10','granular',30,'Low N. Single application at planting.',null,'Thin seedlings to 3-4 inches.','thinning'],
  ['Onion','10-10-10','either',21,'Stop N 4 weeks before harvest to allow bulbing.',null,null,null],
  ['Garlic','10-10-10','either',21,'Feed in early spring. Stop when scapes form.',null,'Remove scapes on hardneck varieties when they curl.','scape_removal'],
  ['Basil','10-5-5','liquid',14,'Liquid every 2 weeks.',14,'Pinch flower buds immediately. Pinch tips to keep bushy.','flower_pinching'],
  ['Mint','5-5-5','liquid',21,'Light feeder.',21,'Cut back by half after first flowering.','cut_back'],
  ['Rosemary','5-5-5','granular',60,'Very light feeder. Twice per season only.',60,'Light shaping after flowering. Never cut into old woody growth.','light_shaping'],
  ['Thyme','5-5-5','granular',60,'Light feeder. Thrives in lean soil.',30,'Trim back one third after flowering.','light_shaping'],
  ['Parsley','10-5-5','liquid',21,'Moderate N for leaf production.',21,'Remove flower stalks to extend harvest.','flower_removal'],
  ['Cilantro','10-5-5','liquid',21,'Bolts quickly in heat.',7,'Pinch flower buds as soon as they appear.','bolt_control'],
  ['Chives','10-5-5','liquid',21,'Moderate N. Fish emulsion works well.',21,'Cut back to 2 inches after flowering.','cut_back'],
  ['Strawberry','10-10-10','granular',30,'Avoid high N in summer. Switch to 5-10-10 before fruiting.',14,'Remove runners unless propagating.','runner_removal'],
  ['Eggplant','10-10-10','either',14,'Balanced early, switch to 5-10-10 after flowering.',30,'Thin to 5-6 main branches. Remove suckers.','sucker_removal'],
  ['Broccoli','10-5-5','either',21,'High N for head development.',null,'Remove side shoots after main head harvested.','side_shoot_management'],
  ['Cabbage','10-5-5','either',21,'High N for head development.',null,'Remove outer damaged leaves.','cleanup'],
  ['Watermelon','5-10-10','either',14,'Low N, high P and K.',21,'Limit to 2-3 fruits per vine.','fruit_thinning'],
  ['Cantaloupe','5-10-10','either',14,'Same as watermelon.',21,'Limit to 3-4 fruits per vine.','fruit_thinning'],
  ['Marigold','5-10-5','liquid',21,'Moderate P for bloom. Avoid high N.',14,'Deadhead spent blooms weekly.','deadheading'],
];
const updNpk = db.prepare('UPDATE plants SET fertilizer_npk=?,fertilizer_type=?,fertilizer_interval_days=?,fertilizer_notes=?,prune_interval_days=?,prune_notes=?,prune_type=? WHERE name LIKE ? AND fertilizer_npk IS NULL');
for (const [name,npk,ft,fi,fn,pi,pn,pt] of npkRows) {
  updNpk.run(npk,ft,fi??null,fn??null,pi??null,pn??null,pt??null,'%'+name+'%');
}
seedDatabase(db);

// ── Middleware ──
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Photo upload config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, 'public', 'img')),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// ── Auth Middleware ──
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET);
    req.user = decoded;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// Optional auth - attaches user if token present but doesn't block
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(header.slice(7), JWT_SECRET);
    } catch (e) { /* ignore */ }
  }
  next();
}

// ════════════════════════════════════════
// AUTH ROUTES
// ════════════════════════════════════════

app.post('/api/auth/register', (req, res) => {
  try {
    const { username, password, email } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) return res.status(409).json({ error: 'Username already exists' });
    const hash = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (username, password_hash, email) VALUES (?, ?, ?)').run(username, hash, email || null);
    const token = jwt.sign({ id: result.lastInsertRowid, username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: result.lastInsertRowid, username, email } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, username: user.username, email: user.email, frost_date_spring: user.frost_date_spring, frost_date_fall: user.frost_date_fall, zip_code: user.zip_code, zone: user.zone } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/auth/me', auth, (req, res) => {
  const user = db.prepare('SELECT id, username, email, frost_date_spring, frost_date_fall, zip_code, zone FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

app.put('/api/auth/settings', auth, (req, res) => {
  const { frost_date_spring, frost_date_fall, zip_code, zone, email } = req.body;
  db.prepare(`UPDATE users SET frost_date_spring=?, frost_date_fall=?, zip_code=?, zone=?, email=? WHERE id=?`)
    .run(frost_date_spring, frost_date_fall, zip_code, zone, email, req.user.id);
  res.json({ success: true });
});

// ════════════════════════════════════════
// DASHBOARD
// ════════════════════════════════════════

app.get('/api/dashboard', auth, (req, res) => {
  try {
    const gardens = db.prepare('SELECT COUNT(*) as count FROM gardens WHERE user_id = ?').get(req.user.id);
    const plantings = db.prepare('SELECT COUNT(*) as count FROM plantings WHERE user_id = ?').get(req.user.id);
    const pendingTasks = db.prepare('SELECT COUNT(*) as count FROM tasks WHERE user_id = ? AND completed = 0').get(req.user.id);
    const recentHarvests = db.prepare(`SELECT h.*, p.name as plant_name FROM harvests h JOIN plants p ON h.plant_id = p.id WHERE h.user_id = ? ORDER BY h.harvest_date DESC LIMIT 5`).all(req.user.id);
    const upcomingTasks = db.prepare(`SELECT t.*, g.name as garden_name FROM tasks t LEFT JOIN gardens g ON t.garden_id = g.id WHERE t.user_id = ? AND t.completed = 0 ORDER BY t.due_date ASC LIMIT 8`).all(req.user.id);
    const recentEvents = db.prepare(`SELECT e.*, p.name as plant_name FROM events e JOIN plants p ON e.plant_id = p.id WHERE e.user_id = ? ORDER BY e.event_date DESC LIMIT 8`).all(req.user.id);
    const totalHarvest = db.prepare(`SELECT COALESCE(SUM(quantity), 0) as total FROM harvests WHERE user_id = ? AND harvest_date >= date('now', '-1 year')`).get(req.user.id);
    const activePlantings = db.prepare(`SELECT COUNT(*) as count FROM plantings WHERE user_id = ? AND status IN ('planted', 'growing')`).get(req.user.id);

    res.json({
      stats: {
        gardens: gardens.count,
        plantings: plantings.count,
        activePlantings: activePlantings.count,
        pendingTasks: pendingTasks.count,
        totalHarvestLbs: totalHarvest.total
      },
      recentHarvests,
      upcomingTasks,
      recentEvents
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ════════════════════════════════════════
// GARDENS
// ════════════════════════════════════════

app.get('/api/gardens', auth, (req, res) => {
  const gardens = db.prepare('SELECT * FROM gardens WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json(gardens);
});

app.post('/api/gardens', auth, (req, res) => {
  const { name, description, width_ft, height_ft } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  const result = db.prepare('INSERT INTO gardens (user_id, name, description, width_ft, height_ft) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, name, description || null, width_ft || 20, height_ft || 20);
  const garden = db.prepare('SELECT * FROM gardens WHERE id = ?').get(result.lastInsertRowid);
  res.json(garden);
});

app.put('/api/gardens/:id', auth, (req, res) => {
  const { name, description, width_ft, height_ft } = req.body;
  db.prepare('UPDATE gardens SET name=?, description=?, width_ft=?, height_ft=? WHERE id=? AND user_id=?')
    .run(name, description, width_ft, height_ft, req.params.id, req.user.id);
  const garden = db.prepare('SELECT * FROM gardens WHERE id = ?').get(req.params.id);
  res.json(garden);
});

app.delete('/api/gardens/:id', auth, (req, res) => {
  db.prepare('DELETE FROM gardens WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// ════════════════════════════════════════
// BEDS
// ════════════════════════════════════════

app.get('/api/gardens/:gardenId/beds', auth, (req, res) => {
  const beds = db.prepare('SELECT * FROM beds WHERE garden_id = ? ORDER BY name').all(req.params.gardenId);
  // Attach plantings with plant info to each bed
  for (const bed of beds) {
    bed.plantings = db.prepare(`SELECT pl.*, p.name as plant_name, p.variety, p.category, p.spacing_in,
      p.days_to_maturity_min, p.days_to_maturity_max
      FROM plantings pl JOIN plants p ON pl.plant_id = p.id WHERE pl.bed_id = ?`).all(bed.id);
  }
  res.json(beds);
});

app.post('/api/gardens/:gardenId/beds', auth, (req, res) => {
  const { name, x, y, width_ft, height_ft, bed_type, color, notes, soil_type, drainage, container_size_gal, material } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  const cg = container_size_gal != null && container_size_gal !== '' ? parseFloat(container_size_gal) : null;
  const result = db.prepare(`INSERT INTO beds (garden_id, name, x, y, width_ft, height_ft, bed_type, color, notes, soil_type, drainage, container_size_gal, material)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(req.params.gardenId, name, x || 0, y || 0, width_ft || 4, height_ft || 8, bed_type || 'raised', color || '#4a7c59', notes || null,
      soil_type || 'loamy', drainage || 'good', cg, material || null);
  const bed = db.prepare('SELECT * FROM beds WHERE id = ?').get(result.lastInsertRowid);
  res.json(bed);
});

app.put('/api/beds/:id', auth, (req, res) => {
  const { name, x, y, width_ft, height_ft, bed_type, color, notes, soil_type, drainage, container_size_gal, material } = req.body;
  db.prepare('UPDATE beds SET name=?, x=?, y=?, width_ft=?, height_ft=?, bed_type=?, color=?, notes=?, soil_type=?, drainage=?, container_size_gal=?, material=? WHERE id=?')
    .run(name, x, y, width_ft, height_ft, bed_type, color, notes, soil_type, drainage, container_size_gal, material, req.params.id);
  const bed = db.prepare('SELECT * FROM beds WHERE id = ?').get(req.params.id);
  res.json(bed);
});

app.delete('/api/beds/:id', auth, (req, res) => {
  db.prepare('DELETE FROM beds WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ════════════════════════════════════════
// PLANTS DATABASE
// ════════════════════════════════════════

app.get('/api/plants', optionalAuth, (req, res) => {
  const { search, category, limit, offset } = req.query;
  let where = '(is_custom = 0';
  const params = [];
  if (req.user) {
    where += ' OR user_id = ?';
    params.push(req.user.id);
  }
  where += ')';
  if (search) { where += ' AND (name LIKE ? OR variety LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (category) { where += ' AND category = ?'; params.push(category); }
  const total = db.prepare(`SELECT COUNT(*) as n FROM plants WHERE ${where}`).get(...params).n;
  let query = `SELECT * FROM plants WHERE ${where} ORDER BY name, variety`;
  const selectParams = [...params];
  const lim = limit != null && limit !== '' ? Math.min(parseInt(limit, 10) || 24, 200) : null;
  const off = parseInt(offset, 10) || 0;
  if (lim != null) {
    query += ' LIMIT ? OFFSET ?';
    selectParams.push(lim, off);
    const rows = db.prepare(query).all(...selectParams);
    return res.json({ plants: rows, total });
  }
  res.json(db.prepare(query).all(...selectParams));
});

app.get('/api/plants/:id', optionalAuth, (req, res) => {
  const plant = db.prepare('SELECT * FROM plants WHERE id = ?').get(req.params.id);
  if (!plant) return res.status(404).json({ error: 'Plant not found' });
  // Get companions
  const companions = db.prepare(`SELECT c.*, p.name as companion_name, p.variety as companion_variety
    FROM companions c JOIN plants p ON c.companion_plant_id = p.id WHERE c.plant_id = ?`).all(req.params.id);
  plant.companions = companions;
  res.json(plant);
});

app.post('/api/plants', auth, (req, res) => {
  const { name, variety, category, days_to_maturity_min, days_to_maturity_max, spacing_in, row_spacing_in,
    planting_depth_in, sun_requirement, water_needs, description, seed_start_indoor_weeks,
    transplant_after_frost_weeks, direct_sow_after_frost_weeks } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  const result = db.prepare(`INSERT INTO plants (name, variety, category, days_to_maturity_min, days_to_maturity_max,
    spacing_in, row_spacing_in, planting_depth_in, sun_requirement, water_needs, description,
    seed_start_indoor_weeks, transplant_after_frost_weeks, direct_sow_after_frost_weeks, is_custom, user_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`)
    .run(name, variety, category || 'vegetable', days_to_maturity_min, days_to_maturity_max, spacing_in,
      row_spacing_in, planting_depth_in, sun_requirement || 'full_sun', water_needs || 'moderate',
      description, seed_start_indoor_weeks, transplant_after_frost_weeks, direct_sow_after_frost_weeks, req.user.id);
  res.json(db.prepare('SELECT * FROM plants WHERE id = ?').get(result.lastInsertRowid));
});

app.put('/api/plants/:id', auth, (req, res) => {
  const existing = db.prepare('SELECT * FROM plants WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Plant not found' });
  if (!existing.is_custom || existing.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Only your custom plants can be edited' });
  }
  const { name, variety, category, days_to_maturity_min, days_to_maturity_max, spacing_in, row_spacing_in,
    planting_depth_in, sun_requirement, water_needs, description, seed_start_indoor_weeks,
    transplant_after_frost_weeks, direct_sow_after_frost_weeks } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  db.prepare(`UPDATE plants SET name=?, variety=?, category=?, days_to_maturity_min=?, days_to_maturity_max=?,
    spacing_in=?, row_spacing_in=?, planting_depth_in=?, sun_requirement=?, water_needs=?, description=?,
    seed_start_indoor_weeks=?, transplant_after_frost_weeks=?, direct_sow_after_frost_weeks=? WHERE id=?`)
    .run(name, variety || null, category || 'vegetable', days_to_maturity_min, days_to_maturity_max, spacing_in,
      row_spacing_in, planting_depth_in, sun_requirement || 'full_sun', water_needs || 'moderate',
      description || null, seed_start_indoor_weeks, transplant_after_frost_weeks, direct_sow_after_frost_weeks,
      req.params.id);
  res.json(db.prepare('SELECT * FROM plants WHERE id = ?').get(req.params.id));
});

// ════════════════════════════════════════
// COMPANION PLANTING
// ════════════════════════════════════════

app.get('/api/companions/:plantId', optionalAuth, (req, res) => {
  const beneficial = db.prepare(`SELECT c.*, p.name, p.variety FROM companions c JOIN plants p ON c.companion_plant_id = p.id
    WHERE c.plant_id = ? AND c.relationship = 'beneficial'`).all(req.params.plantId);
  const antagonist = db.prepare(`SELECT c.*, p.name, p.variety FROM companions c JOIN plants p ON c.companion_plant_id = p.id
    WHERE c.plant_id = ? AND c.relationship = 'antagonist'`).all(req.params.plantId);
  res.json({ beneficial, antagonist });
});

app.get('/api/companions/check-bed/:bedId/:plantId', auth, (req, res) => {
  // Get all plants in the bed
  const bedPlants = db.prepare(`SELECT DISTINCT p.id, p.name FROM plantings pl JOIN plants p ON pl.plant_id = p.id WHERE pl.bed_id = ?`).all(req.params.bedId);
  const targetPlantId = parseInt(req.params.plantId);

  const goodCompanions = [];
  const badCompanions = [];

  for (const bp of bedPlants) {
    if (bp.id === targetPlantId) continue;
    const rel = db.prepare(`SELECT relationship, notes FROM companions WHERE plant_id = ? AND companion_plant_id = ?`).get(targetPlantId, bp.id);
    if (rel) {
      if (rel.relationship === 'beneficial') goodCompanions.push({ ...bp, notes: rel.notes });
      else badCompanions.push({ ...bp, notes: rel.notes });
    }
  }

  // Suggest companions not already in bed
  const suggestions = db.prepare(`SELECT c.companion_plant_id, p.name, p.variety, c.notes
    FROM companions c JOIN plants p ON c.companion_plant_id = p.id
    WHERE c.plant_id = ? AND c.relationship = 'beneficial'
    AND c.companion_plant_id NOT IN (SELECT plant_id FROM plantings WHERE bed_id = ?)
    LIMIT 10`).all(targetPlantId, req.params.bedId);

  res.json({ goodCompanions, badCompanions, suggestions });
});

app.get('/api/companions/suggest-for-bed/:bedId', auth, (req, res) => {
  // Get all plants currently in the bed
  const bedPlantIds = db.prepare(`SELECT DISTINCT plant_id FROM plantings WHERE bed_id = ?`).all(req.params.bedId).map(r => r.plant_id);
  if (bedPlantIds.length === 0) return res.json([]);

  // Find plants that are beneficial to the most plants in the bed
  const placeholders = bedPlantIds.map(() => '?').join(',');
  const suggestions = db.prepare(`
    SELECT p.id, p.name, p.variety, COUNT(*) as match_count, GROUP_CONCAT(p2.name, ', ') as benefits
    FROM companions c
    JOIN plants p ON c.companion_plant_id = p.id
    JOIN plants p2 ON c.plant_id = p2.id
    WHERE c.plant_id IN (${placeholders})
    AND c.relationship = 'beneficial'
    AND c.companion_plant_id NOT IN (${placeholders})
    GROUP BY c.companion_plant_id
    ORDER BY match_count DESC
    LIMIT 10
  `).all(...bedPlantIds, ...bedPlantIds);

  res.json(suggestions);
});

// ════════════════════════════════════════
// PLANTINGS
// ════════════════════════════════════════

app.get('/api/plantings', auth, (req, res) => {
  const { garden_id, bed_id, status } = req.query;
  let query = `SELECT pl.*, p.name as plant_name, p.variety, p.category, p.days_to_maturity_min, p.days_to_maturity_max,
    b.name as bed_name, g.name as garden_name
    FROM plantings pl JOIN plants p ON pl.plant_id = p.id
    LEFT JOIN beds b ON pl.bed_id = b.id
    LEFT JOIN gardens g ON pl.garden_id = g.id
    WHERE pl.user_id = ?`;
  const params = [req.user.id];
  if (garden_id) { query += ' AND pl.garden_id = ?'; params.push(garden_id); }
  if (bed_id) { query += ' AND pl.bed_id = ?'; params.push(bed_id); }
  if (status) { query += ' AND pl.status = ?'; params.push(status); }
  query += ' ORDER BY pl.created_at DESC';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/plantings', auth, (req, res) => {
  const { bed_id, plant_id, garden_id, quantity, seed_start_date, transplant_date, harvest_date,
    succession_interval_days, succession_count, status, notes, position_x, position_y } = req.body;
  if (!plant_id || !garden_id) return res.status(400).json({ error: 'plant_id and garden_id required' });

  const result = db.prepare(`INSERT INTO plantings (bed_id, plant_id, garden_id, user_id, quantity, seed_start_date,
    transplant_date, harvest_date, succession_interval_days, succession_count, status, notes, position_x, position_y)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(bed_id || null, plant_id, garden_id, req.user.id, quantity || 1, seed_start_date || null,
      transplant_date || null, harvest_date || null, succession_interval_days || null,
      succession_count || 1, status || 'planned', notes || null, position_x || null, position_y || null);

  // Auto-generate tasks from planting dates
  const planting = db.prepare(`SELECT pl.*, p.name as plant_name FROM plantings pl JOIN plants p ON pl.plant_id = p.id WHERE pl.id = ?`).get(result.lastInsertRowid);
  if (planting.seed_start_date) {
    db.prepare(`INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority)
      VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, garden_id, planting.id, `Start ${planting.plant_name} seeds indoors`, 'Begin seed starting indoors under grow lights', planting.seed_start_date, 'auto', 'high');
  }
  if (planting.transplant_date) {
    db.prepare(`INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority)
      VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, garden_id, planting.id, `Transplant ${planting.plant_name} outdoors`, 'Transplant seedlings to garden bed', planting.transplant_date, 'auto', 'high');
  }
  if (planting.harvest_date) {
    db.prepare(`INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority)
      VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, garden_id, planting.id, `Harvest ${planting.plant_name}`, 'Expected harvest date', planting.harvest_date, 'auto', 'medium');
  }

  res.json(planting);
});

app.put('/api/plantings/:id', auth, (req, res) => {
  const { bed_id, quantity, seed_start_date, transplant_date, harvest_date, actual_harvest_date,
    succession_interval_days, succession_count, status, notes, position_x, position_y } = req.body;
  db.prepare(`UPDATE plantings SET bed_id=?, quantity=?, seed_start_date=?, transplant_date=?, harvest_date=?,
    actual_harvest_date=?, succession_interval_days=?, succession_count=?, status=?, notes=?, position_x=?, position_y=?
    WHERE id=? AND user_id=?`)
    .run(bed_id, quantity, seed_start_date, transplant_date, harvest_date, actual_harvest_date,
      succession_interval_days, succession_count, status, notes, position_x, position_y, req.params.id, req.user.id);
  res.json(db.prepare('SELECT * FROM plantings WHERE id = ?').get(req.params.id));
});

app.delete('/api/plantings/:id', auth, (req, res) => {
  db.prepare('DELETE FROM plantings WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// ════════════════════════════════════════
// EVENTS (Plant Care Logger)
// ════════════════════════════════════════

app.get('/api/events', auth, (req, res) => {
  const { planting_id, plant_id, event_type, from_date, to_date } = req.query;
  let query = `SELECT e.*, p.name as plant_name, p.variety as plant_variety,
    pl.id as planting_id_ref, b.name as bed_name
    FROM events e
    JOIN plants p ON e.plant_id = p.id
    LEFT JOIN plantings pl ON e.planting_id = pl.id
    LEFT JOIN beds b ON pl.bed_id = b.id
    WHERE e.user_id = ?`;
  const params = [req.user.id];
  if (planting_id) { query += ' AND e.planting_id = ?'; params.push(planting_id); }
  if (plant_id) { query += ' AND e.plant_id = ?'; params.push(plant_id); }
  if (event_type) { query += ' AND e.event_type = ?'; params.push(event_type); }
  if (from_date) { query += ' AND e.event_date >= ?'; params.push(from_date); }
  if (to_date) { query += ' AND e.event_date <= ?'; params.push(to_date); }
  query += ' ORDER BY e.event_date DESC';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/events', auth, upload.single('photo'), (req, res) => {
  const { planting_id, plant_id, event_type, notes, event_date } = req.body;
  if (!event_type) return res.status(400).json({ error: 'event_type required' });
  const actualPlantId = plant_id || (planting_id ? db.prepare('SELECT plant_id FROM plantings WHERE id=?').get(planting_id)?.plant_id : null);
  if (!actualPlantId) return res.status(400).json({ error: 'plant_id or valid planting_id required' });
  const photoPath = req.file ? `/img/${req.file.filename}` : null;
  const result = db.prepare(`INSERT INTO events (planting_id, plant_id, user_id, event_type, notes, photo_path, event_date)
    VALUES (?,?,?,?,?,?,?)`).run(planting_id || null, actualPlantId, req.user.id, event_type, notes || null, photoPath, event_date || new Date().toISOString());
  res.json(db.prepare('SELECT * FROM events WHERE id = ?').get(result.lastInsertRowid));
});

app.delete('/api/events/:id', auth, (req, res) => {
  db.prepare('DELETE FROM events WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// Get reminders: plants that haven't had certain events recently
app.get('/api/events/reminders', auth, (req, res) => {
  const reminders = db.prepare(`
    SELECT pl.id as planting_id, p.name as plant_name, p.variety, b.name as bed_name,
      MAX(CASE WHEN e.event_type = 'watering' THEN e.event_date END) as last_watered,
      MAX(CASE WHEN e.event_type = 'fertilizing' THEN e.event_date END) as last_fertilized,
      julianday('now') - julianday(MAX(CASE WHEN e.event_type = 'watering' THEN e.event_date END)) as days_since_water,
      julianday('now') - julianday(MAX(CASE WHEN e.event_type = 'fertilizing' THEN e.event_date END)) as days_since_fertilize
    FROM plantings pl
    JOIN plants p ON pl.plant_id = p.id
    LEFT JOIN beds b ON pl.bed_id = b.id
    LEFT JOIN events e ON e.planting_id = pl.id
    WHERE pl.user_id = ? AND pl.status IN ('planted', 'growing')
    GROUP BY pl.id
    HAVING days_since_water > 3 OR days_since_water IS NULL OR days_since_fertilize > 14 OR days_since_fertilize IS NULL
    ORDER BY days_since_water DESC
  `).all(req.user.id);
  res.json(reminders);
});

// ════════════════════════════════════════
// TASKS
// ════════════════════════════════════════

app.get('/api/tasks', auth, (req, res) => {
  const { completed, garden_id, from_date, to_date } = req.query;
  let query = `SELECT t.*, g.name as garden_name,
    pl.id as planting_ref, p.name as plant_name
    FROM tasks t
    LEFT JOIN gardens g ON t.garden_id = g.id
    LEFT JOIN plantings pl ON t.planting_id = pl.id
    LEFT JOIN plants p ON pl.plant_id = p.id
    WHERE t.user_id = ?`;
  const params = [req.user.id];
  if (completed !== undefined) { query += ' AND t.completed = ?'; params.push(parseInt(completed)); }
  if (garden_id) { query += ' AND t.garden_id = ?'; params.push(garden_id); }
  if (from_date) { query += ' AND t.due_date >= ?'; params.push(from_date); }
  if (to_date) { query += ' AND t.due_date <= ?'; params.push(to_date); }
  query += ' ORDER BY t.completed ASC, t.due_date ASC';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/tasks', auth, (req, res) => {
  const { garden_id, planting_id, title, description, due_date, task_type, priority } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });
  const result = db.prepare(`INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority)
    VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, garden_id || null, planting_id || null, title, description || null, due_date || null, task_type || 'manual', priority || 'medium');
  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid));
});

app.put('/api/tasks/:id', auth, (req, res) => {
  const { title, description, due_date, completed, priority } = req.body;
  if (completed !== undefined) {
    db.prepare('UPDATE tasks SET completed=?, completed_at=? WHERE id=? AND user_id=?')
      .run(completed ? 1 : 0, completed ? new Date().toISOString() : null, req.params.id, req.user.id);
  }
  if (title !== undefined) {
    db.prepare('UPDATE tasks SET title=?, description=?, due_date=?, priority=? WHERE id=? AND user_id=?')
      .run(title, description, due_date, priority, req.params.id, req.user.id);
  }
  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id));
});

app.delete('/api/tasks/:id', auth, (req, res) => {
  db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// ════════════════════════════════════════
// JOURNAL
// ════════════════════════════════════════

app.get('/api/journal', auth, (req, res) => {
  const { garden_id, search, tags } = req.query;
  let query = `SELECT j.*, g.name as garden_name, b.name as bed_name, p.name as plant_name
    FROM journal_entries j
    LEFT JOIN gardens g ON j.garden_id = g.id
    LEFT JOIN beds b ON j.bed_id = b.id
    LEFT JOIN plantings pl ON j.planting_id = pl.id
    LEFT JOIN plants p ON pl.plant_id = p.id
    WHERE j.user_id = ?`;
  const params = [req.user.id];
  if (garden_id) { query += ' AND j.garden_id = ?'; params.push(garden_id); }
  if (search) { query += ' AND (j.title LIKE ? OR j.content LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (tags) { query += ' AND j.tags LIKE ?'; params.push(`%${tags}%`); }
  query += ' ORDER BY j.entry_date DESC';
  const jlim = parseInt(req.query.limit, 10);
  if (jlim > 0) { query += ' LIMIT ?'; params.push(Math.min(jlim, 500)); }
  res.json(db.prepare(query).all(...params));
});

app.post('/api/journal', auth, upload.single('photo'), (req, res) => {
  const { garden_id, bed_id, planting_id, title, content, tags, entry_date } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });
  const photoPath = req.file ? `/img/${req.file.filename}` : null;
  const result = db.prepare(`INSERT INTO journal_entries (user_id, garden_id, bed_id, planting_id, title, content, photo_path, tags, entry_date)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(req.user.id, garden_id || null, bed_id || null, planting_id || null, title, content || null, photoPath, tags || null, entry_date || new Date().toISOString().split('T')[0]);
  res.json(db.prepare('SELECT * FROM journal_entries WHERE id = ?').get(result.lastInsertRowid));
});

app.put('/api/journal/:id', auth, (req, res) => {
  const existing = db.prepare('SELECT * FROM journal_entries WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const { title, content, tags, garden_id, bed_id, planting_id, entry_date } = req.body;
  db.prepare('UPDATE journal_entries SET title=?, content=?, tags=?, garden_id=?, bed_id=?, planting_id=?, entry_date=? WHERE id=? AND user_id=?')
    .run(
      title != null ? title : existing.title,
      content !== undefined ? content : existing.content,
      tags !== undefined ? tags : existing.tags,
      garden_id !== undefined ? garden_id : existing.garden_id,
      bed_id !== undefined ? bed_id : existing.bed_id,
      planting_id !== undefined ? planting_id : existing.planting_id,
      entry_date != null ? entry_date : existing.entry_date,
      req.params.id,
      req.user.id
    );
  res.json(db.prepare('SELECT * FROM journal_entries WHERE id = ?').get(req.params.id));
});

app.delete('/api/journal/:id', auth, (req, res) => {
  db.prepare('DELETE FROM journal_entries WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// ════════════════════════════════════════
// HARVESTS
// ════════════════════════════════════════

app.get('/api/harvests', auth, (req, res) => {
  const { year, plant_id } = req.query;
  let query = `SELECT h.*, p.name as plant_name, p.variety, g.name as garden_name
    FROM harvests h JOIN plants p ON h.plant_id = p.id
    LEFT JOIN gardens g ON h.garden_id = g.id
    WHERE h.user_id = ?`;
  const params = [req.user.id];
  if (year) { query += ` AND strftime('%Y', h.harvest_date) = ?`; params.push(year); }
  if (plant_id) { query += ' AND h.plant_id = ?'; params.push(plant_id); }
  query += ' ORDER BY h.harvest_date DESC';
  const hlim = parseInt(req.query.limit, 10);
  if (hlim > 0) { query += ' LIMIT ?'; params.push(Math.min(hlim, 500)); }
  res.json(db.prepare(query).all(...params));
});

app.put('/api/harvests/:id', auth, (req, res) => {
  const row = db.prepare('SELECT * FROM harvests WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: 'Harvest not found' });
  const { harvest_date, garden_id, quantity, unit, quality, notes } = req.body;
  db.prepare(`UPDATE harvests SET harvest_date=?, garden_id=?, quantity=?, unit=?, quality=?, notes=?
    WHERE id=? AND user_id=?`)
    .run(
      harvest_date != null ? harvest_date : row.harvest_date,
      garden_id !== undefined ? garden_id : row.garden_id,
      quantity != null ? quantity : row.quantity,
      unit != null ? unit : row.unit,
      quality != null ? quality : row.quality,
      notes !== undefined ? notes : row.notes,
      req.params.id,
      req.user.id
    );
  const h = db.prepare(`SELECT h.*, p.name as plant_name, p.variety, g.name as garden_name
    FROM harvests h JOIN plants p ON h.plant_id = p.id
    LEFT JOIN gardens g ON h.garden_id = g.id WHERE h.id = ?`).get(req.params.id);
  res.json(h);
});

app.get('/api/harvests/summary', auth, (req, res) => {
  const byPlant = db.prepare(`SELECT p.name, p.variety, SUM(h.quantity) as total, h.unit,
    COUNT(*) as harvest_count, MIN(h.harvest_date) as first_harvest, MAX(h.harvest_date) as last_harvest,
    strftime('%Y', h.harvest_date) as year
    FROM harvests h JOIN plants p ON h.plant_id = p.id
    WHERE h.user_id = ?
    GROUP BY p.id, strftime('%Y', h.harvest_date)
    ORDER BY year DESC, total DESC`).all(req.user.id);

  const byMonth = db.prepare(`SELECT strftime('%Y-%m', h.harvest_date) as month, SUM(h.quantity) as total
    FROM harvests h WHERE h.user_id = ?
    GROUP BY month ORDER BY month`).all(req.user.id);

  const byYear = db.prepare(`SELECT strftime('%Y', h.harvest_date) as year, SUM(h.quantity) as total, COUNT(*) as count
    FROM harvests h WHERE h.user_id = ?
    GROUP BY year ORDER BY year`).all(req.user.id);

  res.json({ byPlant, byMonth, byYear });
});

app.post('/api/harvests', auth, (req, res) => {
  const { planting_id, plant_id, garden_id, quantity, unit, harvest_date, quality, notes } = req.body;
  if (!plant_id || !quantity) return res.status(400).json({ error: 'plant_id and quantity required' });
  const result = db.prepare(`INSERT INTO harvests (user_id, planting_id, plant_id, garden_id, quantity, unit, harvest_date, quality, notes)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(req.user.id, planting_id || null, plant_id, garden_id || null, quantity, unit || 'lbs', harvest_date || new Date().toISOString().split('T')[0], quality || 'good', notes || null);
  res.json(db.prepare('SELECT * FROM harvests WHERE id = ?').get(result.lastInsertRowid));
});

app.delete('/api/harvests/:id', auth, (req, res) => {
  db.prepare('DELETE FROM harvests WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// ════════════════════════════════════════
// SENSORS (IoT-Ready API)
// ════════════════════════════════════════

app.get('/api/sensors', optionalAuth, (req, res) => {
  const sensors = db.prepare('SELECT * FROM sensors ORDER BY name').all();
  for (const s of sensors) {
    const latest = db.prepare('SELECT value, unit, timestamp FROM sensor_data WHERE sensor_id = ? ORDER BY timestamp DESC LIMIT 1').get(s.id);
    s.latest_reading = latest || null;
  }
  res.json(sensors);
});

app.post('/api/sensors/data', (req, res) => {
  // IoT endpoint - no auth required for sensor data ingestion
  const { sensor_id, type, value, timestamp, garden_id, bed_id, unit } = req.body;
  if (!sensor_id || !type || value === undefined) {
    return res.status(400).json({ error: 'sensor_id, type, and value required' });
  }
  // Upsert sensor if new
  const existing = db.prepare('SELECT id FROM sensors WHERE id = ?').get(sensor_id);
  if (!existing) {
    db.prepare('INSERT INTO sensors (id, name, sensor_type) VALUES (?, ?, ?)').run(sensor_id, sensor_id, type);
  }
  db.prepare('UPDATE sensors SET last_reading_at = datetime("now") WHERE id = ?').run(sensor_id);
  const result = db.prepare(`INSERT INTO sensor_data (sensor_id, sensor_type, value, unit, timestamp, garden_id, bed_id)
    VALUES (?,?,?,?,?,?,?)`).run(sensor_id, type, value, unit || null, timestamp || new Date().toISOString(), garden_id || null, bed_id || null);
  res.json({ success: true, id: result.lastInsertRowid });
});

app.get('/api/sensors/data', optionalAuth, (req, res) => {
  const { sensor_id, from, to, limit: lim } = req.query;
  let query = 'SELECT * FROM sensor_data WHERE 1=1';
  const params = [];
  if (sensor_id) { query += ' AND sensor_id = ?'; params.push(sensor_id); }
  if (from) { query += ' AND timestamp >= ?'; params.push(from); }
  if (to) { query += ' AND timestamp <= ?'; params.push(to); }
  query += ' ORDER BY timestamp DESC';
  if (lim) { query += ' LIMIT ?'; params.push(parseInt(lim)); }
  else { query += ' LIMIT 500'; }
  res.json(db.prepare(query).all(...params));
});

// ════════════════════════════════════════
// CALENDAR DATA
// ════════════════════════════════════════

app.get('/api/calendar', auth, (req, res) => {
  const { year, month } = req.query;
  let query = `SELECT pl.*, p.name as plant_name, p.variety, p.category,
    b.name as bed_name, g.name as garden_name
    FROM plantings pl
    JOIN plants p ON pl.plant_id = p.id
    LEFT JOIN beds b ON pl.bed_id = b.id
    LEFT JOIN gardens g ON pl.garden_id = g.id
    WHERE pl.user_id = ?`;
  const params = [req.user.id];
  if (year) {
    query += ` AND (strftime('%Y', pl.seed_start_date) = ? OR strftime('%Y', pl.transplant_date) = ? OR strftime('%Y', pl.harvest_date) = ?)`;
    params.push(year, year, year);
  }
  query += ' ORDER BY pl.seed_start_date, pl.transplant_date, pl.harvest_date';
  const plantings = db.prepare(query).all(...params);

  // Also get tasks
  let taskQuery = `SELECT * FROM tasks WHERE user_id = ?`;
  const taskParams = [req.user.id];
  if (year) {
    taskQuery += ` AND strftime('%Y', due_date) = ?`;
    taskParams.push(year);
  }
  taskQuery += ' ORDER BY due_date';
  const tasks = db.prepare(taskQuery).all(...taskParams);

  res.json({ plantings, tasks });
});

// ════════════════════════════════════════
// PHOTO UPLOAD
// ════════════════════════════════════════

app.post('/api/upload', auth, upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const fp=`/img/${req.file.filename}`; res.json({ path: fp, url: fp });
});

// ════════════════════════════════════════
// SPA FALLBACK
// ════════════════════════════════════════

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start Server ──

// ── Upload fix ───────────────────────────────────────────────────────────
// (handled inline below via sed)

// ── Password Change ──────────────────────────────────────────────────────
app.put('/api/auth/password', auth, (req, res) => {
  const { current_password, new_password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!bcrypt.compareSync(current_password, user.password_hash))
    return res.status(400).json({ error: 'Current password incorrect' });
  if (!new_password || new_password.length < 6)
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  db.prepare('UPDATE users SET password_hash=? WHERE id=?')
    .run(bcrypt.hashSync(new_password, 10), req.user.id);
  res.json({ success: true });
});

// ── Garden Members ───────────────────────────────────────────────────────
app.get('/api/gardens/:id/members', auth, (req, res) => {
  const garden = db.prepare('SELECT * FROM gardens WHERE id=?').get(req.params.id);
  if (!garden) return res.status(404).json({ error: 'Not found' });
  const owner = db.prepare('SELECT id as user_id, username, "owner" as role FROM users WHERE id=?').get(garden.user_id);
  const members = db.prepare('SELECT gm.user_id, u.username, gm.role FROM garden_members gm JOIN users u ON gm.user_id=u.id WHERE gm.garden_id=?').all(req.params.id);
  res.json([owner, ...members]);
});
app.post('/api/gardens/:id/members', auth, (req, res) => {
  const { username, role } = req.body;
  const garden = db.prepare('SELECT * FROM gardens WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!garden) return res.status(403).json({ error: 'Not your garden' });
  const user = db.prepare('SELECT * FROM users WHERE username=?').get(username);
  if (!user) return res.status(404).json({ error: 'User not found' });
  try {
    db.prepare('INSERT INTO garden_members (garden_id,user_id,role,invited_by) VALUES (?,?,?,?)').run(req.params.id, user.id, role||'member', req.user.id);
    res.json({ success: true });
  } catch(e) { res.status(400).json({ error: 'Already a member' }); }
});
app.delete('/api/gardens/:id/members/:userId', auth, (req, res) => {
  const garden = db.prepare('SELECT * FROM gardens WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!garden) return res.status(403).json({ error: 'Not your garden' });
  db.prepare('DELETE FROM garden_members WHERE garden_id=? AND user_id=?').run(req.params.id, req.params.userId);
  res.json({ success: true });
});

// ── Activity Feed ────────────────────────────────────────────────────────
app.get('/api/activity', auth, (req, res) => {
  try {
    const events = db.prepare('SELECT e.*, p.name as plant_name, g.name as garden_name FROM events e LEFT JOIN plants p ON e.plant_id=p.id LEFT JOIN plantings pl ON e.planting_id=pl.id LEFT JOIN gardens g ON pl.garden_id=g.id WHERE e.user_id=? ORDER BY e.event_date DESC LIMIT 30').all(req.user.id);
    const tasks = db.prepare('SELECT * FROM tasks WHERE user_id=? AND completed=0 ORDER BY due_date LIMIT 10').all(req.user.id);
    res.json({ events, tasks });
  } catch(e) { res.json({ events:[], tasks:[] }); }
});

// ── Plant Photo ──────────────────────────────────────────────────────────
app.put('/api/plants/:id/photo', auth, (req, res) => {
  const { photo_path, stock_photo_url } = req.body;
  db.prepare('UPDATE plants SET photo_path=?, stock_photo_url=? WHERE id=?').run(photo_path||null, stock_photo_url||null, req.params.id);
  res.json(db.prepare('SELECT * FROM plants WHERE id=?').get(req.params.id));
});

// ── Bed Care Schedule ────────────────────────────────────────────────────
app.get('/api/beds/:id/care-schedule', auth, (req, res) => {
  const bed = db.prepare('SELECT * FROM beds WHERE id=?').get(req.params.id);
  if (!bed) return res.status(404).json({ error: 'Bed not found' });
  const plantings = db.prepare('SELECT pl.*, p.name as plant_name, p.variety, p.water_needs, p.category, p.fertilizer_npk, p.fertilizer_type, p.fertilizer_interval_days, p.fertilizer_notes, p.prune_interval_days, p.prune_notes, p.prune_type FROM plantings pl JOIN plants p ON pl.plant_id=p.id WHERE pl.bed_id=? AND pl.status NOT IN (\'done\',\'harvesting\')').all(req.params.id);
  const schedules = plantings.map(plant => {
    const waterBase = { low:7, moderate:3.5, high:1.5 };
    let wi = waterBase[plant.water_needs] || 3.5;
    const bedMult = { container:0.55, raised:1.0, in_ground:1.6, greenhouse:0.8, vertical:0.65, hydroponics:0.4 };
    wi *= (bedMult[bed.bed_type] || 1.0);
    if (bed.bed_type === 'container' && bed.container_size_gal) {
      const g = bed.container_size_gal;
      wi *= g<1?0.35:g<3?0.55:g<7?0.72:g<15?0.88:0.95;
    }
    const soilMult = { sandy:0.45, potting_mix:0.62, coco_coir:0.68, loamy:1.0, silt:1.1, peat:0.85, clay:1.55, raised_mix:0.72 };
    wi *= (soilMult[bed.soil_type] || 1.0);
    const drainMult = { excellent:0.58, good:0.8, average:1.0, poor:1.38 };
    wi *= (drainMult[bed.drainage] || 1.0);
    const seasonMult = [1.4,1.3,1.05,0.95,0.75,0.6,0.45,0.45,0.65,0.82,1.1,1.3];
    wi *= seasonMult[new Date().getMonth()];
    wi = Math.max(0.5, wi);
    const catFi = { vegetable:14, herb:21, fruit:21, flower:21 };
    let fi = plant.fertilizer_interval_days || catFi[plant.category] || 21;
    if (bed.bed_type === 'container') fi = Math.round(fi * 0.7);
    return {
      plant_name: plant.plant_name, variety: plant.variety,
      planting_id: plant.id, status: plant.status,
      water_every_days: Math.round(wi * 10) / 10,
      fertilize_every_days: fi,
      fertilizer_npk: plant.fertilizer_npk,
      fertilizer_type: plant.fertilizer_type,
      fertilizer_notes: plant.fertilizer_notes,
      prune_interval_days: plant.prune_interval_days,
      prune_notes: plant.prune_notes,
      urgency: wi<=1?'high':wi<=2.5?'medium':'low'
    };
  });
  res.json({ bed, schedules });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🌱 GreenForge running at http://localhost:${PORT}`);
});
