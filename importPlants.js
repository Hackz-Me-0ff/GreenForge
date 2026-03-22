const fetch = require('node-fetch');
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'db', 'greenforge.db'));
const API_KEY = 'sk-tjkT69be5ae47a77f15635';

// Map Perenual cycle/type to our category values
function mapCategory(type) {
  if (!type) return 'vegetable';
  const t = type.toLowerCase();
  if (t.includes('tree')) return 'tree';
  if (t.includes('shrub')) return 'shrub';
  if (t.includes('herb')) return 'herb';
  if (t.includes('flower') || t.includes('perennial') || t.includes('annual')) return 'flower';
  if (t.includes('fruit')) return 'fruit';
  if (t.includes('grass')) return 'herb';
  return 'vegetable';
}

// Map Perenual watering to our water_needs values
function mapWater(watering) {
  if (!watering) return 'moderate';
  const w = watering.toLowerCase();
  if (w.includes('frequent')) return 'high';
  if (w.includes('minimum') || w.includes('none')) return 'low';
  return 'moderate';
}

// Map Perenual sunlight to our sun_requirement values
function mapSun(sunlight) {
  if (!sunlight || sunlight.length === 0) return 'full_sun';
  const s = sunlight[0].toLowerCase();
  if (s.includes('full shade') || s.includes('deep shade')) return 'full_shade';
  if (s.includes('part shade') || s.includes('partial')) return 'partial_shade';
  if (s.includes('filtered')) return 'partial_shade';
  return 'full_sun';
}

const insert = db.prepare(`
  INSERT OR IGNORE INTO plants
    (name, variety, category, sun_requirement, water_needs, description, is_custom)
  VALUES (?, ?, ?, ?, ?, ?, 0)
`);

async function importPlants() {
  let page = 1;
  let imported = 0;
  let skipped = 0;

  console.log('Starting Perenual plant import...');

  while (true) {
    console.log(`Fetching page ${page}...`);

    let data;
    try {
      const res = await fetch(
        `https://perenual.com/api/v2/species-list?key=${API_KEY}&page=${page}`
      );
      data = await res.json();
    } catch (err) {
      console.error(`Network error on page ${page}: ${err.message}`);
      break;
    }

    // Check for API error response
    if (data.error) {
      console.error(`API error: ${data.error}`);
      break;
    }

    if (!data.data || data.data.length === 0) {
      console.log('No more data, stopping.');
      break;
    }

    for (const plant of data.data) {
      const name = plant.common_name || plant.scientific_name?.[0];
      if (!name) { skipped++; continue; }

      try {
        insert.run(
          name,
          plant.scientific_name?.[0] || null,
          mapCategory(plant.type),
          mapSun(plant.sunlight),
          mapWater(plant.watering),
          `A ${plant.type || 'plant'} from the Perenual database.`
        );
        imported++;
      } catch (err) {
        console.error(`Error on ${name}: ${err.message}`);
        skipped++;
      }
    }

    console.log(`  Page ${page} done. Running total: ${imported} imported, ${skipped} skipped.`);

    if (page >= (data.last_page || 1)) {
      console.log('Reached last page.');
      break;
    }

    page++;
    await new Promise(r => setTimeout(r, 500));
  }

  console.log(`\nDone! Imported ${imported} plants, skipped ${skipped}.`);
  db.close();
}

importPlants().catch(console.error);
