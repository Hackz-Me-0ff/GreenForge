const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname, 'db', 'greenforge.db'));

// ── Create new tables ──────────────────────────────────────────────────────

try { db.exec(`ALTER TABLE plants ADD COLUMN hardiness_zone_min INTEGER DEFAULT 3`); } catch(e) {}
try { db.exec(`ALTER TABLE plants ADD COLUMN hardiness_zone_max INTEGER DEFAULT 11`); } catch(e) {}


db.exec(`
  CREATE TABLE IF NOT EXISTS plant_diseases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plant_id INTEGER REFERENCES plants(id),
    disease_name TEXT NOT NULL,
    type TEXT,
    symptoms TEXT,
    treatment TEXT,
    prevention TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS plant_faq (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plant_id INTEGER REFERENCES plants(id),
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS care_guides (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plant_id INTEGER REFERENCES plants(id),
    care_type TEXT NOT NULL,
    description TEXT NOT NULL,
    frequency TEXT,
    season TEXT,
    source TEXT DEFAULT 'builtin',
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

console.log('Tables ready.');

// ── Plant data ─────────────────────────────────────────────────────────────
// name, variety, category, sun, water, mat_min, mat_max,
// spacing_in, row_spacing_in, depth_in, seed_start_wks,
// transplant_wks, direct_sow_wks, zone_min, zone_max, description

const plants = [
  // ── Vegetables ──
  ['Tomato','Solanum lycopersicum','vegetable','full_sun','moderate',60,85,24,36,0.25,6,2,null,3,11,'The most popular garden vegetable. Warm-season crop that thrives in full sun with consistent moisture.'],
  ['Cherry Tomato','Solanum lycopersicum var. cerasiforme','vegetable','full_sun','moderate',55,75,18,24,0.25,6,2,null,3,11,'Small, prolific tomatoes great for snacking. More heat tolerant than beefsteak types.'],
  ['Roma Tomato','Solanum lycopersicum','vegetable','full_sun','moderate',75,80,18,24,0.25,6,2,null,3,11,'Paste tomato with meaty flesh. Ideal for sauces, canning, and drying.'],
  ['Beefsteak Tomato','Solanum lycopersicum','vegetable','full_sun','moderate',80,100,24,36,0.25,6,2,null,3,11,'Large slicing tomato. Requires staking and consistent watering to prevent blossom end rot.'],
  ['Bell Pepper','Capsicum annuum','vegetable','full_sun','moderate',70,90,18,24,0.25,8,2,null,3,11,'Sweet pepper available in green, red, yellow, and orange. Needs warm soil to set fruit.'],
  ['Jalapeño','Capsicum annuum','vegetable','full_sun','moderate',65,80,18,24,0.25,8,2,null,5,11,'Medium-heat pepper. Prolific producer in warm climates. Excellent for Texas gardens.'],
  ['Serrano Pepper','Capsicum annuum','vegetable','full_sun','moderate',65,80,18,24,0.25,8,2,null,5,11,'Hotter than jalapeño. Commonly used in salsas. Thrives in southern heat.'],
  ['Habanero','Capsicum chinense','vegetable','full_sun','low',90,110,18,24,0.25,8,2,null,6,11,'Very hot pepper. Loves heat and humidity. Highly productive in Texas summers.'],
  ['Poblano','Capsicum annuum','vegetable','full_sun','moderate',65,80,18,24,0.25,8,2,null,5,11,'Mild pepper used for chiles rellenos. Dries into ancho chile. Great for Southern gardens.'],
  ['Banana Pepper','Capsicum annuum','vegetable','full_sun','moderate',65,75,18,24,0.25,8,2,null,4,11,'Mild, tangy pepper. Great for pickling. Productive in warm climates.'],
  ['Cucumber','Cucumis sativus','vegetable','full_sun','high',50,70,12,36,0.5,3,1,null,4,11,'Fast-growing vining vegetable. Needs consistent moisture to prevent bitterness.'],
  ['Pickling Cucumber','Cucumis sativus','vegetable','full_sun','high',50,55,12,36,0.5,3,1,null,4,11,'Shorter, bumpier cucumbers grown specifically for pickling. Very productive.'],
  ['Zucchini','Cucurbita pepo','vegetable','full_sun','moderate',45,65,24,48,0.5,3,1,null,4,11,'Fast-growing summer squash. Harvest small for best flavor. Can produce heavily in Texas.'],
  ['Yellow Squash','Cucurbita pepo','vegetable','full_sun','moderate',45,65,24,48,0.5,3,1,null,4,11,'Similar to zucchini with yellow skin. Harvest at 6-8 inches for tenderness.'],
  ['Butternut Squash','Cucurbita moschata','vegetable','full_sun','moderate',85,110,36,60,0.5,3,2,null,4,11,'Winter squash with sweet, nutty flavor. Stores well for months after harvest.'],
  ['Acorn Squash','Cucurbita pepo','vegetable','full_sun','moderate',80,100,36,60,0.5,3,2,null,4,11,'Small ribbed winter squash. Harvest when skin turns dark green.'],
  ['Pumpkin','Cucurbita pepo','vegetable','full_sun','moderate',90,120,36,72,1.0,3,2,null,4,11,'Large vine plant. Needs plenty of space and warm temperatures.'],
  ['Watermelon','Citrullus lanatus','fruit','full_sun','moderate',80,100,36,84,0.5,4,2,null,5,11,'Warm-season fruit that loves Texas heat. Needs long growing season and lots of space.'],
  ['Cantaloupe','Cucumis melo','fruit','full_sun','moderate',75,90,24,60,0.5,3,2,null,5,11,'Sweet muskmelon. Ripe when stem slips easily from fruit.'],
  ['Green Bean','Phaseolus vulgaris','vegetable','full_sun','moderate',50,60,6,18,1.0,null,null,0,3,11,'Bush variety. No staking needed. Plant in succession for continuous harvest.'],
  ['Pole Bean','Phaseolus vulgaris','vegetable','full_sun','moderate',60,70,6,24,1.0,null,null,0,3,11,'Climbing bean. Needs trellis or poles. Produces longer than bush beans.'],
  ['Lima Bean','Phaseolus lunatus','vegetable','full_sun','moderate',65,80,6,24,1.5,null,null,0,5,11,'Warm-season bean. Does not tolerate frost. Loves Texas heat.'],
  ['Black-Eyed Pea','Vigna unguiculata','vegetable','full_sun','low',60,90,6,24,1.0,null,null,0,7,11,'Heat and drought tolerant. Southern staple crop. Fixes nitrogen in soil.'],
  ['Sweet Corn','Zea mays','vegetable','full_sun','high',70,90,12,36,1.0,null,null,0,3,11,'Plant in blocks for good pollination. Needs rich soil and regular watering.'],
  ['Okra','Abelmoschus esculentus','vegetable','full_sun','moderate',50,65,12,24,0.5,4,2,null,7,11,'Loves Texas heat. Harvest pods every 2-3 days when 3-4 inches long.'],
  ['Eggplant','Solanum melongena','vegetable','full_sun','moderate',70,90,18,24,0.25,8,2,null,5,11,'Warm-season vegetable that loves heat. Start indoors 8-10 weeks before transplant.'],
  ['Sweet Potato','Ipomoea batatas','vegetable','full_sun','low',90,120,12,36,2.0,null,null,null,7,11,'Grown from slips, not seeds. Thrives in Texas sandy soil. Very heat tolerant.'],
  ['Potato','Solanum tuberosum','vegetable','full_sun','moderate',70,100,12,30,3.0,null,null,0,3,9,'Grown from seed potatoes. Hill soil around plants as they grow. Avoid wet, heavy soil.'],
  ['Lettuce','Lactuca sativa','vegetable','partial_shade','moderate',30,60,8,12,0.125,4,1,null,3,9,'Cool-season crop. Bolts in heat. Grow in fall and spring in Texas. Shade cloth helps.'],
  ['Butterhead Lettuce','Lactuca sativa','vegetable','partial_shade','moderate',55,75,8,12,0.125,4,1,null,3,9,'Loose head lettuce with soft buttery leaves. More heat tolerant than iceberg.'],
  ['Romaine Lettuce','Lactuca sativa var. longifolia','vegetable','partial_shade','moderate',65,75,8,12,0.125,4,1,null,3,9,'Upright lettuce with crisp leaves. Best flavor in cool weather.'],
  ['Spinach','Spinacia oleracea','vegetable','partial_shade','moderate',35,45,6,12,0.5,4,1,null,3,9,'Cool-season crop. Bolts quickly in heat. Plant in fall and early spring in South.'],
  ['Kale','Brassica oleracea var. acephala','vegetable','full_sun','moderate',55,75,12,18,0.5,6,3,null,3,9,'Cold-hardy leafy green. Flavor improves after frost. Can be grown year-round in mild climates.'],
  ['Collard Greens','Brassica oleracea var. viridis','vegetable','full_sun','moderate',60,75,18,24,0.5,4,2,null,6,11,'Southern staple. Very heat and cold tolerant. Best flavor after light frost.'],
  ['Swiss Chard','Beta vulgaris var. cicla','vegetable','full_sun','moderate',50,60,9,18,0.5,4,2,null,3,10,'Colorful leafy green tolerates both heat and cold. Harvest outer leaves continuously.'],
  ['Arugula','Eruca vesicaria','vegetable','partial_shade','moderate',35,45,6,12,0.25,null,null,0,3,9,'Peppery salad green. Bolts in heat. Excellent fall/winter crop in Texas.'],
  ['Cabbage','Brassica oleracea var. capitata','vegetable','full_sun','moderate',70,120,18,24,0.5,6,3,null,3,9,'Cool-season crop. Transplant as seedlings. Common pest target — use row covers.'],
  ['Red Cabbage','Brassica oleracea','vegetable','full_sun','moderate',70,120,18,24,0.5,6,3,null,3,9,'Purple/red variety of cabbage. Slightly sweeter flavor. Excellent for slaws.'],
  ['Broccoli','Brassica oleracea var. italica','vegetable','full_sun','moderate',70,100,18,24,0.5,6,3,null,3,9,'Cool-season crop. Harvest main head before flowers open. Side shoots continue producing.'],
  ['Cauliflower','Brassica oleracea var. botrytis','vegetable','full_sun','moderate',70,100,18,24,0.5,6,3,null,3,9,'More finicky than broccoli. Needs consistent moisture and cool temps. Blanch heads for white color.'],
  ['Brussels Sprouts','Brassica oleracea var. gemmifera','vegetable','full_sun','moderate',90,120,18,24,0.5,6,3,null,3,9,'Long season crop. Best flavor after frost. Remove lower leaves as sprouts develop.'],
  ['Bok Choy','Brassica rapa subsp. chinensis','vegetable','partial_shade','moderate',45,60,6,12,0.25,4,2,null,3,9,'Asian green that tolerates light frost. Bolt-resistant varieties available for warmer climates.'],
  ['Carrot','Daucus carota subsp. sativus','vegetable','full_sun','moderate',70,90,3,12,0.25,null,null,0,3,10,'Needs loose, deep, sandy soil. Thin seedlings to 3 inches. Avoid rocky or clay soil.'],
  ['Radish','Raphanus sativus','vegetable','full_sun','moderate',20,30,2,12,0.5,null,null,0,2,11,'Fastest maturing vegetable. Great for interplanting. Harvest before they get pithy.'],
  ['Beet','Beta vulgaris','vegetable','full_sun','moderate',50,70,4,12,0.5,null,null,0,3,10,'Grow for both roots and greens. Soak seeds overnight before planting to improve germination.'],
  ['Turnip','Brassica rapa subsp. rapa','vegetable','full_sun','moderate',40,60,6,12,0.5,null,null,0,2,9,'Cool-season root vegetable. Both roots and greens are edible.'],
  ['Parsnip','Pastinaca sativa','vegetable','full_sun','moderate',100,120,4,12,0.5,null,null,0,3,9,'Similar to carrot but sweeter. Flavor improves after frost. Slow to germinate.'],
  ['Onion','Allium cepa','vegetable','full_sun','moderate',90,120,6,12,0.5,8,2,null,5,9,'Grow from sets or transplants in Texas for best results. Day-length sensitive.'],
  ['Green Onion','Allium fistulosum','vegetable','full_sun','moderate',60,70,2,12,0.5,null,null,0,5,9,'Also called scallions. Can harvest repeatedly by cutting leaves. Fast growing.'],
  ['Garlic','Allium sativum','vegetable','full_sun','low',90,180,6,12,2.0,null,null,null,3,9,'Plant cloves in fall for summer harvest. Hardneck varieties better for colder zones.'],
  ['Shallot','Allium cepa var. aggregatum','vegetable','full_sun','low',90,120,6,12,1.0,null,null,null,3,9,'Milder than onion with complex flavor. Plant sets in fall or early spring.'],
  ['Leek','Allium ampeloprasum var. porrum','vegetable','full_sun','moderate',100,120,6,12,0.5,8,3,null,3,9,'Long season allium. Hill soil around stalks to blanch and extend white portion.'],
  ['Pea','Pisum sativum','vegetable','full_sun','moderate',55,70,2,18,1.0,null,null,0,2,7,'Cool-season crop. Plant as early as soil can be worked. Needs trellis support.'],
  ['Snow Pea','Pisum sativum var. saccharatum','vegetable','full_sun','moderate',60,70,2,18,1.0,null,null,0,2,7,'Eat whole pod. Harvest before seeds fill out. Needs cool temps.'],
  ['Sugar Snap Pea','Pisum sativum var. macrocarpon','vegetable','full_sun','moderate',60,70,2,18,1.0,null,null,0,2,7,'Crunchy, sweet whole pod. Best grown in spring and fall in Texas.'],
  ['Celery','Apium graveolens','vegetable','partial_shade','high',85,120,8,24,0.125,10,3,null,5,9,'Demanding crop needing cool temps, rich soil, and consistent moisture. Challenging in South.'],
  ['Artichoke','Cynara cardunculus var. scolymus','vegetable','full_sun','moderate',85,100,36,48,4.0,8,4,null,7,11,'Large perennial in warm zones. Plant as annual in zones below 7. Harvest buds before they open.'],
  ['Asparagus','Asparagus officinalis','vegetable','full_sun','moderate',730,1095,18,36,6.0,null,null,null,3,8,'Perennial. Plant crowns not seeds. Do not harvest first 2 years. Produces for 20+ years.'],
  ['Tomatillo','Physalis philadelphica','vegetable','full_sun','moderate',70,80,24,36,0.25,6,2,null,4,11,'Related to tomato. Needs two plants for pollination. Husks split when ripe.'],
  ['Ground Cherry','Physalis pruinosa','vegetable','full_sun','low',70,80,18,24,0.25,6,2,null,4,11,'Sweet, caramel-flavored fruit in papery husk. Drought tolerant and prolific.'],
  // ── Herbs ──
  ['Basil','Ocimum basilicum','herb','full_sun','moderate',25,35,12,18,0.25,4,1,null,3,11,'King of herbs. Loves heat. Plant after last frost. Pinch flowers to extend leaf production.'],
  ['Thai Basil','Ocimum basilicum var. thyrsiflora','herb','full_sun','moderate',25,35,12,18,0.25,4,1,null,5,11,'Anise-flavored basil. More heat tolerant than Italian basil. Beautiful purple flowers.'],
  ['Lemon Basil','Ocimum × citriodorum','herb','full_sun','moderate',25,35,12,18,0.25,4,1,null,5,11,'Citrus-scented basil. Great in fish dishes and desserts. Compact growing habit.'],
  ['Holy Basil','Ocimum tenuiflorum','herb','full_sun','moderate',25,35,12,18,0.25,4,1,null,5,11,'Tulsi. Sacred in Hindu tradition. Medicinal and culinary uses. Strong clove scent.'],
  ['Cilantro','Coriandrum sativum','herb','partial_shade','moderate',45,70,6,12,0.25,null,null,0,3,11,'Fast to bolt in heat. Plant every 2-3 weeks for continuous harvest. Roots are used as coriander.'],
  ['Parsley','Petroselinum crispum','herb','partial_shade','moderate',70,90,8,12,0.25,8,2,null,5,9,'Biennial grown as annual. Flat-leaf has stronger flavor. Slow to germinate — soak seeds first.'],
  ['Dill','Anethum graveolens','herb','full_sun','moderate',40,60,12,18,0.25,null,null,0,3,11,'Direct sow only — does not transplant well. Bolts in heat. Both leaves and seeds are used.'],
  ['Chives','Allium schoenoprasum','herb','full_sun','moderate',60,90,6,12,0.25,6,2,null,3,9,'Perennial in most zones. Divide clumps every 3 years. Flowers are also edible.'],
  ['Garlic Chives','Allium tuberosum','herb','full_sun','low',60,90,8,12,0.25,6,2,null,5,10,'Flat-leaved with mild garlic flavor. Very heat tolerant. More robust than common chives.'],
  ['Oregano','Origanum vulgare','herb','full_sun','low',80,90,12,18,0.25,6,2,null,5,10,'Perennial herb. More flavorful in drier, lean soil. Essential for Italian and Mediterranean cuisine.'],
  ['Greek Oregano','Origanum vulgare subsp. hirtum','herb','full_sun','low',80,90,12,18,0.25,6,2,null,5,10,'Stronger flavor than common oregano. White flowers. The true pizza/pasta oregano.'],
  ['Thyme','Thymus vulgaris','herb','full_sun','low',75,90,12,18,0.25,6,2,null,4,9,'Perennial in most zones. Drought tolerant once established. Many culinary varieties available.'],
  ['Lemon Thyme','Thymus citriodorus','herb','full_sun','low',75,90,12,18,0.25,6,2,null,4,9,'Citrus-scented thyme. Beautiful low-growing perennial. Great for borders and containers.'],
  ['Rosemary','Salvia rosmarinus','herb','full_sun','low',80,180,24,36,0.25,null,2,null,7,11,'Perennial shrub in warm zones. Excellent in Texas gardens year-round. Many culinary and ornamental varieties.'],
  ['Sage','Salvia officinalis','herb','full_sun','low',75,80,18,24,0.25,6,2,null,4,8,'Perennial herb. Harvest lightly first year. Purple, gold, and tricolor varieties available.'],
  ['Mint','Mentha spicata','herb','partial_shade','moderate',90,90,18,24,0.25,4,1,null,3,9,'Aggressive spreader — grow in containers. Loves moisture. Repels aphids and ants.'],
  ['Peppermint','Mentha piperita','herb','partial_shade','moderate',90,90,18,24,0.25,4,1,null,3,9,'Hybrid mint with strong menthol flavor. Excellent for teas and desserts.'],
  ['Spearmint','Mentha spicata','herb','partial_shade','moderate',90,90,18,24,0.25,4,1,null,3,9,'Milder than peppermint. Used in mojitos, juleps, and Middle Eastern cooking.'],
  ['Lavender','Lavandula angustifolia','herb','full_sun','low',90,200,18,24,0.25,null,2,null,5,8,'Perennial shrub. Needs excellent drainage. Drought tolerant once established. Repels deer.'],
  ['Spanish Lavender','Lavandula stoechas','herb','full_sun','low',90,200,18,24,0.25,null,2,null,7,11,'More heat tolerant than English lavender. Better for Texas gardens. Rabbit-ear flower bracts.'],
  ['Lemongrass','Cymbopogon citratus','herb','full_sun','moderate',90,120,24,36,0.5,null,2,null,8,11,'Tropical grass grown as perennial in South Texas. Citrus flavor. Used in Asian cooking.'],
  ['Stevia','Stevia rebaudiana','herb','full_sun','moderate',60,90,18,24,0.25,6,2,null,8,11,'Natural sweetener plant. Leaves are 200x sweeter than sugar. Harvest before flowering.'],
  ['Chamomile','Matricaria chamomilla','herb','full_sun','low',60,65,6,12,0.25,null,null,0,3,9,'Annual chamomile. Self-seeds readily. Harvest flowers fully open for herbal tea.'],
  ['Fennel','Foeniculum vulgare','herb','full_sun','low',65,90,12,18,0.25,null,2,null,4,9,'Do not plant near tomatoes, peppers, or beans. Both bulb and fronds are edible.'],
  ['Tarragon','Artemisia dracunculus','herb','full_sun','low',60,90,18,24,0.25,null,2,null,4,7,'French tarragon must be divided, not grown from seed. Anise flavor. Use sparingly.'],
  ['Lemon Balm','Melissa officinalis','herb','partial_shade','moderate',70,80,18,24,0.25,4,1,null,3,7,'Vigorous spreader. Calming herbal tea. Repels mosquitoes. Good companion plant.'],
  ['Borage','Borago officinalis','herb','full_sun','low',50,60,12,18,0.5,null,null,0,3,10,'Edible blue star-shaped flowers. Self-seeds freely. Excellent pollinator attractor.'],
  ['Catnip','Nepeta cataria','herb','full_sun','low',60,90,18,24,0.25,4,1,null,3,9,'Attracts cats and beneficial insects. Repels aphids and squash bugs. Drought tolerant.'],
  ['Echinacea','Echinacea purpurea','herb','full_sun','low',120,180,18,24,0.25,null,2,null,3,9,'Purple coneflower. Medicinal herb with immune-boosting properties. Perennial wildflower.'],
  // ── Fruits ──
  ['Strawberry','Fragaria × ananassa','fruit','full_sun','moderate',90,110,12,18,0.25,null,null,null,3,10,'Plant crowns with crown at soil surface. Renovate beds after harvest. June-bearing or everbearing.'],
  ['Blackberry','Rubus allegheniensis','fruit','full_sun','moderate',60,70,36,60,2.0,null,null,null,5,9,'Texas native varieties available. Biennial canes — prune floricanes after harvest. Very productive.'],
  ['Blueberry','Vaccinium corymbosum','fruit','full_sun','moderate',365,730,48,60,4.0,null,null,null,4,7,'Needs acidic soil (pH 4.5-5.5). Plant two varieties for cross-pollination. Rabbiteye varieties for South Texas.'],
  ['Raspberry','Rubus idaeus','fruit','full_sun','moderate',60,70,24,36,2.0,null,null,null,4,7,'Needs cold winters for good production. Challenging in deep South Texas. Erect or trailing types.'],
  ['Fig','Ficus carica','fruit','full_sun','low',120,180,72,96,12.0,null,null,null,7,11,'Excellent Texas fruit tree. Brown Turkey and Celeste are popular varieties. Drought tolerant when established.'],
  ['Lemon','Citrus limon','fruit','full_sun','moderate',180,365,72,96,6.0,null,null,null,8,11,'Meyer lemon most cold-hardy. Protect from freezes below 25°F. Excellent container plant in colder zones.'],
  ['Lime','Citrus aurantiifolia','fruit','full_sun','moderate',180,365,72,96,6.0,null,null,null,9,11,'Key lime and Persian lime are most common. Less cold-hardy than lemon. South Texas only outdoors.'],
  ['Peach','Prunus persica','fruit','full_sun','moderate',120,150,144,180,6.0,null,null,null,5,8,'Texas Hill Country is known for peaches. Needs 600-1000 chill hours. Prune annually for best production.'],
  ['Plum','Prunus domestica','fruit','full_sun','moderate',120,150,144,180,6.0,null,null,null,5,9,'Japanese plums better for warm climates. Self-fertile varieties available.'],
  ['Pomegranate','Punica granatum','fruit','full_sun','low',180,240,96,120,6.0,null,null,null,7,11,'Extremely heat and drought tolerant. Perfect for Texas. Wonderful variety especially good.'],
  ['Muscadine Grape','Vitis rotundifolia','fruit','full_sun','low',120,150,96,120,6.0,null,null,null,5,9,'Native Southern grape. Disease resistant. Needs separate pollinator vine or self-fertile variety.'],
  ['Passion Fruit','Passiflora edulis','fruit','full_sun','moderate',60,80,24,36,0.5,null,2,null,8,11,'Fast-growing vine. Purple passion fruit more cold-hardy than yellow. Stunning flowers.'],
  ['Pineapple Guava','Acca sellowiana','fruit','full_sun','low',180,365,72,96,4.0,null,null,null,7,10,'Also called feijoa. Edible flowers and fruit. Drought tolerant. Excellent Texas landscape plant.'],
  // ── Flowers ──
  ['Marigold','Tagetes patula','flower','full_sun','low',45,50,12,18,0.25,4,1,null,3,11,'Repels nematodes, aphids, and whiteflies. Best companion plant for vegetables. Edible petals.'],
  ['African Marigold','Tagetes erecta','flower','full_sun','low',50,60,18,24,0.25,4,1,null,3,11,'Taller variety with large blooms. Strong nematode repellent. Heat tolerant.'],
  ['Sunflower','Helianthus annuus','flower','full_sun','low',70,100,24,36,1.0,null,null,0,4,11,'Edible seeds and petals. Attracts pollinators. Provides shade for heat-sensitive plants.'],
  ['Zinnia','Zinnia elegans','flower','full_sun','low',60,70,12,18,0.25,null,null,0,4,11,'Heat tolerant cut flower. Excellent butterfly attractor. Easy to grow from seed.'],
  ['Nasturtium','Tropaeolum majus','flower','full_sun','low',35,52,12,18,0.5,null,null,0,3,11,'Edible flowers and leaves with peppery flavor. Repels aphids. Excellent ground cover.'],
  ['Calendula','Calendula officinalis','flower','full_sun','moderate',45,60,12,18,0.25,4,1,null,3,9,'Cool-season flower. Edible petals. Medicinal uses. Excellent cut flower and companion plant.'],
  ['Cosmos','Cosmos bipinnatus','flower','full_sun','low',50,60,12,18,0.25,null,null,0,3,11,'Airy, self-seeding annual. Excellent pollinator plant. Thrives in poor soil.'],
  ['Borage','Borago officinalis','flower','full_sun','low',50,60,12,18,0.5,null,null,0,3,10,'Star-shaped blue edible flowers. Attracts pollinators. Companion to tomatoes and squash.'],
  ['Sweet Alyssum','Lobularia maritima','flower','full_sun','moderate',45,60,6,12,0.125,null,null,0,3,9,'Low-growing with honey scent. Attracts beneficial insects. Excellent ground cover around vegetables.'],
  ['Celosia','Celosia argentea','flower','full_sun','low',60,90,12,18,0.25,6,1,null,5,11,'Dramatic plume or cockscomb flowers. Very heat tolerant. Edible leaves in some cultures.'],
  ['Lantana','Lantana camara','flower','full_sun','low',90,180,24,36,0.25,null,2,null,8,11,'Texas favorite. Drought tolerant perennial. Butterfly magnet. Many colors available.'],
  ['Salvia','Salvia splendens','flower','full_sun','low',90,120,12,18,0.25,6,1,null,8,11,'Heat and drought tolerant. Hummingbird favorite. Red, pink, and purple varieties.'],
  ['Mexican Sunflower','Tithonia rotundifolia','flower','full_sun','low',60,90,24,36,0.25,null,null,0,5,11,'Large orange flowers. Very heat tolerant. Excellent butterfly attractor. Grows 4-6 feet tall.'],
  ['Echinacea','Echinacea purpurea','flower','full_sun','low',90,120,18,24,0.25,null,2,null,3,9,'Purple coneflower. Native perennial. Exceptional pollinator and medicinal plant.'],
  ['Black-Eyed Susan','Rudbeckia hirta','flower','full_sun','low',60,90,12,18,0.25,null,null,0,3,9,'Texas wildflower. Drought tolerant perennial. Excellent pollinator plant.'],
  ['Pentas','Pentas lanceolata','flower','full_sun','moderate',90,180,18,24,0.25,6,1,null,9,11,'Butterfly magnet. Thrives in Texas heat. Continuous bloomer spring through fall.'],
  ['Vinca','Catharanthus roseus','flower','full_sun','low',60,90,12,18,0.25,6,1,null,9,11,'Very heat tolerant annual. Drought resistant once established. Continuous bloomer.'],
];

console.log(`Inserting ${plants.length} plants...`);

const insertPlant = db.prepare(`
  INSERT OR IGNORE INTO plants
    (name, variety, category, sun_requirement, water_needs,
     days_to_maturity_min, days_to_maturity_max,
     spacing_in, row_spacing_in, planting_depth_in,
     seed_start_indoor_weeks, transplant_after_frost_weeks,
     direct_sow_after_frost_weeks,
     hardiness_zone_min, hardiness_zone_max,
     description, is_custom)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)
`);

const insertMany = db.transaction((rows) => {
  for (const row of rows) insertPlant.run(...row);
});
insertMany(plants);

// ── Care Guides ────────────────────────────────────────────────────────────

const careGuides = [
  // Tomato
  ['Tomato','watering','Water deeply 1-2 inches per week. Water at the base, never overhead. Use drip irrigation or soaker hose. Inconsistent watering causes blossom end rot and cracking. Mulch heavily to retain moisture.','weekly','summer'],
  ['Tomato','fertilizing','Apply balanced fertilizer (10-10-10) at planting. Switch to low-nitrogen, high-phosphorus fertilizer once flowering begins. Fertilize every 2-3 weeks during growing season. Calcium deficiency causes blossom end rot.','biweekly','summer'],
  ['Tomato','pruning','Remove suckers (growth between main stem and branches) for indeterminate varieties to improve airflow and fruit size. Pinch off growing tip in late summer to redirect energy to ripening fruit. Always use clean, sharp tools.','weekly','summer'],
  ['Tomato','pest_control','Inspect daily for hornworms, aphids, and stinkbugs. Use Bt for hornworms. Neem oil for aphids. Hand-pick large pests. Spray in evening to protect beneficial insects. Rotate crops annually.','weekly','summer'],
  // Pepper
  ['Bell Pepper','watering','Water 1-2 inches per week consistently. Peppers are sensitive to moisture swings — inconsistent watering causes blossom drop. Mulch to retain moisture in hot Texas summers.','weekly','summer'],
  ['Bell Pepper','fertilizing','Apply balanced fertilizer at planting. Once flowering starts, use a low-nitrogen fertilizer to avoid excessive leaf growth at the expense of fruit. Epsom salt spray (1 tbsp/gallon) can correct magnesium deficiency.','biweekly','summer'],
  // Cucumber
  ['Cucumber','watering','Cucumbers are 95% water. Provide 1-2 inches per week. Inconsistent moisture causes bitterness. Water at soil level to reduce disease. Use mulch to maintain even soil moisture.','daily','summer'],
  ['Cucumber','fertilizing','Side-dress with compost or balanced fertilizer every 3-4 weeks. Avoid over-fertilizing with nitrogen which causes excessive vine growth and reduces fruit set.','monthly','summer'],
  // Basil
  ['Basil','watering','Water when top inch of soil is dry. Water at base to prevent fungal issues. Prefers consistent moisture but not waterlogged. Wilts dramatically but recovers quickly when watered.','every 2-3 days','summer'],
  ['Basil','pruning','Pinch off flower buds as soon as they appear to extend leaf production by weeks or months. Harvest from top, cutting just above a leaf node. This encourages bushy growth and prevents bolting.','weekly','summer'],
  // Rosemary
  ['Rosemary','watering','Drought tolerant once established. Water deeply but infrequently — every 1-2 weeks in summer, less in winter. Overwatering causes root rot. Excellent drainage is essential.','biweekly','all'],
  ['Rosemary','pruning','Trim lightly after flowering to maintain shape. Never cut back more than one-third of the plant at once. Old woody stems do not regenerate. Prune in spring before new growth.','annually','spring'],
  // Carrot
  ['Carrot','watering','Keep soil consistently moist until germination (10-21 days). After establishment, water deeply once or twice a week. Inconsistent moisture causes cracking and forking.','twice weekly','all'],
  ['Carrot','fertilizing','Work compost into soil before planting. Avoid fresh manure which causes forking. Side-dress with low-nitrogen fertilizer. Too much nitrogen produces leafy tops and small roots.','once','spring'],
  // Garlic
  ['Garlic','watering','Water every 3-5 days during active growth in spring. Reduce watering when tops begin to yellow and die back (harvest time). Stop watering 2 weeks before harvest for best storage.','every 3-5 days','spring'],
  ['Garlic','fertilizing','Top-dress with nitrogen-rich fertilizer in early spring when shoots emerge. Stop fertilizing in May when scapes appear. High nitrogen late in season delays bulb development.','twice','spring'],
  // Blueberry
  ['Blueberry','watering','Requires consistent moisture especially during fruit development. Water 1-2 inches per week. Shallow roots dry out quickly. Mulch 4-6 inches deep with pine bark or wood chips.','weekly','all'],
  ['Blueberry','fertilizing','Use acid-forming fertilizer (azalea/camellia food or ammonium sulfate). Apply in early spring and again in late spring. Never use alkaline fertilizers. Test soil pH annually.','twice yearly','spring'],
  ['Blueberry','pruning','Remove dead, diseased, or crossing branches. On mature plants, remove 1-2 of the oldest canes each year to stimulate new productive growth. Do not prune young plants for first 2-3 years.','annually','late winter'],
  // Mint
  ['Mint','watering','Keep consistently moist. Mint loves water. In containers, may need daily watering in summer. Wilts quickly but recovers when watered.','daily','summer'],
  ['Mint','pruning','Harvest frequently by cutting stems back by half. This prevents flowering and extends the harvest season. Divide clumps every 2-3 years to maintain vigor.','weekly','summer'],
  // Okra
  ['Okra','watering','Drought tolerant but produces better with 1 inch of water per week. Heat tolerant — thrives in Texas summers. Mulch to retain moisture.','weekly','summer'],
  ['Okra','fertilizing','Work compost into soil before planting. Side-dress with balanced fertilizer every 4-6 weeks. Avoid excessive nitrogen which produces leaves at the expense of pods.','monthly','summer'],
  ['Okra','pruning','Harvest pods every 2-3 days when 3-4 inches long. Overmature pods are tough and woody. Removing lower leaves as season progresses improves air circulation.','every 2-3 days','summer'],
  // Sweet Potato
  ['Sweet Potato','watering','Needs moderate, consistent moisture during first month after planting slips. Drought tolerant once established. Reduce watering 3-4 weeks before harvest to improve flavor and storage.','weekly','summer'],
  ['Sweet Potato','fertilizing','Low nitrogen plant — excessive nitrogen produces large vines and small roots. Work potassium-rich fertilizer into soil before planting. Side-dress with wood ash or greensand.','once','summer'],
  // Marigold
  ['Marigold','watering','Drought tolerant once established. Water when top inch of soil is dry. Overwatering causes root rot and powdery mildew. Morning watering only.','weekly','summer'],
  ['Marigold','fertilizing','Light feeders. Work compost into soil at planting. Avoid high-nitrogen fertilizers which produce foliage at the expense of flowers.','once','spring'],
  // Lavender
  ['Lavender','watering','Drought tolerant Mediterranean herb. Water deeply every 2 weeks in summer, less in winter. Overwatering is the most common cause of death. Never let roots sit in water.','biweekly','summer'],
  ['Lavender','pruning','Cut back by one-third in spring after new growth appears. After flowering, deadhead spent blooms. Do not cut back into woody old growth — it will not regrow. Harvest stems when half the flowers are open.','twice yearly','spring'],
];

console.log('Inserting care guides...');
const insertCare = db.prepare(`
  INSERT INTO care_guides (plant_id, care_type, description, frequency, season)
  SELECT p.id, ?, ?, ?, ?
  FROM plants p WHERE p.name = ?
  LIMIT 1
`);
const insertCareMany = db.transaction((rows) => {
  for (const [plant, type, desc, freq, season] of rows) {
    insertCare.run(type, desc, freq, season, plant);
  }
});
insertCareMany(careGuides);

// ── Plant Diseases ─────────────────────────────────────────────────────────

const diseases = [
  ['Tomato','Early Blight','fungal','Dark brown spots with concentric rings on lower leaves. Yellow halo around spots. Leaves yellow and drop.','Remove affected leaves immediately. Apply copper fungicide or chlorothalonil. Improve air circulation. Avoid overhead watering.','Rotate crops. Mulch to prevent soil splash. Use drip irrigation. Space plants for airflow.'],
  ['Tomato','Late Blight','fungal','Water-soaked lesions on leaves that quickly turn brown-black. White mold on undersides. Spreads rapidly in cool, wet weather.','Remove and destroy all affected plant material. Apply copper-based fungicide preventively in humid weather. No cure once established — remove plant.','Plant resistant varieties. Avoid overhead watering. Ensure good air circulation. Monitor during cool, wet periods.'],
  ['Tomato','Blossom End Rot','physiological','Dark, sunken, leathery patch on blossom end of fruit. Caused by calcium deficiency due to inconsistent watering, not soil calcium.','Ensure consistent watering. Mulch heavily. Foliar spray with calcium chloride (1 tbsp/gallon). Remove affected fruit.','Consistent watering schedule. Mulch. Avoid high-nitrogen fertilizers. Maintain soil pH 6.5.'],
  ['Tomato','Fusarium Wilt','fungal','Yellowing starting on one side of plant. Brown discoloration in stem when cut. Plants wilt and die.','No cure. Remove and destroy infected plants. Do not compost. Soil remains infected for years.','Plant resistant varieties (look for F on tag). Rotate crops. Solarize soil.'],
  ['Tomato','Tomato Hornworm','pest','Large green caterpillars with white stripes eating large holes in leaves and fruit. Look for dark droppings on leaves.','Hand pick caterpillars. Apply Bt (Bacillus thuringiensis). Hornworms with white egg masses — leave them (parasitic wasps at work).','Encourage natural predators. Till soil in fall to destroy pupae. Inspect plants daily.'],
  ['Pepper','Bacterial Leaf Spot','bacterial','Small, water-soaked spots on leaves that turn brown with yellow halos. Spots may fall out leaving holes. Fruit develops raised corky spots.','Remove affected leaves. Apply copper fungicide. Avoid overhead watering. Improve air circulation.','Use disease-free seed. Rotate crops. Avoid working with wet plants. Copper spray preventively.'],
  ['Cucumber','Powdery Mildew','fungal','White powdery coating on upper leaf surfaces. Leaves yellow and die. Spreads rapidly in humid conditions.','Apply potassium bicarbonate, neem oil, or sulfur fungicide. Remove heavily infected leaves. Improve air circulation.','Plant resistant varieties. Space properly. Avoid overhead watering. Increase sunlight.'],
  ['Cucumber','Cucumber Mosaic Virus','viral','Mottled yellow-green patterns on leaves. Stunted growth. Distorted, bitter fruit.','No cure. Remove infected plants immediately to prevent spread. Control aphids which transmit virus.','Control aphid populations. Remove weeds. Plant resistant varieties. Use floating row covers early season.'],
  ['Squash','Squash Vine Borer','pest','Sudden wilting of entire vine. Sawdust-like frass at base of plant. Larva tunneling inside stem.','Cut open stem, remove larva, bury stem section to encourage re-rooting. Use Bt preventively on stem bases. Inject Bt into stem.','Cover plants with row covers until flowering. Wrap stem bases with foil. Plant second succession in midsummer.'],
  ['Squash','Squash Bug','pest','Gray-brown bugs and copper-colored egg clusters on leaf undersides. Leaves wilt and turn black. Toxic saliva injected into plant.','Hand remove adults and eggs. Apply neem oil or pyrethrin to undersides of leaves. Lay boards nearby overnight and destroy congregating bugs in morning.','Clean up garden debris in fall. Rotate crops. Use row covers early. Resistant varieties help.'],
  ['Brassicas','Cabbage Worms','pest','Pale green caterpillars eating ragged holes in leaves. Fine green frass on leaves. White butterflies hovering around plants.','Apply Bt (Bacillus thuringiensis) weekly. Hand pick caterpillars and eggs. Spinosad effective for heavy infestations.','Cover with floating row cover to exclude butterflies. Check leaf undersides weekly for eggs. Encourage parasitic wasps.'],
  ['Brassicas','Black Rot','bacterial','Yellow V-shaped lesions at leaf margins. Black veins in affected tissue. Leaves wilt and drop. Entire plant may collapse.','No cure. Remove and destroy infected plants. Do not compost. Disinfect tools.','Use certified disease-free seed. Rotate crops 3-4 years. Avoid overhead watering. Improve drainage.'],
  ['Onion','Onion Thrips','pest','Silver streaking or stippling on leaves. Distorted growth. Tiny yellow-brown insects barely visible.','Apply spinosad or insecticidal soap. Avoid dusty conditions. Blue sticky traps attract thrips.','Reflective mulch deters thrips. Overhead irrigation washes off thrips. Avoid planting near grain fields.'],
  ['Garlic','White Rot','fungal','Yellow, dying leaves on one side. Fluffy white mold at base with small black sclerotia. Plant lifts out easily.','No cure. Remove all infected plants and surrounding soil. Do not compost. Keep area clear for 20+ years.','Never plant alliums in infected soil. Use clean planting material. Improve drainage.'],
  ['Basil','Downy Mildew','fungal','Yellowing on upper leaf surface. Dark purplish-gray fuzzy sporulation on undersides. Leaves curl downward.','Remove infected leaves. Apply copper fungicide or Regalia. Improve air circulation. Avoid overhead watering.','Plant resistant varieties (Eleonora, Amazel). Space widely. Avoid humid, crowded conditions.'],
  ['Basil','Fusarium Wilt','fungal','Sudden wilting of entire plant. Brown discoloration in stem. Streaking on stems.','Remove and destroy infected plants. Do not plant basil in same location for 3+ years.','Plant resistant varieties. Use clean soil or soilless mix. Avoid overwatering.'],
  ['Rosemary','Root Rot','fungal','Yellowing leaves. Wilting despite adequate moisture. Black, mushy roots. Plant decline and death.','Remove from soil. Trim all black roots. Treat with hydrogen peroxide solution. Replant in fresh, well-draining soil.','Plant in raised beds or sandy soil. Ensure excellent drainage. Never overwater. Avoid clay soils.'],
  ['Carrot','Carrot Rust Fly','pest','Reddish-brown tunnels in roots. Wilting foliage. Orange maggots inside roots.','Destroy affected roots. Apply beneficial nematodes to soil.','Cover with row covers after planting. Delay spring planting until late May to avoid first generation. Rotate crops.'],
  ['Tomato','Septoria Leaf Spot','fungal','Small circular spots with dark borders and light centers. Many spots on lower leaves which yellow and drop. Spots have tiny dark dots in center.','Remove infected leaves. Apply chlorothalonil or copper fungicide. Mulch to prevent soil splash.','Rotate crops. Mulch heavily. Use drip irrigation. Remove plant debris in fall.'],
  ['Pepper','Phytophthora Blight','fungal','Dark lesions at base of stem causing plant collapse. Fruit develops water-soaked lesions. Spreads rapidly in waterlogged soil.','Remove infected plants. Improve drainage. Apply phosphonate fungicide preventively.','Plant in raised beds. Ensure excellent drainage. Rotate crops. Avoid overwatering.'],
];

console.log('Inserting disease data...');
const insertDisease = db.prepare(`
  INSERT INTO plant_diseases (plant_id, disease_name, type, symptoms, treatment, prevention)
  SELECT p.id, ?, ?, ?, ?, ?
  FROM plants p WHERE p.name = ?
  LIMIT 1
`);
const insertDiseaseMany = db.transaction((rows) => {
  for (const [plant, name, type, symptoms, treatment, prevention] of rows) {
    insertDisease.run(name, type, symptoms, treatment, prevention, plant);
  }
});
insertDiseaseMany(diseases);

// ── Plant FAQ ──────────────────────────────────────────────────────────────

const faqs = [
  ['Tomato','Why are my tomato leaves curling?','Leaf curl in tomatoes is usually caused by one of three things: (1) Physiological leaf roll — normal response to heat or moisture stress, not harmful; (2) Viral disease — mosaic-patterned curling with mottling; (3) Herbicide drift — cupping and distortion. Check for other symptoms to identify the cause.'],
  ['Tomato','Why are my tomatoes not turning red?','Tomatoes need temperatures between 65-85°F to produce lycopene (red pigment). Above 95°F they stop ripening. In Texas summers, pick tomatoes at the breaker stage (first blush of color) and ripen indoors. Harvest all green tomatoes before first frost.'],
  ['Tomato','How deep should I plant tomatoes?','Plant tomatoes deeply — bury 2/3 of the stem. Roots will form all along the buried stem, creating a stronger, more drought-resistant plant. Remove lower leaves before planting deep.'],
  ['Tomato','Why is my tomato plant wilting in the afternoon?','Afternoon wilt in tomatoes is normal during Texas summers when temperatures exceed 95°F. If the plant recovers in the evening, it is likely just heat stress. If it does not recover, check for root problems, fusarium wilt, or Southern blight.'],
  ['Bell Pepper','Why are my peppers not producing fruit?','Peppers stop setting fruit when temperatures exceed 90°F or drop below 60°F. In Texas, this is common in midsummer. Flowers drop but the plant will resume production when temperatures moderate. Keep plants healthy and they will produce heavily in fall.'],
  ['Cucumber','Why are my cucumbers bitter?','Bitterness in cucumbers is caused by cucurbitacin, produced under stress conditions: heat, drought, inconsistent watering, or temperature swings. Use burpless varieties and harvest promptly when ripe. Peel skin and cut off blossom end where bitterness concentrates.'],
  ['Cucumber','When should I harvest cucumbers?','Harvest slicing cucumbers at 6-8 inches, pickling at 2-4 inches. Check daily — cucumbers grow fast. Overripe cucumbers turn yellow and signal the plant to stop producing. Always harvest with scissors or knife rather than pulling.'],
  ['Zucchini','Why does my zucchini have flowers but no fruit?','Zucchini produce separate male and female flowers. Male flowers appear first (slim stem). Female flowers have a tiny squash at the base. No fruit without pollination. If bees are scarce, hand pollinate by transferring pollen from male to female flower with a small paintbrush or cotton swab.'],
  ['Basil','Why is my basil turning yellow?','Yellow basil leaves are usually caused by: (1) Overwatering/poor drainage; (2) Nitrogen deficiency; (3) Cold temperatures below 50°F; (4) Root-bound container. Ensure well-draining soil, warmth, and adequate nutrients.'],
  ['Basil','Why is my basil bolting?','Basil bolts (flowers) in response to heat, long days, or stress. Once it bolts, leaf production slows and flavor weakens. Pinch flower buds immediately when you see them. Grow multiple plants and succession plant every 2-3 weeks for continuous harvest.'],
  ['Rosemary','Can rosemary survive Texas summers?','Rosemary loves Texas summers! It is one of the most reliable herbs for the region. Ensure excellent drainage as the only real threat is waterlogged roots during rainy periods. Plant in raised beds or lean, sandy soil. Multiple varieties grow into beautiful perennial shrubs.'],
  ['Garlic','When should I plant garlic in Texas?','Plant garlic in Texas from October through December. Garlic needs cold temperatures to form bulbs properly. In Zone 8b-9a, plant softneck varieties which need less cold. Harvest when about half the leaves have yellowed and fallen, typically May-June.'],
  ['Blueberry','Why wont my blueberries produce fruit?','Blueberries need: (1) Acidic soil pH 4.5-5.5 (most critical); (2) Adequate chill hours in winter; (3) Cross-pollination with a second variety. Test soil pH and amend with sulfur if too alkaline. Rabbiteye and Southern highbush varieties work best in Texas.'],
  ['Okra','When should I plant okra in Texas?','Plant okra after the last frost when soil temperature is consistently above 65°F — typically March-April in Central Texas. Okra thrives in heat and is one of the most reliable summer crops for Texas. It will produce continuously through summer and fall.'],
  ['Sweet Potato','How do I know when sweet potatoes are ready to harvest?','Sweet potatoes are ready about 90-120 days after planting slips. Harvest before the first frost. Look for cracks in the soil surface and yellowing vines. Dig carefully to avoid damaging the tubers. Cure in warm (80-85°F), humid conditions for 1-2 weeks before storage.'],
  ['Carrot','Why are my carrots forked or stubby?','Forked carrots are caused by: (1) Rocky or cloddy soil blocking growth; (2) Fresh manure in soil; (3) Excessive fertilizer. Prepare a 12-inch deep, loose, stone-free bed. Raised beds with loose, sandy soil produce the straightest carrots.'],
  ['Onion','Why are my onions not forming bulbs?','Onions are day-length sensitive. Short-day onions (best for the South) form bulbs when days reach 10-12 hours (spring). Long-day varieties planted in the South never bulb properly. Use short-day varieties like 1015Y, Granex, or Grano for Texas.'],
  ['Lavender','Why is my lavender dying?','The most common causes of lavender death are: (1) Overwatering or poor drainage; (2) High humidity causing fungal issues; (3) Alkaline or clay soil. In humid Texas areas, plant in raised beds with 50% gravel or perlite mix. Spanish lavender (L. stoechas) is more humidity tolerant.'],
  ['Mint','How do I keep mint from taking over?','Contain mint by growing it in sunken containers (pots buried in the ground) or in pots above ground. You can also create a root barrier by sinking plastic edging 12 inches deep. Harvest regularly to slow spreading.'],
  ['Strawberry','When do strawberries produce in Texas?','June-bearing strawberries produce one large crop in spring (April-May in Texas). Everbearing varieties produce smaller crops in spring and fall. Plant in fall (October-November) for best spring production. Replace beds every 3-4 years for maximum yield.'],
];

console.log('Inserting FAQ data...');
const insertFaq = db.prepare(`
  INSERT INTO plant_faq (plant_id, question, answer)
  SELECT p.id, ?, ?
  FROM plants p WHERE p.name = ?
  LIMIT 1
`);
const insertFaqMany = db.transaction((rows) => {
  for (const [plant, q, a] of rows) {
    insertFaq.run(q, a, plant);
  }
});
insertFaqMany(faqs);

// ── Summary ────────────────────────────────────────────────────────────────

const plantCount = db.prepare('SELECT COUNT(*) as n FROM plants').get().n;
const careCount = db.prepare('SELECT COUNT(*) as n FROM care_guides').get().n;
const diseaseCount = db.prepare('SELECT COUNT(*) as n FROM plant_diseases').get().n;
const faqCount = db.prepare('SELECT COUNT(*) as n FROM plant_faq').get().n;

console.log('\n✓ Seed complete!');
console.log(`  Plants:       ${plantCount}`);
console.log(`  Care guides:  ${careCount}`);
console.log(`  Diseases:     ${diseaseCount}`);
console.log(`  FAQs:         ${faqCount}`);

db.close();
