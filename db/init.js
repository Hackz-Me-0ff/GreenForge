const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'greenforge.db');

function initDatabase() {
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // ── Users ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      email TEXT,
      frost_date_spring TEXT,
      frost_date_fall TEXT,
      zip_code TEXT,
      zone TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // ── Plants Database ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS plants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      variety TEXT,
      category TEXT DEFAULT 'vegetable',
      days_to_maturity_min INTEGER,
      days_to_maturity_max INTEGER,
      spacing_in INTEGER,
      row_spacing_in INTEGER,
      planting_depth_in REAL,
      sun_requirement TEXT DEFAULT 'full_sun',
      water_needs TEXT DEFAULT 'moderate',
      description TEXT,
      seed_start_indoor_weeks INTEGER,
      transplant_after_frost_weeks INTEGER,
      direct_sow_after_frost_weeks INTEGER,
      is_custom INTEGER DEFAULT 0,
      user_id INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // ── Companion Planting ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS companions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plant_id INTEGER NOT NULL,
      companion_plant_id INTEGER NOT NULL,
      relationship TEXT NOT NULL CHECK(relationship IN ('beneficial','antagonist')),
      notes TEXT,
      FOREIGN KEY (plant_id) REFERENCES plants(id),
      FOREIGN KEY (companion_plant_id) REFERENCES plants(id)
    )
  `);

  // ── Gardens ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS gardens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      width_ft REAL DEFAULT 20,
      height_ft REAL DEFAULT 20,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // ── Beds ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS beds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      garden_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      x REAL DEFAULT 0,
      y REAL DEFAULT 0,
      width_ft REAL DEFAULT 4,
      height_ft REAL DEFAULT 8,
      bed_type TEXT DEFAULT 'raised',
      color TEXT DEFAULT '#4a7c59',
      notes TEXT,
      soil_type TEXT DEFAULT 'loamy',
      drainage TEXT DEFAULT 'good',
      material TEXT,
      container_shape TEXT,
      container_width REAL,
      container_length REAL,
      container_depth REAL,
      container_volume_gal REAL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE CASCADE
    )
  `);

  // ── Plantings ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS plantings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bed_id INTEGER,
      plant_id INTEGER NOT NULL,
      garden_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      quantity INTEGER DEFAULT 1,
      seed_start_date TEXT,
      transplant_date TEXT,
      harvest_date TEXT,
      actual_harvest_date TEXT,
      succession_interval_days INTEGER,
      succession_count INTEGER DEFAULT 1,
      status TEXT DEFAULT 'planned',
      notes TEXT,
      position_x REAL,
      position_y REAL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE SET NULL,
      FOREIGN KEY (plant_id) REFERENCES plants(id),
      FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // ── Events (Plant Care Logger) ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      planting_id INTEGER,
      plant_id INTEGER,
      user_id INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      notes TEXT,
      photo_path TEXT,
      fertilizer_type TEXT,
      fertilizer_amount REAL,
      fertilizer_unit TEXT,
      npk TEXT,
      compost_type TEXT,
      symptoms TEXT,
      event_date TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (planting_id) REFERENCES plantings(id) ON DELETE SET NULL,
      FOREIGN KEY (plant_id) REFERENCES plants(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // ── Tasks ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      garden_id INTEGER,
      planting_id INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      due_date TEXT,
      completed INTEGER DEFAULT 0,
      completed_at TEXT,
      task_type TEXT DEFAULT 'manual',
      priority TEXT DEFAULT 'medium',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE SET NULL,
      FOREIGN KEY (planting_id) REFERENCES plantings(id) ON DELETE SET NULL
    )
  `);

  // ── Journal Entries ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS journal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      garden_id INTEGER,
      bed_id INTEGER,
      planting_id INTEGER,
      title TEXT NOT NULL,
      content TEXT,
      photo_path TEXT,
      tags TEXT,
      entry_date TEXT DEFAULT (date('now')),
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE SET NULL,
      FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE SET NULL,
      FOREIGN KEY (planting_id) REFERENCES plantings(id) ON DELETE SET NULL
    )
  `);

  // ── Harvests ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS harvests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      planting_id INTEGER,
      plant_id INTEGER NOT NULL,
      garden_id INTEGER,
      quantity REAL NOT NULL,
      unit TEXT DEFAULT 'lbs',
      harvest_date TEXT DEFAULT (date('now')),
      quality TEXT DEFAULT 'good',
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (planting_id) REFERENCES plantings(id) ON DELETE SET NULL,
      FOREIGN KEY (plant_id) REFERENCES plants(id),
      FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE SET NULL
    )
  `);

  // ── Sensor Data (IoT) ──
  db.exec(`
    CREATE TABLE IF NOT EXISTS sensor_data (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sensor_id TEXT NOT NULL,
      sensor_type TEXT NOT NULL,
      value REAL NOT NULL,
      unit TEXT,
      timestamp TEXT DEFAULT (datetime('now')),
      garden_id INTEGER,
      bed_id INTEGER,
      FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE SET NULL,
      FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE SET NULL
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS sensors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sensor_type TEXT NOT NULL,
      garden_id INTEGER,
      bed_id INTEGER,
      location_description TEXT,
      is_active INTEGER DEFAULT 1,
      last_reading_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE SET NULL,
      FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE SET NULL
    )
  `);

  return db;
}

function seedDatabase(db) {
  // Check if already seeded
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount > 0) return;

  console.log('Seeding database...');

  // ── Default admin user ──
  const hash = bcrypt.hashSync('admin', 10);
  db.prepare(`INSERT INTO users (username, password_hash, email, frost_date_spring, frost_date_fall, zip_code, zone)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run('admin', hash, 'admin@greenforge.local', '2026-04-15', '2026-10-15', '20001', '7a');

  // ── Plants (40+ common vegetables/herbs) ──
  const plants = [
    ['Tomato', 'Cherokee Purple', 'vegetable', 65, 85, 24, 36, 0.25, 'full_sun', 'moderate', 'Classic heirloom slicing tomato with deep, rich flavor', 6, 2, null],
    ['Tomato', 'San Marzano', 'vegetable', 78, 85, 24, 36, 0.25, 'full_sun', 'moderate', 'Italian paste tomato, ideal for sauces', 6, 2, null],
    ['Pepper', 'California Wonder', 'vegetable', 70, 80, 18, 24, 0.25, 'full_sun', 'moderate', 'Large bell pepper, green to red', 8, 2, null],
    ['Pepper', 'Jalapeño', 'vegetable', 65, 75, 14, 24, 0.25, 'full_sun', 'moderate', 'Classic hot pepper for salsa and pickling', 8, 2, null],
    ['Cucumber', 'Marketmore', 'vegetable', 55, 65, 12, 48, 1.0, 'full_sun', 'high', 'Reliable slicing cucumber', 3, 2, null],
    ['Zucchini', 'Black Beauty', 'vegetable', 45, 55, 36, 48, 1.0, 'full_sun', 'moderate', 'Prolific summer squash', 3, 2, null],
    ['Lettuce', 'Buttercrunch', 'vegetable', 45, 55, 8, 12, 0.125, 'partial_shade', 'moderate', 'Tender butterhead lettuce', null, null, -4],
    ['Spinach', 'Bloomsdale', 'vegetable', 37, 45, 6, 12, 0.5, 'partial_shade', 'moderate', 'Cold-hardy savoy spinach', null, null, -6],
    ['Kale', 'Lacinato', 'vegetable', 55, 65, 18, 24, 0.5, 'full_sun', 'moderate', 'Tuscan/dinosaur kale, sweetens after frost', null, null, -4],
    ['Carrot', 'Nantes', 'vegetable', 60, 75, 3, 12, 0.25, 'full_sun', 'moderate', 'Sweet, cylindrical carrot', null, null, -4],
    ['Beet', 'Detroit Dark Red', 'vegetable', 55, 65, 4, 12, 0.5, 'full_sun', 'moderate', 'Classic deep red beet', null, null, -4],
    ['Radish', 'Cherry Belle', 'vegetable', 22, 30, 2, 8, 0.5, 'full_sun', 'moderate', 'Fast-growing round red radish', null, null, -4],
    ['Bean', 'Blue Lake', 'vegetable', 55, 60, 4, 24, 1.0, 'full_sun', 'moderate', 'Classic green bush bean', null, null, 2],
    ['Pea', 'Sugar Snap', 'vegetable', 58, 65, 3, 24, 1.0, 'full_sun', 'moderate', 'Edible-pod snap pea', null, null, -4],
    ['Corn', 'Golden Bantam', 'vegetable', 75, 85, 12, 30, 1.5, 'full_sun', 'high', 'Sweet heirloom corn', null, null, 2],
    ['Squash', 'Butternut', 'vegetable', 85, 110, 48, 72, 1.0, 'full_sun', 'moderate', 'Sweet winter squash', 3, 2, null],
    ['Pumpkin', 'Sugar Pie', 'vegetable', 90, 110, 60, 96, 1.0, 'full_sun', 'moderate', 'Perfect for pies', null, null, 2],
    ['Onion', 'Yellow Sweet Spanish', 'vegetable', 100, 120, 4, 12, 0.25, 'full_sun', 'low', 'Large mild onion', 8, null, -4],
    ['Garlic', 'Music', 'vegetable', 210, 240, 6, 12, 2.0, 'full_sun', 'low', 'Hardneck garlic, plant in fall', null, null, null],
    ['Potato', 'Yukon Gold', 'vegetable', 70, 90, 12, 30, 4.0, 'full_sun', 'moderate', 'Creamy yellow potato', null, null, -2],
    ['Broccoli', 'Calabrese', 'vegetable', 60, 75, 18, 24, 0.25, 'full_sun', 'moderate', 'Classic heading broccoli', 6, null, -2],
    ['Cauliflower', 'Snowball', 'vegetable', 55, 65, 18, 24, 0.25, 'full_sun', 'high', 'White heading cauliflower', 6, null, -2],
    ['Cabbage', 'Copenhagen Market', 'vegetable', 65, 75, 18, 30, 0.25, 'full_sun', 'moderate', 'Round green cabbage', 6, null, -2],
    ['Eggplant', 'Black Beauty', 'vegetable', 70, 80, 24, 30, 0.25, 'full_sun', 'moderate', 'Large dark purple eggplant', 8, 2, null],
    ['Sweet Potato', 'Beauregard', 'vegetable', 90, 110, 12, 36, 4.0, 'full_sun', 'low', 'Orange-fleshed sweet potato', null, null, 4],
    ['Watermelon', 'Crimson Sweet', 'vegetable', 80, 90, 72, 96, 1.0, 'full_sun', 'high', 'Large striped watermelon', 3, 2, null],
    ['Cantaloupe', 'Hales Best', 'vegetable', 75, 85, 36, 72, 0.5, 'full_sun', 'moderate', 'Aromatic orange melon', 3, 2, null],
    ['Pepper', 'Tabasco', 'vegetable', 80, 100, 18, 24, 0.25, 'full_sun', 'moderate', 'Producers of small, very hot peppers used for Tabasco sauce', 8, 2, null],
    ['Pepper', 'Cajun Belle', 'vegetable', 60, 70, 18, 24, 0.25, 'full_sun', 'moderate', 'Small bell peppers with a mild heat and sweet flavor', 8, 2, null],
    ['Cucumber', 'Salad Bush', 'vegetable', 55, 60, 12, 12, 1.0, 'full_sun', 'high', 'Compact bush variety, ideal for containers', 3, 2, null],
    ['Tomato', 'Patio Bush', 'vegetable', 50, 60, 18, 18, 0.25, 'full_sun', 'moderate', 'Very compact determinate variety for small spaces', 6, 2, null],
    ['Tomato', 'Brandywine', 'vegetable', 80, 100, 24, 36, 0.25, 'full_sun', 'moderate', 'Large, pinkish-red heirloom with superb flavor', 6, 2, null],
    ['Basil', 'Genovese', 'herb', 50, 70, 10, 16, 0.125, 'full_sun', 'moderate', 'Classic Italian sweet basil', 6, 2, null],
    ['Cilantro', null, 'herb', 45, 70, 6, 12, 0.25, 'partial_shade', 'moderate', 'Essential for Mexican and Asian cooking', null, null, -2],
    ['Dill', 'Bouquet', 'herb', 40, 60, 8, 12, 0.25, 'full_sun', 'moderate', 'Feathery herb for pickles and fish', null, null, -2],
    ['Parsley', 'Italian Flat Leaf', 'herb', 70, 80, 8, 12, 0.125, 'partial_shade', 'moderate', 'Flavorful flat leaf parsley', 8, null, -4],
    ['Mint', 'Spearmint', 'herb', 60, 90, 18, 24, 0.125, 'partial_shade', 'high', 'Vigorous spreading herb, grow in containers', null, null, -4],
    ['Rosemary', null, 'herb', 80, 120, 24, 36, 0.125, 'full_sun', 'low', 'Woody Mediterranean herb', 10, 2, null],
    ['Thyme', 'English', 'herb', 70, 90, 12, 18, 0.125, 'full_sun', 'low', 'Low-growing culinary herb', 8, null, -4],
    ['Sage', 'Common', 'herb', 75, 90, 18, 24, 0.125, 'full_sun', 'low', 'Savory herb for poultry and stuffing', 6, 2, null],
    ['Oregano', 'Greek', 'herb', 80, 90, 12, 18, 0.125, 'full_sun', 'low', 'Pungent Mediterranean herb', 8, 2, null],
    ['Chives', null, 'herb', 60, 80, 6, 12, 0.25, 'full_sun', 'moderate', 'Mild onion-flavored herb', 8, null, -4],
    ['Marigold', 'French', 'flower', 50, 70, 8, 12, 0.25, 'full_sun', 'low', 'Companion plant that deters pests', null, null, 2],
    ['Nasturtium', 'Jewel Mix', 'flower', 50, 65, 10, 12, 0.5, 'full_sun', 'low', 'Edible flowers, trap crop for aphids', null, null, 2],
    ['Sunflower', 'Mammoth', 'flower', 70, 90, 24, 36, 1.0, 'full_sun', 'low', 'Tall variety for seeds and pollinators', null, null, 2],
    ['Borage', null, 'herb', 55, 70, 12, 18, 0.5, 'full_sun', 'low', 'Blue flowers attract pollinators, companion for tomatoes', null, null, 0],
    ['Chamomile', 'German', 'herb', 60, 75, 8, 12, 0.0, 'full_sun', 'low', 'Delicate daisy-like flowers for tea', null, null, -4],
    ['Lavender', 'English', 'herb', 90, 120, 18, 24, 0.125, 'full_sun', 'low', 'Fragrant purple flowers, drought tolerant', 8, 2, null],
    ['Chard', 'Rainbow', 'vegetable', 50, 60, 8, 18, 0.5, 'full_sun', 'moderate', 'Colorful and nutritious greens', null, null, -2],
    ['Turnip', 'Purple Top', 'vegetable', 45, 55, 4, 12, 0.25, 'full_sun', 'moderate', 'Dual-purpose root and greens', null, null, -4],
  ];

  const insertPlant = db.prepare(`INSERT INTO plants (name, variety, category, days_to_maturity_min, days_to_maturity_max,
    spacing_in, row_spacing_in, planting_depth_in, sun_requirement, water_needs, description,
    seed_start_indoor_weeks, transplant_after_frost_weeks, direct_sow_after_frost_weeks)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const insertMany = db.transaction((items) => {
    for (const item of items) insertPlant.run(...item);
  });
  insertMany(plants);

  // ── Companion planting relationships ──
  // Get plant IDs by name for reference
  const getPlantId = (name) => {
    const row = db.prepare('SELECT id FROM plants WHERE name = ? LIMIT 1').get(name);
    return row ? row.id : null;
  };

  const companionData = [
    // Tomato companions
    ['Tomato', 'Basil', 'beneficial', 'Basil repels flies and mosquitoes, improves tomato flavor'],
    ['Tomato', 'Marigold', 'beneficial', 'Marigolds deter nematodes and whiteflies'],
    ['Tomato', 'Carrot', 'beneficial', 'Carrots loosen soil around tomato roots'],
    ['Tomato', 'Parsley', 'beneficial', 'Parsley attracts beneficial insects'],
    ['Tomato', 'Borage', 'beneficial', 'Borage deters tomato hornworms'],
    ['Tomato', 'Nasturtium', 'beneficial', 'Nasturtiums trap aphids away from tomatoes'],
    ['Tomato', 'Chives', 'beneficial', 'Chives deter aphids'],
    ['Tomato', 'Cabbage', 'antagonist', 'Both are heavy feeders, compete for nutrients'],
    ['Tomato', 'Corn', 'antagonist', 'Both attract the same pests'],
    ['Tomato', 'Potato', 'antagonist', 'Same family, share diseases like blight'],
    ['Tomato', 'Dill', 'antagonist', 'Mature dill inhibits tomato growth'],
    // Pepper companions
    ['Pepper', 'Basil', 'beneficial', 'Basil repels aphids and spider mites'],
    ['Pepper', 'Carrot', 'beneficial', 'Carrots provide ground cover'],
    ['Pepper', 'Onion', 'beneficial', 'Onions deter many pests'],
    ['Pepper', 'Tomato', 'beneficial', 'Similar growing requirements'],
    ['Pepper', 'Bean', 'antagonist', 'Beans can overshadow peppers'],
    // Cucumber companions
    ['Cucumber', 'Bean', 'beneficial', 'Beans fix nitrogen that cucumbers need'],
    ['Cucumber', 'Corn', 'beneficial', 'Corn provides support and shade'],
    ['Cucumber', 'Pea', 'beneficial', 'Peas fix nitrogen for cucumbers'],
    ['Cucumber', 'Dill', 'beneficial', 'Dill attracts beneficial insects'],
    ['Cucumber', 'Marigold', 'beneficial', 'Marigolds repel cucumber beetles'],
    ['Cucumber', 'Radish', 'beneficial', 'Radishes deter cucumber beetles'],
    ['Cucumber', 'Sage', 'antagonist', 'Sage inhibits cucumber growth'],
    ['Cucumber', 'Potato', 'antagonist', 'Potatoes compete for nutrients'],
    // Carrot companions
    ['Carrot', 'Onion', 'beneficial', 'Onions repel carrot fly'],
    ['Carrot', 'Lettuce', 'beneficial', 'Lettuce provides shade for carrots'],
    ['Carrot', 'Rosemary', 'beneficial', 'Rosemary deters carrot fly'],
    ['Carrot', 'Sage', 'beneficial', 'Sage deters carrot fly'],
    ['Carrot', 'Chives', 'beneficial', 'Chives deter carrot fly'],
    ['Carrot', 'Dill', 'antagonist', 'Dill can cross-pollinate and stunt carrots'],
    // Lettuce companions
    ['Lettuce', 'Radish', 'beneficial', 'Radishes mark rows and break soil'],
    ['Lettuce', 'Spinach', 'beneficial', 'Both enjoy cool conditions'],
    ['Lettuce', 'Chives', 'beneficial', 'Chives repel aphids from lettuce'],
    ['Lettuce', 'Cilantro', 'beneficial', 'Cilantro attracts beneficial insects'],
    // Bean companions
    ['Bean', 'Corn', 'beneficial', 'Three Sisters: corn provides support for beans'],
    ['Bean', 'Squash', 'beneficial', 'Three Sisters: squash shades bean roots'],
    ['Bean', 'Carrot', 'beneficial', 'Beans fix nitrogen for carrots'],
    ['Bean', 'Cucumber', 'beneficial', 'Beans fix nitrogen'],
    ['Bean', 'Onion', 'antagonist', 'Onions stunt bean growth'],
    ['Bean', 'Garlic', 'antagonist', 'Garlic inhibits bean growth'],
    // Corn companions
    ['Corn', 'Bean', 'beneficial', 'Three Sisters: beans fix nitrogen for corn'],
    ['Corn', 'Squash', 'beneficial', 'Three Sisters: squash shades corn roots'],
    ['Corn', 'Pumpkin', 'beneficial', 'Classic companion planting combination'],
    ['Corn', 'Pea', 'beneficial', 'Peas fix nitrogen for corn'],
    // Broccoli companions
    ['Broccoli', 'Onion', 'beneficial', 'Onions deter pests'],
    ['Broccoli', 'Beet', 'beneficial', 'Beets add minerals to soil'],
    ['Broccoli', 'Chamomile', 'beneficial', 'Chamomile improves broccoli flavor'],
    ['Broccoli', 'Dill', 'beneficial', 'Dill attracts beneficial wasps'],
    ['Broccoli', 'Lettuce', 'beneficial', 'Broccoli provides shade for lettuce'],
    // Spinach companions
    ['Spinach', 'Pea', 'beneficial', 'Peas fix nitrogen and provide shade'],
    ['Spinach', 'Radish', 'beneficial', 'Quick harvest companion'],
    ['Spinach', 'Strawberry', 'beneficial', 'Good ground cover combination'],
    // Kale companions
    ['Kale', 'Beet', 'beneficial', 'Complementary root depths'],
    ['Kale', 'Onion', 'beneficial', 'Onions repel kale pests'],
    ['Kale', 'Dill', 'beneficial', 'Dill attracts beneficial insects'],
    ['Kale', 'Nasturtium', 'beneficial', 'Nasturtiums trap aphids'],
    // Pea companions
    ['Pea', 'Carrot', 'beneficial', 'Peas fix nitrogen for carrots'],
    ['Pea', 'Radish', 'beneficial', 'Radishes and peas complement each other'],
    ['Pea', 'Turnip', 'beneficial', 'Good companion for cool season'],
    ['Pea', 'Onion', 'antagonist', 'Onions stunt pea growth'],
    ['Pea', 'Garlic', 'antagonist', 'Garlic stunts pea growth'],
    // Basil companions
    ['Basil', 'Tomato', 'beneficial', 'Classic companion, improves flavor'],
    ['Basil', 'Pepper', 'beneficial', 'Basil repels pests from peppers'],
    ['Basil', 'Oregano', 'beneficial', 'Mediterranean herbs grow well together'],
    ['Basil', 'Sage', 'antagonist', 'Sage and basil have conflicting needs'],
    // Marigold companions (universal companion)
    ['Marigold', 'Tomato', 'beneficial', 'Repels nematodes and whiteflies'],
    ['Marigold', 'Pepper', 'beneficial', 'Deters aphids and beetles'],
    ['Marigold', 'Squash', 'beneficial', 'Deters squash bugs'],
    ['Marigold', 'Cucumber', 'beneficial', 'Repels cucumber beetles'],
    ['Marigold', 'Bean', 'beneficial', 'Repels Mexican bean beetles'],
    // Garlic companions
    ['Garlic', 'Tomato', 'beneficial', 'Garlic repels spider mites'],
    ['Garlic', 'Pepper', 'beneficial', 'Garlic deters aphids'],
    ['Garlic', 'Carrot', 'beneficial', 'Garlic repels carrot fly'],
    ['Garlic', 'Lettuce', 'beneficial', 'Garlic deters aphids from lettuce'],
    // Potato companions
    ['Potato', 'Bean', 'beneficial', 'Beans fix nitrogen for potatoes'],
    ['Potato', 'Corn', 'beneficial', 'Corn shades potato tubers'],
    ['Potato', 'Marigold', 'beneficial', 'Marigolds deter potato beetles'],
    ['Potato', 'Pumpkin', 'antagonist', 'Both are heavy feeders'],
    ['Potato', 'Squash', 'antagonist', 'Both are heavy feeders'],
    // Squash companions
    ['Squash', 'Corn', 'beneficial', 'Three sisters planting'],
    ['Squash', 'Bean', 'beneficial', 'Three sisters planting'],
    ['Squash', 'Nasturtium', 'beneficial', 'Nasturtiums repel squash bugs'],
    ['Squash', 'Marigold', 'beneficial', 'Marigolds deter squash vine borers'],
    ['Squash', 'Potato', 'antagonist', 'Both compete heavily for nutrients'],
  ];

  const insertCompanion = db.prepare(`INSERT INTO companions (plant_id, companion_plant_id, relationship, notes) VALUES (?, ?, ?, ?)`);
  const insertCompanions = db.transaction((items) => {
    for (const [plantName, companionName, rel, notes] of items) {
      const pid = getPlantId(plantName);
      const cid = getPlantId(companionName);
      if (pid && cid) insertCompanion.run(pid, cid, rel, notes);
    }
  });
  insertCompanions(companionData);

  // ── Sample Garden ──
  db.prepare(`INSERT INTO gardens (user_id, name, description, width_ft, height_ft) VALUES (1, 'Backyard Garden', 'Main vegetable garden with raised beds', 30, 25)`).run();
  db.prepare(`INSERT INTO gardens (user_id, name, description, width_ft, height_ft) VALUES (1, 'Front Herb Garden', 'Small herb garden near the kitchen', 12, 8)`).run();

  // ── Sample Beds ──
  db.prepare(`INSERT INTO beds (garden_id, name, x, y, width_ft, height_ft, bed_type, color) VALUES (1, 'Tomato Row', 1, 1, 4, 10, 'raised', '#4a7c59')`).run();
  db.prepare(`INSERT INTO beds (garden_id, name, x, y, width_ft, height_ft, bed_type, color) VALUES (1, 'Salad Bed', 6, 1, 4, 6, 'raised', '#5b8c5a')`).run();
  db.prepare(`INSERT INTO beds (garden_id, name, x, y, width_ft, height_ft, bed_type, color) VALUES (1, 'Root Veggies', 11, 1, 4, 8, 'raised', '#3d6b4f')`).run();
  db.prepare(`INSERT INTO beds (garden_id, name, x, y, width_ft, height_ft, bed_type, color) VALUES (1, 'Three Sisters', 16, 1, 6, 6, 'in_ground', '#4a7c59')`).run();
  db.prepare(`INSERT INTO beds (garden_id, name, x, y, width_ft, height_ft, bed_type, color) VALUES (2, 'Herb Spiral', 1, 1, 4, 4, 'raised', '#6b8e5a')`).run();

  // ── Sample Plantings ──
  const samplePlantings = [
    [1, getPlantId('Tomato'), 1, 1, 4, '2026-02-15', '2026-04-20', '2026-07-15', null, null, 1, 'growing', 'Started indoors under grow lights'],
    [1, getPlantId('Basil'), 1, 1, 6, '2026-03-01', '2026-04-25', '2026-06-15', null, null, 1, 'growing', 'Companion planted with tomatoes'],
    [2, getPlantId('Lettuce'), 1, 1, 8, null, null, '2026-05-15', null, 14, 3, 'growing', 'Succession planting every 2 weeks'],
    [2, getPlantId('Spinach'), 1, 1, 6, null, null, '2026-05-10', null, null, 1, 'growing', null],
    [2, getPlantId('Radish'), 1, 1, 12, null, null, '2026-04-20', null, 14, 4, 'planted', 'Quick crop succession planting'],
    [3, getPlantId('Carrot'), 1, 1, 20, null, null, '2026-06-15', null, null, 1, 'planted', null],
    [3, getPlantId('Beet'), 1, 1, 10, null, null, '2026-06-01', null, null, 1, 'planted', null],
    [3, getPlantId('Onion'), 1, 1, 15, '2026-01-15', '2026-03-20', '2026-08-01', null, null, 1, 'growing', null],
    [4, getPlantId('Corn'), 1, 1, 12, null, null, '2026-07-15', null, null, 1, 'planned', 'Three sisters planting'],
    [4, getPlantId('Bean'), 1, 1, 12, null, null, '2026-07-20', null, null, 1, 'planned', 'Plant after corn is 6 inches'],
    [4, getPlantId('Squash'), 1, 1, 3, null, null, '2026-08-15', null, null, 1, 'planned', 'Plant after beans are up'],
    [5, getPlantId('Basil'), 2, 1, 4, '2026-03-01', '2026-04-25', null, null, null, 1, 'growing', null],
    [5, getPlantId('Rosemary'), 2, 1, 1, null, null, null, null, null, 1, 'growing', 'Perennial, established plant'],
    [5, getPlantId('Thyme'), 2, 1, 2, null, null, null, null, null, 1, 'growing', null],
    [5, getPlantId('Mint'), 2, 1, 1, null, null, null, null, null, 1, 'growing', 'In container to prevent spreading'],
  ];

  const insertPlanting = db.prepare(`INSERT INTO plantings (bed_id, plant_id, garden_id, user_id, quantity,
    seed_start_date, transplant_date, harvest_date, actual_harvest_date, succession_interval_days,
    succession_count, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insertPlantings = db.transaction((items) => {
    for (const item of items) insertPlanting.run(...item);
  });
  insertPlantings(samplePlantings);

  // ── Sample Events ──
  const sampleEvents = [
    [1, getPlantId('Tomato'), 1, 'watering', 'Deep watering, 1 inch', null, '2026-03-14 08:00:00'],
    [1, getPlantId('Tomato'), 1, 'fertilizing', 'Applied fish emulsion 5-1-1', null, '2026-03-10 09:00:00'],
    [2, getPlantId('Basil'), 1, 'watering', 'Light watering', null, '2026-03-14 08:00:00'],
    [1, getPlantId('Tomato'), 1, 'pruning', 'Removed lower suckers', null, '2026-03-12 10:00:00'],
    [3, getPlantId('Lettuce'), 1, 'watering', 'Drip irrigation check', null, '2026-03-13 07:30:00'],
    [6, getPlantId('Carrot'), 1, 'watering', 'Gentle overhead watering for germination', null, '2026-03-11 08:00:00'],
    [8, getPlantId('Onion'), 1, 'fertilizing', 'Side dressed with compost', null, '2026-03-08 09:00:00'],
    [1, getPlantId('Tomato'), 1, 'pest_treatment', 'Sprayed neem oil for aphids', null, '2026-03-05 16:00:00'],
    [12, getPlantId('Basil'), 1, 'watering', 'Morning watering', null, '2026-03-14 07:00:00'],
    [13, getPlantId('Rosemary'), 1, 'pruning', 'Light harvest pruning', null, '2026-03-10 11:00:00'],
  ];

  const insertEvent = db.prepare(`INSERT INTO events (planting_id, plant_id, user_id, event_type, notes, photo_path, event_date) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  db.transaction(() => {
    for (const e of sampleEvents) insertEvent.run(...e);
  })();

  // ── Sample Tasks ──
  const sampleTasks = [
    [1, 1, null, 'Harden off tomato seedlings', 'Move seedlings outside for increasing periods over 7 days', '2026-04-10', 0, null, 'auto', 'high'],
    [1, 1, null, 'Transplant tomatoes to Tomato Row', 'After last frost date', '2026-04-20', 0, null, 'auto', 'high'],
    [1, 1, null, 'Direct sow lettuce succession #2', 'Plant another row of Buttercrunch', '2026-04-01', 0, null, 'auto', 'medium'],
    [1, 1, null, 'Prepare Three Sisters bed', 'Add compost, create mounds', '2026-04-25', 0, null, 'manual', 'medium'],
    [1, null, null, 'Order marigold seeds', 'Need French marigolds for pest control', '2026-03-20', 0, null, 'manual', 'low'],
    [1, 1, null, 'Install drip irrigation', 'Set up soaker hoses in raised beds', '2026-04-01', 0, null, 'manual', 'high'],
    [1, 1, null, 'Side dress tomatoes with compost', 'Apply when first fruits appear', '2026-06-01', 0, null, 'auto', 'medium'],
    [1, 2, null, 'Harvest rosemary for drying', 'Cut top third of stems', '2026-03-18', 0, null, 'manual', 'low'],
    [1, 1, 5, 'Thin radish seedlings', 'Thin to 2 inches apart', '2026-03-25', 1, '2026-03-25 10:00:00', 'auto', 'medium'],
    [1, 1, 7, 'Thin beet seedlings', 'Thin to 4 inches apart', '2026-03-28', 1, '2026-03-28 09:00:00', 'auto', 'medium'],
  ];

  const insertTask = db.prepare(`INSERT INTO tasks (user_id, garden_id, planting_id, title, description, due_date, completed, completed_at, task_type, priority) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  db.transaction(() => {
    for (const t of sampleTasks) insertTask.run(...t);
  })();

  // ── Sample Journal Entries ──
  const journalEntries = [
    [1, 1, null, null, 'Garden Season Kickoff', 'Started seeds indoors today! Tomatoes, peppers, and basil under grow lights in the basement. Using a heat mat for the peppers. Excited for this season.', null, 'seeds,planning,spring', '2026-02-15'],
    [1, 1, 1, 1, 'Tomato Seedlings Sprouting', 'Cherokee Purple tomatoes sprouted after 7 days. Looking strong with good color. San Marzanos a day behind.', null, 'tomatoes,seedlings', '2026-02-22'],
    [1, 1, null, null, 'Bed Prep Day', 'Turned all raised beds today and added 2 inches of compost. Soil temperature reading 52°F - getting close for cool season crops.', null, 'soil,prep,compost', '2026-03-05'],
    [1, 2, 5, null, 'Herb Garden Update', 'Rosemary overwintered beautifully. Thyme looking a bit sparse but putting out new growth. Planning to add more basil varieties this year.', null, 'herbs,spring', '2026-03-10'],
    [1, 1, null, null, 'First Outdoor Sowing', 'Direct sowed radishes and lettuce in the salad bed. Also planted peas along the fence. Cool and damp - perfect conditions.', null, 'sowing,spring,cool-season', '2026-03-15'],
  ];

  const insertJournal = db.prepare(`INSERT INTO journal_entries (user_id, garden_id, bed_id, planting_id, title, content, photo_path, tags, entry_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  db.transaction(() => {
    for (const j of journalEntries) insertJournal.run(...j);
  })();

  // ── Sample Harvests (from previous year for comparison) ──
  const harvests = [
    [1, null, getPlantId('Tomato'), 1, 12.5, 'lbs', '2025-07-20', 'excellent', 'First big harvest of Cherokee Purple'],
    [1, null, getPlantId('Tomato'), 1, 8.0, 'lbs', '2025-08-05', 'good', null],
    [1, null, getPlantId('Tomato'), 1, 15.2, 'lbs', '2025-08-20', 'excellent', 'Peak season harvest'],
    [1, null, getPlantId('Tomato'), 1, 6.5, 'lbs', '2025-09-10', 'good', 'Late season'],
    [1, null, getPlantId('Cucumber'), 1, 5.0, 'lbs', '2025-07-10', 'good', null],
    [1, null, getPlantId('Cucumber'), 1, 8.3, 'lbs', '2025-07-25', 'excellent', null],
    [1, null, getPlantId('Zucchini'), 1, 10.0, 'lbs', '2025-07-15', 'good', 'Gave away extras to neighbors'],
    [1, null, getPlantId('Zucchini'), 1, 14.2, 'lbs', '2025-08-01', 'good', null],
    [1, null, getPlantId('Lettuce'), 1, 2.0, 'lbs', '2025-05-15', 'excellent', 'First salad of the season'],
    [1, null, getPlantId('Lettuce'), 1, 1.5, 'lbs', '2025-06-01', 'good', null],
    [1, null, getPlantId('Carrot'), 1, 4.0, 'lbs', '2025-07-01', 'good', null],
    [1, null, getPlantId('Carrot'), 1, 6.5, 'lbs', '2025-08-15', 'excellent', null],
    [1, null, getPlantId('Beet'), 1, 3.0, 'lbs', '2025-07-05', 'good', null],
    [1, null, getPlantId('Bean'), 1, 4.5, 'lbs', '2025-07-20', 'good', null],
    [1, null, getPlantId('Bean'), 1, 5.0, 'lbs', '2025-08-10', 'excellent', null],
    [1, null, getPlantId('Basil'), 1, 0.5, 'lbs', '2025-06-20', 'excellent', 'First pesto batch'],
    [1, null, getPlantId('Basil'), 1, 0.8, 'lbs', '2025-07-15', 'excellent', null],
    [1, null, getPlantId('Pepper'), 1, 3.0, 'lbs', '2025-08-01', 'good', null],
    [1, null, getPlantId('Pepper'), 1, 5.5, 'lbs', '2025-08-25', 'excellent', null],
    // 2026 harvests (early season)
    [1, null, getPlantId('Radish'), 1, 1.0, 'lbs', '2026-03-10', 'good', 'First harvest of the season!'],
  ];

  const insertHarvest = db.prepare(`INSERT INTO harvests (user_id, planting_id, plant_id, garden_id, quantity, unit, harvest_date, quality, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  db.transaction(() => {
    for (const h of harvests) insertHarvest.run(...h);
  })();

  // ── Sample Sensors ──
  db.prepare(`INSERT INTO sensors (id, name, sensor_type, garden_id, bed_id, location_description, is_active) VALUES ('esp32-soil-01', 'Tomato Bed Soil Sensor', 'soil_moisture', 1, 1, 'Center of Tomato Row bed', 1)`).run();
  db.prepare(`INSERT INTO sensors (id, name, sensor_type, garden_id, bed_id, location_description, is_active) VALUES ('esp32-temp-01', 'Garden Temperature', 'temperature', 1, null, 'Mounted on garden fence post', 1)`).run();
  db.prepare(`INSERT INTO sensors (id, name, sensor_type, garden_id, bed_id, location_description, is_active) VALUES ('esp32-humidity-01', 'Garden Humidity', 'humidity', 1, null, 'Next to temperature sensor', 1)`).run();
  db.prepare(`INSERT INTO sensors (id, name, sensor_type, garden_id, bed_id, location_description, is_active) VALUES ('esp32-light-01', 'Salad Bed Light', 'light', 1, 2, 'Above salad bed', 1)`).run();

  // Sample sensor readings over past 24 hours
  const sensorReadings = [];
  const now = new Date();
  for (let i = 48; i >= 0; i--) {
    const ts = new Date(now.getTime() - i * 30 * 60000); // every 30 min
    const timeStr = ts.toISOString().replace('T', ' ').slice(0, 19);
    const hour = ts.getHours();
    // Soil moisture: 35-65%
    sensorReadings.push(['esp32-soil-01', 'soil_moisture', 40 + Math.sin(i * 0.2) * 15 + Math.random() * 5, '%', timeStr, 1, 1]);
    // Temperature: diurnal cycle 45-78°F
    const tempBase = hour >= 6 && hour <= 18 ? 65 + Math.sin((hour - 6) / 12 * Math.PI) * 13 : 50 + Math.random() * 5;
    sensorReadings.push(['esp32-temp-01', 'temperature', tempBase + Math.random() * 3, '°F', timeStr, 1, null]);
    // Humidity: inverse of temp roughly
    sensorReadings.push(['esp32-humidity-01', 'humidity', 80 - (tempBase - 50) * 0.8 + Math.random() * 5, '%', timeStr, 1, null]);
    // Light: 0 at night, peaks midday
    const lightVal = hour >= 6 && hour <= 20 ? Math.sin((hour - 6) / 14 * Math.PI) * 900 + Math.random() * 50 : Math.random() * 5;
    sensorReadings.push(['esp32-light-01', 'light', Math.max(0, lightVal), 'lux', timeStr, 1, 2]);
  }

  const insertSensor = db.prepare(`INSERT INTO sensor_data (sensor_id, sensor_type, value, unit, timestamp, garden_id, bed_id) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  db.transaction(() => {
    for (const s of sensorReadings) insertSensor.run(...s);
  })();

  console.log('Database seeded successfully!');
}

module.exports = { initDatabase, seedDatabase, DB_PATH };
