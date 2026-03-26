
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
  "ALTER TABLE beds ADD COLUMN container_shape TEXT",
  "ALTER TABLE beds ADD COLUMN container_width REAL",
  "ALTER TABLE beds ADD COLUMN container_length REAL",
  "ALTER TABLE beds ADD COLUMN container_depth REAL",
  "ALTER TABLE beds ADD COLUMN container_volume_gal REAL",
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
  "ALTER TABLE events ADD COLUMN fertilizer_type TEXT",
  "ALTER TABLE events ADD COLUMN fertilizer_amount REAL",
  "ALTER TABLE events ADD COLUMN fertilizer_unit TEXT",
  "ALTER TABLE events ADD COLUMN npk TEXT",
  "ALTER TABLE events ADD COLUMN compost_type TEXT",
  "ALTER TABLE events ADD COLUMN symptoms TEXT",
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

// Optional auth
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(header.slice(7), JWT_SECRET);
    } catch (e) { /* ignore */ }
  }
  next();
}

// Auth Routes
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
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, username: user.username, email: user.email, frost_date_spring: user.frost_date_spring, frost_date_fall: user.frost_date_fall, zip_code: user.zip_code, zone: user.zone } });
  } catch (e) { res.status(500).json({ error: e.message }); }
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

// Weather & Climate
app.get('/api/weather/forecast', auth, async (req, res) => {
  try {
    const user = db.prepare('SELECT zip_code FROM users WHERE id = ?').get(req.user.id);
    if (!user || !user.zip_code) return res.status(400).json({ error: 'ZIP code required' });
    const geoRes = await fetch(`https://api.zippopotam.us/us/${user.zip_code}`);
    if (!geoRes.ok) throw new Error('Could not find ZIP code');
    const geoData = await geoRes.json();
    const lat = geoData.places[0].latitude;
    const lon = geoData.places[0].longitude;
    const pointsRes = await fetch(`https://api.weather.gov/points/${lat},${lon}`, { headers: { 'User-Agent': '(greenforge.app)' } });
    if (!pointsRes.ok) throw new Error('NWS points API failed');
    const pointsData = await pointsRes.json();
    const forecastRes = await fetch(pointsData.properties.forecast, { headers: { 'User-Agent': '(greenforge.app)' } });
    if (!forecastRes.ok) throw new Error('NWS forecast API failed');
    const forecastData = await forecastRes.json();
    res.json(forecastData.properties);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/climate/lookup', auth, async (req, res) => {
  const { zip } = req.query;
  if (!zip) return res.status(400).json({ error: 'ZIP required' });
  try {
    const phzRes = await fetch(`https://phzmapi.org/${zip}.json`);
    const phzData = phzRes.ok ? await phzRes.json() : { zone: "7b" };
    const zoneBase = parseInt(phzData.zone);
    const spring = `2026-0${Math.max(1, 6 - (zoneBase-5))}-15`;
    const fall = `2026-${Math.min(12, 9 + (zoneBase-5))}-20`;
    res.json({ zone: phzData.zone, frost_date_spring: spring, frost_date_fall: fall });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Dashboard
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
    res.json({ stats: { gardens: gardens.count, plantings: plantings.count, activePlantings: activePlantings.count, pendingTasks: pendingTasks.count, totalHarvestLbs: totalHarvest.total }, recentHarvests, upcomingTasks, recentEvents });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Gardens
app.get('/api/gardens', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM gardens WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id));
});
app.post('/api/gardens', auth, (req, res) => {
  const { name, description, width_ft, height_ft } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  const result = db.prepare('INSERT INTO gardens (user_id, name, description, width_ft, height_ft) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, name, description || null, width_ft || 20, height_ft || 20);
  res.json(db.prepare('SELECT * FROM gardens WHERE id = ?').get(result.lastInsertRowid));
});
app.put('/api/gardens/:id', auth, (req, res) => {
  const { name, description, width_ft, height_ft } = req.body;
  db.prepare('UPDATE gardens SET name=?, description=?, width_ft=?, height_ft=? WHERE id=? AND user_id=?')
    .run(name, description, width_ft, height_ft, req.params.id, req.user.id);
  res.json(db.prepare('SELECT * FROM gardens WHERE id = ?').get(req.params.id));
});
app.delete('/api/gardens/:id', auth, (req, res) => {
  db.prepare('DELETE FROM gardens WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// Beds
app.get('/api/gardens/:gardenId/beds', auth, (req, res) => {
  const beds = db.prepare('SELECT * FROM beds WHERE garden_id = ? ORDER BY name').all(req.params.gardenId);
  for (const bed of beds) {
    bed.plantings = db.prepare(`SELECT pl.*, p.name as plant_name, p.variety, p.category, p.spacing_in,
      p.days_to_maturity_min, p.days_to_maturity_max FROM plantings pl JOIN plants p ON pl.plant_id = p.id WHERE pl.bed_id = ?`).all(bed.id);
  }
  res.json(beds);
});
app.post('/api/gardens/:gardenId/beds', auth, (req, res) => {
  const { name, x, y, width_ft, height_ft, bed_type, color, notes, soil_type, drainage, container_size_gal, material, container_shape, container_width, container_length, container_depth, container_volume_gal } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  const result = db.prepare(`INSERT INTO beds (garden_id, name, x, y, width_ft, height_ft, bed_type, color, notes, soil_type, drainage, container_size_gal, material, container_shape, container_width, container_length, container_depth, container_volume_gal)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(req.params.gardenId, name, x || 0, y || 0, width_ft || 4, height_ft || 8, bed_type || 'raised', color || '#4a7c59', notes || null, soil_type || 'loamy', drainage || 'good', container_size_gal || null, material || null, container_shape || null, container_width || null, container_length || null, container_depth || null, container_volume_gal || null);
  res.json(db.prepare('SELECT * FROM beds WHERE id = ?').get(result.lastInsertRowid));
});
app.put('/api/beds/:id', auth, (req, res) => {
  const { name, x, y, width_ft, height_ft, bed_type, color, notes, soil_type, drainage, container_size_gal, material, container_shape, container_width, container_length, container_depth, container_volume_gal } = req.body;
  db.prepare('UPDATE beds SET name=?, x=?, y=?, width_ft=?, height_ft=?, bed_type=?, color=?, notes=?, soil_type=?, drainage=?, container_size_gal=?, material=?, container_shape=?, container_width=?, container_length=?, container_depth=?, container_volume_gal=? WHERE id=?')
    .run(name, x, y, width_ft, height_ft, bed_type, color, notes, soil_type, drainage, container_size_gal, material, container_shape, container_width, container_length, container_depth, container_volume_gal, req.params.id);
  res.json(db.prepare('SELECT * FROM beds WHERE id = ?').get(req.params.id));
});
app.delete('/api/beds/:id', auth, (req, res) => {
  db.prepare('DELETE FROM beds WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Plants
app.get('/api/plants', optionalAuth, (req, res) => {
  const { search, category, limit, offset } = req.query;
  let where = '(is_custom = 0';
  const params = [];
  if (req.user) { where += ' OR user_id = ?'; params.push(req.user.id); }
  where += ')';
  if (search) { where += ' AND (name LIKE ? OR variety LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (category) { where += ' AND category = ?'; params.push(category); }
  const total = db.prepare(`SELECT COUNT(*) as n FROM plants WHERE ${where}`).get(...params).n;
  let query = `SELECT * FROM plants WHERE ${where} ORDER BY name, variety`;
  const selectParams = [...params];
  const lim = limit != null && limit !== '' ? Math.min(parseInt(limit, 10) || 24, 200) : null;
  const off = parseInt(offset, 10) || 0;
  if (lim != null) {
    query += ' LIMIT ? OFFSET ?'; selectParams.push(lim, off);
    return res.json({ plants: db.prepare(query).all(...selectParams), total });
  }
  res.json(db.prepare(query).all(...selectParams));
});
app.get('/api/plants/:id', optionalAuth, (req, res) => {
  const plant = db.prepare('SELECT * FROM plants WHERE id = ?').get(req.params.id);
  if (!plant) return res.status(404).json({ error: 'Plant not found' });
  plant.companions = db.prepare(`SELECT c.*, p.name as companion_name, p.variety as companion_variety FROM companions c JOIN plants p ON c.companion_plant_id = p.id WHERE c.plant_id = ?`).all(req.params.id);
  res.json(plant);
});

// Companion Planting
app.get('/api/companions/:plantId', optionalAuth, (req, res) => {
  const beneficial = db.prepare(`SELECT c.*, p.name, p.variety FROM companions c JOIN plants p ON c.companion_plant_id = p.id WHERE c.plant_id = ? AND c.relationship = 'beneficial'`).all(req.params.plantId);
  const antagonist = db.prepare(`SELECT c.*, p.name, p.variety FROM companions c JOIN plants p ON c.companion_plant_id = p.id WHERE c.plant_id = ? AND c.relationship = 'antagonist'`).all(req.params.plantId);
  res.json({ beneficial, antagonist });
});
app.get('/api/companions/check-bed/:bedId/:plantId', auth, (req, res) => {
  const bedPlants = db.prepare(`SELECT DISTINCT p.id, p.name FROM plantings pl JOIN plants p ON pl.plant_id = p.id WHERE pl.bed_id = ?`).all(req.params.bedId);
  const targetPlantId = parseInt(req.params.plantId);
  const goodCompanions = [], badCompanions = [];
  for (const bp of bedPlants) {
    if (bp.id === targetPlantId) continue;
    const rel = db.prepare(`SELECT relationship, notes FROM companions WHERE plant_id = ? AND companion_plant_id = ?`).get(targetPlantId, bp.id);
    if (rel) {
      if (rel.relationship === 'beneficial') goodCompanions.push({ ...bp, notes: rel.notes });
      else badCompanions.push({ ...bp, notes: rel.notes });
    }
  }
  const suggestions = db.prepare(`SELECT c.companion_plant_id, p.name, p.variety, c.notes FROM companions c JOIN plants p ON c.companion_plant_id = p.id WHERE c.plant_id = ? AND c.relationship = 'beneficial' AND c.companion_plant_id NOT IN (SELECT plant_id FROM plantings WHERE bed_id = ?) LIMIT 10`).all(targetPlantId, req.params.bedId);
  res.json({ goodCompanions, badCompanions, suggestions });
});
app.get('/api/companions/suggest-for-bed/:bedId', auth, (req, res) => {
  const bedPlantIds = db.prepare(`SELECT DISTINCT plant_id FROM plantings WHERE bed_id = ?`).all(req.params.bedId).map(r => r.plant_id);
  if (bedPlantIds.length === 0) return res.json([]);
  const placeholders = bedPlantIds.map(() => '?').join(',');
  res.json(db.prepare(`SELECT p.id, p.name, p.variety, COUNT(*) as match_count, GROUP_CONCAT(p2.name, ', ') as benefits FROM companions c JOIN plants p ON c.companion_plant_id = p.id JOIN plants p2 ON c.plant_id = p2.id WHERE c.plant_id IN (${placeholders}) AND c.relationship = 'beneficial' AND c.companion_plant_id NOT IN (${placeholders}) GROUP BY c.companion_plant_id ORDER BY match_count DESC LIMIT 10`).all(...bedPlantIds, ...bedPlantIds));
});

// Plantings
app.get('/api/plantings', auth, (req, res) => {
  const { garden_id, bed_id, status } = req.query;
  let query = `SELECT pl.*, p.name as plant_name, p.variety, p.category, p.days_to_maturity_min, p.days_to_maturity_max, b.name as bed_name, g.name as garden_name FROM plantings pl JOIN plants p ON pl.plant_id = p.id LEFT JOIN beds b ON pl.bed_id = b.id LEFT JOIN gardens g ON pl.garden_id = g.id WHERE pl.user_id = ?`;
  const params = [req.user.id];
  if (garden_id) { query += ' AND pl.garden_id = ?'; params.push(garden_id); }
  if (bed_id) { query += ' AND pl.bed_id = ?'; params.push(bed_id); }
  if (status) { query += ' AND pl.status = ?'; params.push(status); }
  res.json(db.prepare(query + ' ORDER BY pl.created_at DESC').all(...params));
});
app.post('/api/plantings', auth, (req, res) => {
  const { bed_id, plant_id, garden_id, quantity, seed_start_date, transplant_date, harvest_date, status, notes } = req.body;
  if (!plant_id || !garden_id) return res.status(400).json({ error: 'plant_id and garden_id required' });
  const result = db.prepare(`INSERT INTO plantings (bed_id, plant_id, garden_id, user_id, quantity, seed_start_date, transplant_date, harvest_date, status, notes) VALUES (?,?,?,?,?,?,?,?,?,?)`).run(bed_id || null, plant_id, garden_id, req.user.id, quantity || 1, seed_start_date || null, transplant_date || null, harvest_date || null, status || 'planned', notes || null);
  const planting = db.prepare(`SELECT pl.*, p.name as plant_name FROM plantings pl JOIN plants p ON pl.plant_id = p.id WHERE pl.id = ?`).get(result.lastInsertRowid);
  if (planting.seed_start_date) db.prepare(`INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority) VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, garden_id, planting.id, `Start ${planting.plant_name} seeds indoors`, 'Begin seed starting indoors', planting.seed_start_date, 'auto', 'high');
  if (planting.transplant_date) db.prepare(`INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority) VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, garden_id, planting.id, `Transplant ${planting.plant_name} outdoors`, 'Transplant seedlings', planting.transplant_date, 'auto', 'high');
  if (planting.harvest_date) db.prepare(`INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority) VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, garden_id, planting.id, `Harvest ${planting.plant_name}`, 'Expected harvest date', planting.harvest_date, 'auto', 'medium');
  res.json(planting);
});
app.put('/api/plantings/:id', auth, (req, res) => {
  const { bed_id, quantity, seed_start_date, transplant_date, harvest_date, status, notes } = req.body;
  db.prepare(`UPDATE plantings SET bed_id=?, quantity=?, seed_start_date=?, transplant_date=?, harvest_date=?, status=?, notes=? WHERE id=? AND user_id=?`).run(bed_id, quantity, seed_start_date, transplant_date, harvest_date, status, notes, req.params.id, req.user.id);
  res.json(db.prepare('SELECT * FROM plantings WHERE id = ?').get(req.params.id));
});
app.delete('/api/plantings/:id', auth, (req, res) => {
  db.prepare('DELETE FROM plantings WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// Events
app.get('/api/events', auth, (req, res) => {
  const { planting_id, plant_id, event_type } = req.query;
  let query = `SELECT e.*, p.name as plant_name, p.variety as plant_variety, pl.id as planting_id_ref, b.name as bed_name FROM events e JOIN plants p ON e.plant_id = p.id LEFT JOIN plantings pl ON e.planting_id = pl.id LEFT JOIN beds b ON pl.bed_id = b.id WHERE e.user_id = ?`;
  const params = [req.user.id];
  if (planting_id) { query += ' AND e.planting_id = ?'; params.push(planting_id); }
  if (plant_id) { query += ' AND e.plant_id = ?'; params.push(plant_id); }
  if (event_type) { query += ' AND e.event_type = ?'; params.push(event_type); }
  res.json(db.prepare(query + ' ORDER BY e.event_date DESC').all(...params));
});
app.post('/api/events', auth, upload.single('photo'), (req, res) => {
  const { planting_id, plant_id, event_type, notes, event_date, fertilizer_type, fertilizer_amount, fertilizer_unit, npk, compost_type, symptoms } = req.body;
  if (!event_type) return res.status(400).json({ error: 'event_type required' });
  const actualPlantId = plant_id || (planting_id ? db.prepare('SELECT plant_id FROM plantings WHERE id=?').get(planting_id)?.plant_id : null);
  if (!actualPlantId) return res.status(400).json({ error: 'plant_id or valid planting_id required' });
  const photoPath = req.file ? `/img/${req.file.filename}` : null;
  const result = db.prepare(`INSERT INTO events (planting_id, plant_id, user_id, event_type, notes, photo_path, event_date, fertilizer_type, fertilizer_amount, fertilizer_unit, npk, compost_type, symptoms) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(planting_id || null, actualPlantId, req.user.id, event_type, notes || null, photoPath, event_date || new Date().toISOString(), fertilizer_type || null, fertilizer_amount || null, fertilizer_unit || null, npk || null, compost_type || null, symptoms || null);
  res.json(db.prepare('SELECT * FROM events WHERE id = ?').get(result.lastInsertRowid));
});
app.delete('/api/events/:id', auth, (req, res) => {
  db.prepare('DELETE FROM events WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

// Smart Scheduling
app.get('/api/smart-tasks/generate', auth, async (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    const plantings = db.prepare(`SELECT pl.*, p.name as plant_name, p.category, p.water_needs, b.bed_type, b.container_volume_gal, b.soil_type, b.drainage FROM plantings pl JOIN plants p ON pl.plant_id = p.id LEFT JOIN beds b ON pl.bed_id = b.id WHERE pl.user_id = ? AND pl.status IN ('planted', 'growing', 'germinating')`).all(req.user.id);
    const smartTasks = [];
    let avgHighTemp = 75, recentRain = 0;
    if (user && user.zip_code) {
      try {
        const geoRes = await fetch(`https://api.zippopotam.us/us/${user.zip_code}`);
        if (geoRes.ok) {
          const geoData = await geoRes.json(), lat = geoData.places[0].latitude, lon = geoData.places[0].longitude;
          const pointsRes = await fetch(`https://api.weather.gov/points/${lat},${lon}`, { headers: { 'User-Agent': '(greenforge.app)' } });
          if (pointsRes.ok) {
            const pointsData = await pointsRes.json();
            const forecastRes = await fetch(pointsData.properties.forecast, { headers: { 'User-Agent': '(greenforge.app)' } });
            if (forecastRes.ok) {
              const forecastData = await forecastRes.json();
              if (forecastData.properties.periods.length > 0) {
                const nextFew = forecastData.properties.periods.slice(0, 6);
                const highs = nextFew.filter(p => p.isDaytime).map(p => p.temperature);
                if (highs.length) avgHighTemp = highs.reduce((a,b)=>a+b,0)/highs.length;
                if (nextFew.some(p => p.shortForecast.toLowerCase().includes('rain'))) recentRain = 0.5;
              }
            }
          }
        }
      } catch (e) { console.error('Smart task weather fetch failed:', e); }
    }
    for (const p of plantings) {
      const lastWater = db.prepare(`SELECT event_date FROM events WHERE planting_id = ? AND event_type = 'watering' ORDER BY event_date DESC LIMIT 1`).get(p.id);
      const healthLogs = db.prepare(`SELECT symptoms FROM events WHERE planting_id = ? AND (event_type = 'observation' OR event_type = 'pest_treatment') ORDER BY event_date DESC LIMIT 3`).all(p.id);
      let baseInterval = p.water_needs === 'high' ? 2 : p.water_needs === 'low' ? 7 : 4;
      if (p.bed_type === 'container') baseInterval *= 0.6;
      if (p.soil_type === 'sandy') baseInterval *= 0.8;
      if (p.soil_type === 'clay') baseInterval *= 1.4;
      if (avgHighTemp > 90) baseInterval -= 1;
      if (avgHighTemp < 65) baseInterval += 1;
      const isWilting = healthLogs.some(l => l.symptoms && l.symptoms.includes('wilting'));
      if (isWilting) baseInterval -= 1;
      const daysSinceWater = lastWater ? (Date.now() - new Date(lastWater.event_date)) / 86400000 : 99;
      if (daysSinceWater >= baseInterval && recentRain < 0.5) {
        smartTasks.push({ planting_id: p.id, title: `Water ${p.plant_name}`, description: `Smart suggestion: Base interval ${baseInterval.toFixed(1)} days. Last watered ${lastWater ? Math.floor(daysSinceWater) : 'long ago'} days ago.`, task_type: 'smart_water', priority: isWilting ? 'high' : 'medium' });
      }
      if (p.category === 'vegetable' && (p.plant_name.toLowerCase().includes('tomato') || p.plant_name.toLowerCase().includes('basil'))) {
        const lastPrune = db.prepare(`SELECT event_date FROM events WHERE planting_id = ? AND event_type = 'pruning' ORDER BY event_date DESC LIMIT 1`).get(p.id);
        const daysSincePrune = lastPrune ? (Date.now() - new Date(lastPrune.event_date)) / 86400000 : 99;
        if (daysSincePrune > 14) smartTasks.push({ planting_id: p.id, title: `Prune ${p.plant_name}`, description: `Smart suggestion: Regular maintenance for ${p.plant_name}.`, task_type: 'smart_prune', priority: 'low' });
      }
      const lastFert = db.prepare(`SELECT event_date FROM events WHERE planting_id = ? AND event_type = 'fertilizing' ORDER BY event_date DESC LIMIT 1`).get(p.id);
      const daysSinceFert = lastFert ? (Date.now() - new Date(lastFert.event_date)) / 86400000 : 99;
      const flowering = db.prepare(`SELECT event_date FROM events WHERE planting_id = ? AND event_type = 'flowering'`).get(p.id);
      const hasDeficiency = healthLogs.some(l => l.symptoms && (l.symptoms.includes('yellowing leaves') || l.symptoms.includes('stunted')));
      const hasExcessN = healthLogs.some(l => l.symptoms && l.symptoms.includes('lush foliage'));
      if (daysSinceFert > 14 && (flowering || hasDeficiency)) {
        let rec = flowering ? 'low-N, high-P/K' : 'balanced';
        if (hasExcessN) rec = 'zero-N, high-K';
        smartTasks.push({ planting_id: p.id, title: `Fertilize ${p.plant_name}`, description: `Smart suggestion: ${rec} feed recommended based on ${flowering ? 'flowering' : 'symptoms'}.`, task_type: 'smart_fertilize', priority: 'medium' });
      }
    }
    res.json(smartTasks);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Tasks
app.get('/api/tasks', auth, (req, res) => {
  const { completed } = req.query;
  let query = `SELECT t.*, g.name as garden_name, p.name as plant_name FROM tasks t LEFT JOIN gardens g ON t.garden_id = g.id LEFT JOIN plantings pl ON t.planting_id = pl.id LEFT JOIN plants p ON pl.plant_id = p.id WHERE t.user_id = ?`;
  const params = [req.user.id];
  if (completed !== undefined) { query += ' AND t.completed = ?'; params.push(parseInt(completed)); }
  res.json(db.prepare(query + ' ORDER BY t.completed ASC, t.due_date ASC').all(...params));
});
app.post('/api/tasks', auth, (req, res) => {
  const { garden_id, planting_id, title, description, due_date, task_type, priority } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });
  const result = db.prepare(`INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, task_type, priority) VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, garden_id || null, planting_id || null, title, description || null, due_date || null, task_type || 'manual', priority || 'medium');
  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid));
});
app.put('/api/tasks/:id', auth, (req, res) => {
  const { completed } = req.body;
  if (completed !== undefined) db.prepare('UPDATE tasks SET completed=?, completed_at=? WHERE id=? AND user_id=?').run(completed ? 1 : 0, completed ? new Date().toISOString() : null, req.params.id, req.user.id);
  res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id));
});

// Harvests
app.get('/api/harvests', auth, (req, res) => {
  res.json(db.prepare(`SELECT h.*, p.name as plant_name FROM harvests h JOIN plants p ON h.plant_id = p.id WHERE h.user_id = ? ORDER BY h.harvest_date DESC`).all(req.user.id));
});
app.post('/api/harvests', auth, (req, res) => {
  const { planting_id, plant_id, garden_id, quantity, unit, harvest_date, notes } = req.body;
  const result = db.prepare(`INSERT INTO harvests (user_id, planting_id, plant_id, garden_id, quantity, unit, harvest_date, notes) VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, planting_id || null, plant_id, garden_id || null, quantity, unit || 'g', harvest_date || new Date().toISOString().split('T')[0], notes || null);
  res.json(db.prepare('SELECT * FROM harvests WHERE id = ?').get(result.lastInsertRowid));
});

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => { console.log(`🌱 GreenForge running at http://localhost:${PORT}`); });
