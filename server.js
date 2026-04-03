'use strict';

const express = require('express');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { initDatabase, seedDatabase } = require('./db/init');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'greenforge-secret-key-change-in-production';

// ── Database ───────────────────────────────────────────────────────────────
const db = initDatabase();

// ── Schema Migrations ──────────────────────────────────────────────────────
// These run idempotently on every startup — safe to add, never remove.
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
  "ALTER TABLE events ADD COLUMN bed_id INTEGER REFERENCES beds(id)",
  "ALTER TABLE events ADD COLUMN garden_id INTEGER REFERENCES gardens(id)",
  // Extended tables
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
  )`,
  // ── Performance Indices ────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_garden_members_garden ON garden_members(garden_id)",
  "CREATE INDEX IF NOT EXISTS idx_garden_members_user ON garden_members(user_id)",
  "CREATE INDEX IF NOT EXISTS idx_care_schedules_planting ON care_schedules(planting_id)",
  "CREATE INDEX IF NOT EXISTS idx_beds_garden ON beds(garden_id)",
  "CREATE INDEX IF NOT EXISTS idx_plantings_bed ON plantings(bed_id)",
  "CREATE INDEX IF NOT EXISTS idx_plantings_plant ON plantings(plant_id)",
  "CREATE INDEX IF NOT EXISTS idx_events_planting ON events(planting_id)",
  "CREATE INDEX IF NOT EXISTS idx_events_bed ON events(bed_id)",
  "CREATE INDEX IF NOT EXISTS idx_events_garden ON events(garden_id)",
  "CREATE INDEX IF NOT EXISTS idx_tasks_planting ON tasks(planting_id)",
  "CREATE INDEX IF NOT EXISTS idx_journal_garden ON journal_entries(garden_id)",
  "CREATE INDEX IF NOT EXISTS idx_harvests_planting ON harvests(planting_id)",
  "CREATE INDEX IF NOT EXISTS idx_sensor_data_sensor ON sensor_data(sensor_id)",
].forEach(sql => { try { db.exec(sql); } catch (_) { /* idempotent — column/index may already exist */ } });

// ── Seed NPK fertilizer & pruning data for known plants ────────────────────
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
const updNpk = db.prepare(
  'UPDATE plants SET fertilizer_npk=?,fertilizer_type=?,fertilizer_interval_days=?,fertilizer_notes=?,prune_interval_days=?,prune_notes=?,prune_type=? WHERE name LIKE ? AND fertilizer_npk IS NULL'
);
for (const [name, npk, ft, fi, fn, pi, pn, pt] of npkRows) {
  updNpk.run(npk, ft, fi ?? null, fn ?? null, pi ?? null, pn ?? null, pt ?? null, `%${name}%`);
}
seedDatabase(db);

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// ── File Upload Config ─────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.join(__dirname, 'public', 'img')),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// ── Auth Middleware ────────────────────────────────────────────────────────
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    req.user = jwt.verify(header.slice(7), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try { req.user = jwt.verify(header.slice(7), JWT_SECRET); } catch { /* unauthenticated ok */ }
  }
  next();
}

// ── Route Modules ──────────────────────────────────────────────────────────
const authRoutes      = require('./routes/auth');
const weatherRoutes   = require('./routes/weather');
const climateRoutes   = require('./routes/climate');
const dashboardRoutes = require('./routes/dashboard');
const gardensRoutes   = require('./routes/gardens');
const bedsRoutes      = require('./routes/beds');
const plantsRoutes    = require('./routes/plants');
const companionsRoutes = require('./routes/companions');
const plantingsRoutes = require('./routes/plantings');
const eventsRoutes    = require('./routes/events');
const tasksRoutes     = require('./routes/tasks');
const harvestsRoutes  = require('./routes/harvests');
const journalRoutes   = require('./routes/journal');
const sensorsRoutes   = require('./routes/sensors');
const calendarRoutes  = require('./routes/calendar');

app.use('/api/auth',        authRoutes(db, JWT_SECRET, bcrypt, jwt, auth));
app.use('/api/weather',     weatherRoutes(db, auth));
app.use('/api/climate',     climateRoutes(db, auth));
app.use('/api/dashboard',   dashboardRoutes(db, auth));
app.use('/api/gardens',     gardensRoutes(db, auth));
app.use('/api/beds',        bedsRoutes(db, auth));
app.use('/api/plants',      plantsRoutes(db, optionalAuth));
app.use('/api/companions',  companionsRoutes(db, auth, optionalAuth));
app.use('/api/plantings',   plantingsRoutes(db, auth));
app.use('/api/events',      eventsRoutes(db, auth, upload));
app.use('/api/tasks',       tasksRoutes(db, auth));
app.use('/api/smart-tasks', tasksRoutes(db, auth));
app.use('/api/harvests',    harvestsRoutes(db, auth));
app.use('/api/journal',     journalRoutes(db, auth, upload));
app.use('/api/sensors',     sensorsRoutes(db, auth));
app.use('/api/calendar',    calendarRoutes(db, auth));

// ── Catch-all: serve SPA or 404 for unknown API routes ────────────────────
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API route not found' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start Server ───────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🌱 GreenForge running at http://localhost:${PORT}`);
});
