const express = require('express');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

// Load a local .env file without an extra dependency. Existing process env wins.
const envFile = path.join(__dirname, '.env');
try {
 const rawEnv = require('fs').readFileSync(envFile, 'utf8');
 for (const line of rawEnv.split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
  if (!match || Object.prototype.hasOwnProperty.call(process.env, match[1])) continue;
  let value = match[2];
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
  process.env[match[1]] = value;
 }
} catch (error) {
 if (error.code !== 'ENOENT') throw error;
}

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 8081);
const DATA_DIR = path.resolve(process.env.FOOD_PLAN_DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, 'data'));
const DB_PATH = process.env.FOOD_PLAN_DB_PATH ? path.resolve(process.env.FOOD_PLAN_DB_PATH) : path.join(DATA_DIR, 'food-plan.sqlite');
const RECEIPT_DIR = path.join(DATA_DIR, 'receipts');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(RECEIPT_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
 password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS recipes (
 id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT NOT NULL, description TEXT DEFAULT '',
 ingredients TEXT NOT NULL, instructions TEXT NOT NULL, servings INTEGER NOT NULL DEFAULT 2,
 minutes INTEGER NOT NULL DEFAULT 30, category TEXT DEFAULT 'Dinner', source TEXT DEFAULT 'custom',
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS plans (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, plan_date TEXT NOT NULL,
 meal_type TEXT NOT NULL, recipe_id INTEGER, custom_title TEXT DEFAULT '',
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS gusio_connections (
 user_id INTEGER PRIMARY KEY, gusio_user_id TEXT, access_token TEXT, connected_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS points_wallets (
 user_id INTEGER PRIMARY KEY, points INTEGER NOT NULL DEFAULT 0,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS points_events (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, amount INTEGER NOT NULL,
 reason TEXT NOT NULL, created_at TEXT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS daily_mission_claims (
 user_id INTEGER NOT NULL, mission_date TEXT NOT NULL, mission_key TEXT NOT NULL,
 claimed_at TEXT NOT NULL, PRIMARY KEY(user_id,mission_date,mission_key),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS shopping_checks (
 user_id INTEGER NOT NULL, item_key TEXT NOT NULL, checked INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL, PRIMARY KEY(user_id,item_key),
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS recipe_favorites (
 user_id INTEGER NOT NULL, recipe_id INTEGER NOT NULL, created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,recipe_id), FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS budgets (
 user_id INTEGER PRIMARY KEY, weekly_limit REAL NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS pantry_items (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL,
 quantity TEXT DEFAULT '', category TEXT DEFAULT 'Other', expires_on TEXT DEFAULT '',
 notes TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS expenses (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, title TEXT NOT NULL,
 amount REAL NOT NULL, spent_on TEXT NOT NULL, store TEXT DEFAULT '',
 created_at TEXT NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS receipts (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, expense_id INTEGER,
 store TEXT NOT NULL DEFAULT '', receipt_date TEXT NOT NULL, total REAL NOT NULL,
 currency TEXT NOT NULL DEFAULT 'DKK', notes TEXT NOT NULL DEFAULT '',
 file_name TEXT NOT NULL DEFAULT '', file_mime TEXT NOT NULL DEFAULT '',
 file_path TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_receipts_user_date ON receipts(user_id,receipt_date DESC,id DESC);
CREATE TABLE IF NOT EXISTS family_groups (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, owner_user_id INTEGER NOT NULL,
 invite_code TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL,
 FOREIGN KEY(owner_user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS family_group_members (
 group_id INTEGER NOT NULL, user_id INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'Member',
 joined_at TEXT NOT NULL, PRIMARY KEY(group_id,user_id), UNIQUE(user_id),
 FOREIGN KEY(group_id) REFERENCES family_groups(id), FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS family_group_state (
 group_id INTEGER PRIMARY KEY, data_json TEXT NOT NULL DEFAULT '{"tasks":[],"completedLessons":[],"goals":[]}',
 updated_at TEXT NOT NULL, FOREIGN KEY(group_id) REFERENCES family_groups(id)
);
CREATE TABLE IF NOT EXISTS shopping_items (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL, quantity TEXT DEFAULT '',
 category TEXT DEFAULT 'Other', checked INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'manual',
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_shopping_items_user ON shopping_items(user_id,checked,category,name);
CREATE TABLE IF NOT EXISTS family_meals (
 id INTEGER PRIMARY KEY, group_id INTEGER NOT NULL, user_id INTEGER NOT NULL, meal_date TEXT NOT NULL,
 meal_type TEXT NOT NULL, recipe_id INTEGER, custom_title TEXT DEFAULT '', created_at TEXT NOT NULL,
 FOREIGN KEY(group_id) REFERENCES family_groups(id), FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(recipe_id) REFERENCES recipes(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_family_meals_group_date ON family_meals(group_id,meal_date,meal_type);
CREATE TABLE IF NOT EXISTS user_preferences (
 user_id INTEGER PRIMARY KEY, theme TEXT NOT NULL DEFAULT 'light', language TEXT NOT NULL DEFAULT 'en',
 updated_at TEXT NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS family_shopping_items (
 id INTEGER PRIMARY KEY, group_id INTEGER NOT NULL, added_by INTEGER NOT NULL,
 name TEXT NOT NULL, quantity TEXT DEFAULT '', category TEXT DEFAULT 'Other',
 checked INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'manual',
 checked_by INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 FOREIGN KEY(group_id) REFERENCES family_groups(id),
 FOREIGN KEY(added_by) REFERENCES users(id), FOREIGN KEY(checked_by) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_family_shopping_group ON family_shopping_items(group_id,checked,category,name);
CREATE TABLE IF NOT EXISTS price_imports (
 id INTEGER PRIMARY KEY, store_id TEXT NOT NULL, product_key TEXT NOT NULL,
 display TEXT NOT NULL, product TEXT NOT NULL DEFAULT '', price REAL NOT NULL,
 unit TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'Other', details TEXT NOT NULL DEFAULT '',
 valid_from TEXT NOT NULL, valid_until TEXT NOT NULL, source_name TEXT NOT NULL,
 source_url TEXT NOT NULL, checked_at TEXT NOT NULL, imported_by INTEGER NOT NULL,
 created_at TEXT NOT NULL, UNIQUE(store_id,product_key,valid_from,valid_until,source_url),
 FOREIGN KEY(imported_by) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_price_imports_validity ON price_imports(store_id,valid_from,valid_until);
CREATE TABLE IF NOT EXISTS ai_messages (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, role TEXT NOT NULL CHECK(role IN ('user','assistant')),
 content TEXT NOT NULL, provider TEXT DEFAULT '', created_at TEXT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_ai_messages_user ON ai_messages(user_id,id DESC);
CREATE TABLE IF NOT EXISTS auth_tokens (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, token_hash TEXT UNIQUE NOT NULL,
 purpose TEXT NOT NULL CHECK(purpose IN ('verify_email','reset_password')),
 expires_at INTEGER NOT NULL, used_at TEXT DEFAULT '', created_at TEXT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_user ON auth_tokens(user_id,purpose,expires_at);
CREATE TABLE IF NOT EXISTS user_notifications (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
 kind TEXT NOT NULL DEFAULT 'info', read_at TEXT DEFAULT '', created_at TEXT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_notifications ON user_notifications(user_id,id DESC);
CREATE TABLE IF NOT EXISTS cooking_sessions (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, recipe_id INTEGER NOT NULL,
 current_step INTEGER NOT NULL DEFAULT 0, completed_json TEXT NOT NULL DEFAULT '[]',
 status TEXT NOT NULL DEFAULT 'active', started_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 completed_at TEXT DEFAULT '', FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_cooking_sessions_user ON cooking_sessions(user_id,status,updated_at DESC);
CREATE TABLE IF NOT EXISTS price_feed_syncs (
 id INTEGER PRIMARY KEY, store_id TEXT NOT NULL, status TEXT NOT NULL,
 offer_count INTEGER NOT NULL DEFAULT 0, message TEXT NOT NULL DEFAULT '',
 synced_at TEXT NOT NULL, initiated_by INTEGER NOT NULL,
 FOREIGN KEY(initiated_by) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_price_feed_sync_store ON price_feed_syncs(store_id,synced_at DESC);
CREATE TABLE IF NOT EXISTS push_subscriptions (
 id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, endpoint TEXT NOT NULL UNIQUE,
 subscription_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions(user_id);
CREATE TABLE IF NOT EXISTS academy_quiz_progress (
 user_id INTEGER NOT NULL, quiz_id TEXT NOT NULL, best_score INTEGER NOT NULL DEFAULT 0,
 attempts INTEGER NOT NULL DEFAULT 0, completed_at TEXT NOT NULL DEFAULT '',
 reward_claimed INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL,
 PRIMARY KEY(user_id,quiz_id), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

`);


function ensureColumn(table, column, definition) {
 const columns = db.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name);
 if (!columns.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
// Additive recipe metadata migration keeps all v2.x user data intact.
ensureColumn('recipes','allergens_json',"TEXT NOT NULL DEFAULT '[]'");
ensureColumn('recipes','dietary_tags_json',"TEXT NOT NULL DEFAULT '[]'");
ensureColumn('recipes','nutrition_json',"TEXT NOT NULL DEFAULT '{}'");
ensureColumn('recipes','image_path',"TEXT NOT NULL DEFAULT ''");
ensureColumn('recipes','difficulty',"TEXT NOT NULL DEFAULT 'Medium'");
ensureColumn('users','email_verified',"INTEGER NOT NULL DEFAULT 1");
ensureColumn('sessions','csrf_hash',"TEXT NOT NULL DEFAULT ''");
ensureColumn('gusio_connections','refresh_token',"TEXT NOT NULL DEFAULT ''");
ensureColumn('gusio_connections','token_expires_at',"INTEGER NOT NULL DEFAULT 0");
ensureColumn('gusio_connections','token_scope',"TEXT NOT NULL DEFAULT ''");
ensureColumn('user_preferences','allergen_exclusions_json',"TEXT NOT NULL DEFAULT '[]'");
ensureColumn('user_preferences','auto_speak_ai',"INTEGER NOT NULL DEFAULT 0");

const seed = db.prepare("SELECT COUNT(*) AS n FROM recipes WHERE source='system'").get().n;
if (!seed) {
 const insert = db.prepare(`INSERT INTO recipes(user_id,title,description,ingredients,instructions,servings,minutes,category,source,created_at)
 VALUES(NULL,?,?,?,?,?,?,?,?,?)`);
 const recipes = [
  ["Creamy tomato pasta","Quick family-friendly pasta.","[{\"name\":\"Pasta\",\"qty\":\"300 g\"},{\"name\":\"Chopped tomatoes\",\"qty\":\"1 can\"},{\"name\":\"Cooking cream\",\"qty\":\"150 ml\"},{\"name\":\"Onion\",\"qty\":\"1\"}]","1. Cook pasta. 2. Soften onion. 3. Add tomatoes and cream, simmer 8 minutes. 4. Mix with pasta.",4,25,"Dinner"],
  ["Oatmeal with apple","Simple breakfast with pantry ingredients.","[{\"name\":\"Oats\",\"qty\":\"160 g\"},{\"name\":\"Milk or plant drink\",\"qty\":\"600 ml\"},{\"name\":\"Apple\",\"qty\":\"1\"},{\"name\":\"Cinnamon\",\"qty\":\"to taste\"}]","1. Simmer oats with milk. 2. Grate or chop apple. 3. Serve with cinnamon.",4,10,"Breakfast"],
  ["Chickpea wraps","A flexible vegetarian lunch.","[{\"name\":\"Tortilla wraps\",\"qty\":\"4\"},{\"name\":\"Chickpeas\",\"qty\":\"1 can\"},{\"name\":\"Yoghurt\",\"qty\":\"100 g\"},{\"name\":\"Cucumber\",\"qty\":\"1/2\"},{\"name\":\"Lettuce\",\"qty\":\"1 handful\"}]","1. Drain chickpeas. 2. Mix yoghurt with seasoning. 3. Fill wraps with chickpeas and vegetables.",4,15,"Lunch"],
  ["Oven salmon and potatoes","Easy tray-bake dinner.","[{\"name\":\"Salmon\",\"qty\":\"400 g\"},{\"name\":\"Potatoes\",\"qty\":\"700 g\"},{\"name\":\"Broccoli\",\"qty\":\"1 head\"},{\"name\":\"Oil\",\"qty\":\"1 tbsp\"}]","1. Heat oven to 200°C. 2. Roast chopped potatoes for 20 minutes. 3. Add salmon and broccoli; bake until cooked through.",4,35,"Dinner"],
  ["Banana pancakes","Weekend breakfast idea.","[{\"name\":\"Bananas\",\"qty\":\"2\"},{\"name\":\"Eggs\",\"qty\":\"2\"},{\"name\":\"Oats\",\"qty\":\"80 g\"},{\"name\":\"Baking powder\",\"qty\":\"1 tsp\"}]","1. Mash bananas. 2. Mix with eggs, oats and baking powder. 3. Cook small pancakes in a lightly oiled pan.",3,20,"Breakfast"]
 ];
 for (const r of recipes) insert.run(...r,'system',new Date().toISOString());
}
// Expand the built-in recipe catalogue without replacing any existing recipe.
const extendedSeeds = [
 {title:'Lentil and vegetable soup',description:'A filling plant-based soup with carrots and tomatoes.',category:'Lunch',minutes:35,servings:4,ingredients:[['Red lentils','200 g'],['Carrots','2'],['Chopped tomatoes','1 can'],['Vegetable stock','800 ml'],['Onion','1']],instructions:'1. Rinse the lentils. 2. Soften onion and carrots. 3. Add lentils, tomatoes and stock. 4. Simmer until tender, stirring occasionally.',allergens:[],tags:['Vegetarian','Vegan','Dairy-free'],nutrition:{caloriesKcal:320,proteinG:17,carbsG:52,fatG:5}},
 {title:'Chicken rice bowl',description:'A simple balanced bowl with vegetables and rice.',category:'Dinner',minutes:30,servings:4,ingredients:[['Chicken breast','400 g'],['Rice','250 g'],['Bell pepper','1'],['Cucumber','1/2'],['Plain yoghurt','100 g']],instructions:'1. Cook rice. 2. Cook chicken fully in a pan. 3. Chop vegetables. 4. Serve with yoghurt sauce.',allergens:['Milk'],tags:['High-protein'],nutrition:{caloriesKcal:460,proteinG:38,carbsG:52,fatG:10}},
 {title:'Vegetable fried rice',description:'A useful way to turn leftover rice into a quick meal.',category:'Dinner',minutes:20,servings:3,ingredients:[['Cooked rice','450 g'],['Eggs','2'],['Frozen peas','100 g'],['Carrot','1'],['Soy sauce','2 tbsp']],instructions:'1. Prepare vegetables. 2. Scramble eggs. 3. Add rice and peas. 4. Stir-fry until hot and finish with soy sauce.',allergens:['Eggs','Soy'],tags:['Budget-friendly','Vegetarian'],nutrition:{caloriesKcal:390,proteinG:13,carbsG:62,fatG:9}},
 {title:'Baked potato and bean bowls',description:'Affordable baked potatoes with a warm bean topping.',category:'Dinner',minutes:45,servings:4,ingredients:[['Potatoes','4 large'],['Kidney beans','1 can'],['Sweetcorn','150 g'],['Tomato salsa','150 g'],['Cheddar','80 g']],instructions:'1. Bake potatoes at 200°C until tender. 2. Warm beans, corn and salsa. 3. Split potatoes and add topping and cheese.',allergens:['Milk'],tags:['Vegetarian','Budget-friendly','Gluten-free'],nutrition:{caloriesKcal:430,proteinG:18,carbsG:70,fatG:9}},
 {title:'Apple cinnamon overnight oats',description:'Prepare breakfast the night before.',category:'Breakfast',minutes:10,servings:2,ingredients:[['Oats','100 g'],['Milk','240 ml'],['Apple','1'],['Chia seeds','1 tbsp'],['Cinnamon','to taste']],instructions:'1. Mix oats, milk and chia. 2. Grate the apple and stir in. 3. Cover and refrigerate overnight. 4. Add cinnamon before serving.',allergens:['Oats','Milk'],tags:['Vegetarian','Make-ahead'],nutrition:{caloriesKcal:310,proteinG:11,carbsG:49,fatG:8}},
 {title:'Spinach and cheese omelette',description:'A quick meal with eggs and leafy greens.',category:'Breakfast',minutes:12,servings:2,ingredients:[['Eggs','4'],['Spinach','60 g'],['Feta','50 g'],['Milk','1 tbsp'],['Oil','1 tsp']],instructions:'1. Whisk eggs and milk. 2. Wilt spinach in a pan. 3. Add eggs and cook gently. 4. Sprinkle with feta and fold.',allergens:['Eggs','Milk'],tags:['Vegetarian','Gluten-free'],nutrition:{caloriesKcal:290,proteinG:21,carbsG:4,fatG:21}},
 {title:'Tuna and sweetcorn pasta',description:'A family-friendly pantry pasta.',category:'Lunch',minutes:20,servings:4,ingredients:[['Pasta','300 g'],['Tuna','2 cans'],['Sweetcorn','150 g'],['Plain yoghurt','100 g'],['Peas','100 g']],instructions:'1. Cook pasta. 2. Drain tuna. 3. Mix tuna, corn, peas and yoghurt. 4. Fold through pasta and serve.',allergens:['Fish','Wheat','Milk'],tags:['Budget-friendly'],nutrition:{caloriesKcal:440,proteinG:28,carbsG:60,fatG:9}},
 {title:'Roasted vegetable couscous',description:'Colourful roasted vegetables with fluffy couscous.',category:'Lunch',minutes:30,servings:4,ingredients:[['Couscous','250 g'],['Courgette','1'],['Red pepper','1'],['Red onion','1'],['Chickpeas','1 can']],instructions:'1. Roast chopped vegetables and chickpeas with oil at 210°C. 2. Prepare couscous with hot water. 3. Fluff and combine.',allergens:['Wheat'],tags:['Vegetarian','Vegan option'],nutrition:{caloriesKcal:420,proteinG:15,carbsG:72,fatG:8}},
 {title:'Banana yoghurt smoothie',description:'A quick breakfast or snack smoothie.',category:'Snack',minutes:5,servings:2,ingredients:[['Bananas','2'],['Plain yoghurt','200 g'],['Milk','150 ml'],['Oats','30 g']],instructions:'1. Add all ingredients to a blender. 2. Blend until smooth. 3. Serve straight away.',allergens:['Milk','Oats'],tags:['Vegetarian'],nutrition:{caloriesKcal:250,proteinG:10,carbsG:42,fatG:5}},
 {title:'Carrot and red lentil curry',description:'Mild coconut curry with lentils and rice.',category:'Dinner',minutes:35,servings:4,ingredients:[['Red lentils','200 g'],['Carrots','2'],['Coconut milk','1 can'],['Curry powder','2 tsp'],['Rice','250 g']],instructions:'1. Cook rice. 2. Simmer lentils, carrots, coconut milk and curry powder with water until soft. 3. Serve over rice.',allergens:[],tags:['Vegetarian','Vegan','Dairy-free','Gluten-free'],nutrition:{caloriesKcal:510,proteinG:18,carbsG:78,fatG:14}},
 {title:'Berry yoghurt bowl',description:'An easy snack with fruit, yoghurt and seeds.',category:'Snack',minutes:5,servings:2,ingredients:[['Plain yoghurt','250 g'],['Mixed berries','150 g'],['Pumpkin seeds','1 tbsp'],['Honey','1 tsp']],instructions:'1. Spoon yoghurt into bowls. 2. Add berries and seeds. 3. Drizzle with honey.',allergens:['Milk'],tags:['Vegetarian','Gluten-free'],nutrition:{caloriesKcal:190,proteinG:11,carbsG:24,fatG:6}},
 {title:'Tomato basil penne',description:'Penne with a quick tomato and basil sauce.',category:'Lunch',minutes:22,servings:4,ingredients:[['Penne pasta','320 g'],['Cherry tomatoes','250 g'],['Chopped tomatoes','1 can'],['Fresh basil','1 handful'],['Parmesan','40 g']],instructions:'1. Cook the penne according to the package directions. 2. Simmer chopped tomatoes and cherry tomatoes until softened. 3. Stir through basil. 4. Combine with pasta and finish with Parmesan.',allergens:['Wheat','Milk'],tags:['Vegetarian'],nutrition:{caloriesKcal:410,proteinG:16,carbsG:68,fatG:9}},
 {title:'Mild tomato and bean stew',description:'One-pot tomato stew served with bread or rice.',category:'Dinner',minutes:25,servings:4,ingredients:[['White beans','2 cans'],['Chopped tomatoes','1 can'],['Onion','1'],['Carrot','1'],['Paprika','1 tsp']],instructions:'1. Soften onion and carrot. 2. Add beans, tomatoes and paprika. 3. Simmer 15 minutes. 4. Serve with bread or rice.',allergens:[],tags:['Vegetarian','Vegan','Budget-friendly'],nutrition:{caloriesKcal:330,proteinG:17,carbsG:54,fatG:4}},
 {title:'Greek chickpea salad',description:'Chickpeas, cucumber, tomato and feta in a bright lunch salad.',category:'Lunch',minutes:15,servings:3,ingredients:[['Chickpeas','1 can'],['Cucumber','1'],['Tomatoes','2'],['Feta','80 g'],['Olive oil','1 tbsp'],['Lemon','1/2']],instructions:'1. Drain and rinse chickpeas. 2. Wash and chop vegetables. 3. Crumble feta over the salad. 4. Add lemon and oil, then mix.',allergens:['Milk'],tags:['Vegetarian','Gluten-free'],nutrition:{caloriesKcal:360,proteinG:16,carbsG:39,fatG:16}},
 {title:'Mild three-bean chilli',description:'A budget-friendly bean chilli with rice.',category:'Dinner',minutes:35,servings:4,ingredients:[['Kidney beans','1 can'],['Black beans','1 can'],['Sweetcorn','120 g'],['Chopped tomatoes','1 can'],['Rice','250 g'],['Paprika','1 tsp']],instructions:'1. Rinse the beans. 2. Simmer beans, corn, tomatoes and mild spices until hot. 3. Cook rice separately. 4. Serve together.',allergens:[],tags:['Vegetarian','Vegan','Budget-friendly'],nutrition:{caloriesKcal:440,proteinG:19,carbsG:78,fatG:5}},
 {title:'Chicken and vegetable noodle soup',description:'A warming soup with noodles and vegetables.',category:'Lunch',minutes:30,servings:4,ingredients:[['Chicken breast','300 g'],['Egg noodles','180 g'],['Carrots','2'],['Stock','1 litre'],['Frozen peas','100 g']],instructions:'1. Bring stock to a simmer with sliced carrots. 2. Add chicken and cook fully. 3. Add noodles and peas. 4. Check the chicken is thoroughly cooked before serving.',allergens:['Wheat','Eggs'],tags:['High-protein'],nutrition:{caloriesKcal:390,proteinG:29,carbsG:49,fatG:7}},
 {title:'Tofu and vegetable rice stir-fry',description:'A simple plant-based meal with tofu and colourful vegetables.',category:'Dinner',minutes:25,servings:3,ingredients:[['Firm tofu','250 g'],['Rice','200 g'],['Broccoli','150 g'],['Bell pepper','1'],['Soy sauce','1 tbsp'],['Oil','1 tsp']],instructions:'1. Cook rice. 2. Prepare vegetables. 3. Cook tofu and vegetables in a pan until hot. 4. Add soy sauce and serve with rice.',allergens:['Soy'],tags:['Vegetarian','Vegan'],nutrition:{caloriesKcal:420,proteinG:22,carbsG:58,fatG:11}},
 {title:'Sweet potato and black bean bowls',description:'Roasted sweet potato with black beans and yoghurt dressing.',category:'Dinner',minutes:40,servings:4,ingredients:[['Sweet potatoes','3'],['Black beans','1 can'],['Plain yoghurt','120 g'],['Lime','1'],['Lettuce','1 handful']],instructions:'1. Roast cubed sweet potato until tender. 2. Rinse and warm the beans. 3. Mix yoghurt with lime juice. 4. Serve with lettuce and dressing.',allergens:['Milk'],tags:['Vegetarian','Gluten-free'],nutrition:{caloriesKcal:410,proteinG:15,carbsG:69,fatG:8}},
 {title:'Blueberry breakfast porridge',description:'Warm oats topped with blueberries and seeds.',category:'Breakfast',minutes:10,servings:2,ingredients:[['Oats','100 g'],['Milk or plant drink','300 ml'],['Blueberries','100 g'],['Sunflower seeds','1 tbsp']],instructions:'1. Simmer oats with milk or plant drink. 2. Stir until creamy. 3. Top with washed blueberries and seeds.',allergens:['Oats'],tags:['Vegetarian'],nutrition:{caloriesKcal:300,proteinG:10,carbsG:48,fatG:8}},
 {title:'Vegetable quesadillas',description:'Crisp tortilla pockets filled with beans, vegetables and cheese.',category:'Lunch',minutes:20,servings:4,ingredients:[['Tortillas','4'],['Black beans','1 can'],['Grated cheese','100 g'],['Bell pepper','1'],['Sweetcorn','100 g']],instructions:'1. Rinse beans and chop pepper. 2. Fill tortillas with beans, vegetables and cheese. 3. Fold and warm in a pan until the filling is hot and the cheese melts.',allergens:['Wheat','Milk'],tags:['Vegetarian','Budget-friendly'],nutrition:{caloriesKcal:390,proteinG:17,carbsG:55,fatG:12}},
 {title:'Apple oat muffins',description:'Small oat muffins for a make-ahead snack.',category:'Snack',minutes:30,servings:8,ingredients:[['Oats','160 g'],['Apples','2'],['Eggs','2'],['Milk','120 ml'],['Baking powder','1 tsp'],['Cinnamon','1 tsp']],instructions:'1. Ask an adult to help preheat the oven. 2. Mix oats, grated apple, eggs, milk and baking powder. 3. Spoon into muffin cases. 4. Bake until set and cool before eating.',allergens:['Oats','Eggs','Milk'],tags:['Vegetarian','Make-ahead'],nutrition:{caloriesKcal:155,proteinG:6,carbsG:24,fatG:4}},
 {title:'Cucumber and hummus pita',description:'A quick no-cook lunch with vegetables and hummus.',category:'Lunch',minutes:10,servings:2,ingredients:[['Pita breads','2'],['Hummus','100 g'],['Cucumber','1/2'],['Carrot','1'],['Lettuce','1 handful']],instructions:'1. Wash the vegetables. 2. Slice cucumber and grate carrot. 3. Spread hummus inside the pita. 4. Fill with vegetables and serve.',allergens:['Wheat','Sesame'],tags:['Vegetarian','Vegan'],nutrition:{caloriesKcal:340,proteinG:11,carbsG:50,fatG:10}},
 {title:'Baked vegetable frittata',description:'Eggs baked with spinach, potato and tomato.',category:'Dinner',minutes:35,servings:4,ingredients:[['Eggs','6'],['Potatoes','250 g'],['Spinach','80 g'],['Tomatoes','2'],['Milk','50 ml']],instructions:'1. Cook potato pieces until tender. 2. Whisk eggs with milk. 3. Add vegetables to an oven-safe dish and pour over the egg mixture. 4. Bake until the centre is fully set.',allergens:['Eggs','Milk'],tags:['Vegetarian','Gluten-free'],nutrition:{caloriesKcal:280,proteinG:19,carbsG:22,fatG:13}}
];
const findSystemRecipe=db.prepare("SELECT id FROM recipes WHERE source='system' AND title=?");
const insertExtended=db.prepare(`INSERT INTO recipes(user_id,title,description,ingredients,instructions,servings,minutes,category,source,created_at,allergens_json,dietary_tags_json,nutrition_json,image_path) VALUES(NULL,?,?,?,?,?,?,?,'system',?,?,?,?,?)`);
for (const r of extendedSeeds) {
 if (!findSystemRecipe.get(r.title)) insertExtended.run(r.title,r.description,JSON.stringify(r.ingredients.map(([name,qty])=>({name,qty}))),r.instructions,r.servings,r.minutes,r.category,new Date().toISOString(),JSON.stringify(r.allergens),JSON.stringify(r.tags),JSON.stringify(r.nutrition),'');
}
// Food Plan 3.4: additive family-friendly starter recipes. Nutrition remains an estimate.
const v34Recipes = [
 {title:'Mild vegetable minestrone',description:'A tomato and bean soup with pasta and vegetables.',category:'Lunch',minutes:35,servings:4,ingredients:[['Small pasta','120 g'],['Cannellini beans','1 can'],['Carrots','2'],['Celery','2 sticks'],['Chopped tomatoes','1 can'],['Vegetable stock','800 ml']],instructions:'1. Wash and prepare the vegetables. 2. Simmer carrots and celery in the stock until soft. 3. Add tomatoes and rinsed beans. 4. Add pasta and cook until tender. 5. Check the soup is hot throughout before serving.',allergens:['Wheat'],tags:['Vegetarian','Budget-friendly'],nutrition:{caloriesKcal:350,proteinG:15,carbsG:61,fatG:5}},
 {title:'Lemon herb chicken tray',description:'Chicken with potatoes, carrots and a lemon-herb finish.',category:'Dinner',minutes:45,servings:4,ingredients:[['Chicken thighs','4'],['Potatoes','500 g'],['Carrots','3'],['Lemon','1'],['Olive oil','1 tbsp'],['Dried herbs','1 tsp']],instructions:'1. Ask an adult to handle the oven and raw chicken. 2. Arrange potatoes and carrots in a baking dish. 3. Add chicken, lemon and herbs. 4. Bake until the chicken is fully cooked and the vegetables are tender. 5. Keep raw-chicken utensils separate and wash hands.',allergens:[],tags:['Gluten-free'],nutrition:{caloriesKcal:470,proteinG:32,carbsG:42,fatG:17}},
 {title:'Creamy broccoli rice',description:'A simple rice bowl with broccoli and a mild cheese sauce.',category:'Dinner',minutes:25,servings:3,ingredients:[['Rice','220 g'],['Broccoli','250 g'],['Milk','180 ml'],['Cheddar','70 g'],['Plain flour','1 tbsp']],instructions:'1. Cook the rice according to its packet. 2. Steam broccoli until tender. 3. With adult help, warm milk and whisk in flour until smooth. 4. Stir in cheese until melted. 5. Serve the sauce with rice and broccoli.',allergens:['Milk','Wheat'],tags:['Vegetarian'],nutrition:{caloriesKcal:420,proteinG:16,carbsG:69,fatG:10}},
 {title:'Black bean taco bowls',description:'A colourful bowl with beans, rice, tomato and avocado.',category:'Dinner',minutes:25,servings:4,ingredients:[['Rice','250 g'],['Black beans','1 can'],['Tomatoes','2'],['Sweetcorn','120 g'],['Avocado','1'],['Lime','1']],instructions:'1. Cook the rice. 2. Rinse and warm the beans and sweetcorn. 3. Wash and chop the tomatoes. 4. Slice the avocado with adult supervision. 5. Build bowls and finish with lime.',allergens:[],tags:['Vegetarian','Vegan','Gluten-free','Budget-friendly'],nutrition:{caloriesKcal:440,proteinG:14,carbsG:76,fatG:10}},
 {title:'Spinach tomato couscous bowls',description:'Quick couscous with spinach, chickpeas and tomatoes.',category:'Lunch',minutes:18,servings:3,ingredients:[['Couscous','200 g'],['Chickpeas','1 can'],['Baby spinach','60 g'],['Cherry tomatoes','180 g'],['Lemon','1/2'],['Olive oil','1 tsp']],instructions:'1. Prepare couscous using the packet directions. 2. Rinse chickpeas. 3. Wash tomatoes and spinach. 4. Fold everything together with lemon and oil.',allergens:['Wheat'],tags:['Vegetarian','Vegan'],nutrition:{caloriesKcal:390,proteinG:14,carbsG:66,fatG:8}},
 {title:'Baked sweet potato boats',description:'Sweet potatoes filled with corn, beans and yoghurt.',category:'Lunch',minutes:40,servings:4,ingredients:[['Sweet potatoes','4 medium'],['Kidney beans','1 can'],['Sweetcorn','120 g'],['Plain yoghurt','120 g'],['Lime','1'],['Coriander','1 handful']],instructions:'1. Ask an adult to help bake the sweet potatoes until tender. 2. Rinse beans and warm them with corn. 3. Mix yoghurt with lime. 4. Open the potatoes and add the filling and dressing.',allergens:['Milk'],tags:['Vegetarian','Gluten-free'],nutrition:{caloriesKcal:380,proteinG:14,carbsG:71,fatG:5}},
 {title:'Apple and berry baked oats',description:'Soft baked oats with fruit for a make-ahead breakfast.',category:'Breakfast',minutes:30,servings:4,ingredients:[['Oats','180 g'],['Milk or oat drink','300 ml'],['Apple','1'],['Frozen berries','120 g'],['Egg','1'],['Cinnamon','1/2 tsp']],instructions:'1. Ask an adult to help preheat the oven. 2. Mix oats, milk, grated apple, berries, egg and cinnamon. 3. Transfer to a baking dish. 4. Bake until set and cool before serving.',allergens:['Oats','Milk','Eggs'],tags:['Vegetarian','Make-ahead'],nutrition:{caloriesKcal:285,proteinG:10,carbsG:45,fatG:7}},
 {title:'Carrot hummus snack plates',description:'A no-cook plate with hummus, carrot, cucumber and crackers.',category:'Snack',minutes:10,servings:2,ingredients:[['Hummus','100 g'],['Carrots','2'],['Cucumber','1/2'],['Wholegrain crackers','60 g'],['Cherry tomatoes','100 g']],instructions:'1. Wash the vegetables. 2. Cut vegetables with appropriate supervision. 3. Arrange with hummus and crackers. 4. Check the cracker and hummus allergen labels.',allergens:['Sesame','Wheat'],tags:['Vegetarian','Vegan'],nutrition:{caloriesKcal:260,proteinG:8,carbsG:35,fatG:10}},
 {title:'Pesto pea pasta',description:'A quick green pasta with peas and basil pesto.',category:'Dinner',minutes:20,servings:4,ingredients:[['Pasta','320 g'],['Frozen peas','150 g'],['Basil pesto','3 tbsp'],['Cherry tomatoes','150 g'],['Parmesan','25 g']],instructions:'1. Cook pasta according to its packet. 2. Add peas near the end of cooking. 3. Drain carefully with adult supervision. 4. Stir through pesto and washed tomatoes. 5. Finish with Parmesan.',allergens:['Wheat','Milk','Tree nuts'],tags:['Vegetarian'],nutrition:{caloriesKcal:445,proteinG:17,carbsG:67,fatG:12}},
 {title:'Mild coconut chickpea curry',description:'A gentle chickpea curry served with rice.',category:'Dinner',minutes:30,servings:4,ingredients:[['Chickpeas','2 cans'],['Coconut milk','1 can'],['Chopped tomatoes','1 can'],['Mild curry powder','1 tsp'],['Rice','250 g'],['Spinach','60 g']],instructions:'1. Cook rice. 2. Rinse chickpeas. 3. Simmer chickpeas, coconut milk, tomatoes and mild curry powder. 4. Stir in spinach until wilted. 5. Serve with rice.',allergens:[],tags:['Vegetarian','Vegan','Gluten-free'],nutrition:{caloriesKcal:490,proteinG:16,carbsG:78,fatG:13}},
 {title:'Pear and yoghurt breakfast bowl',description:'Yoghurt topped with pear, oats and seeds.',category:'Breakfast',minutes:5,servings:2,ingredients:[['Plain yoghurt','250 g'],['Pear','1'],['Oats','40 g'],['Pumpkin seeds','1 tbsp'],['Cinnamon','to taste']],instructions:'1. Wash and chop the pear. 2. Divide yoghurt between bowls. 3. Add oats, pear and seeds. 4. Finish with cinnamon.',allergens:['Milk','Oats'],tags:['Vegetarian'],nutrition:{caloriesKcal:230,proteinG:12,carbsG:31,fatG:7}},
 {title:'Roasted pepper tomato soup',description:'A smooth vegetable soup with bread on the side.',category:'Lunch',minutes:35,servings:4,ingredients:[['Red peppers','3'],['Chopped tomatoes','1 can'],['Onion','1'],['Vegetable stock','700 ml'],['Olive oil','1 tsp'],['Bread','4 slices']],instructions:'1. Ask an adult to help prepare and roast the peppers. 2. Soften onion in a pot. 3. Add tomatoes, peppers and stock. 4. Simmer until soft and blend carefully with adult supervision. 5. Serve with bread.',allergens:['Wheat'],tags:['Vegetarian','Vegan option'],nutrition:{caloriesKcal:300,proteinG:8,carbsG:49,fatG:7}}
];
const insertV34=db.prepare(`INSERT INTO recipes(user_id,title,description,ingredients,instructions,servings,minutes,category,source,created_at,allergens_json,dietary_tags_json,nutrition_json,image_path) VALUES(NULL,?,?,?,?,?,?,?,'system',?,?,?,?,?)`);
for (const r of v34Recipes) if (!findSystemRecipe.get(r.title)) insertV34.run(r.title,r.description,JSON.stringify(r.ingredients.map(([name,qty])=>({name,qty}))),r.instructions,r.servings,r.minutes,r.category,new Date().toISOString(),JSON.stringify(r.allergens),JSON.stringify(r.tags),JSON.stringify(r.nutrition),'');
const v35Recipes = [
 {title:'Chicken and rice burrito bowls',description:'Rice bowls with chicken, beans, corn and fresh vegetables.',category:'Dinner',minutes:35,servings:4,ingredients:[['Chicken breast','400 g'],['Rice','250 g'],['Black beans','1 can'],['Sweetcorn','120 g'],['Bell pepper','1'],['Avocado','1']],instructions:'1. Cook the rice according to the package. 2. Ask an adult to supervise cooking the chicken until it is fully cooked. 3. Warm the beans and corn. 4. Serve with sliced pepper and avocado.',allergens:[],tags:['Budget-friendly'],nutrition:{caloriesKcal:520,proteinG:34,carbsG:68,fatG:12},image:'/assets/recipes/seasonal/chicken-rice-bowl.webp'},
 {title:'Cheese and vegetable quesadillas',description:'Crisp tortilla wedges with cheese, peppers and tomato salsa.',category:'Lunch',minutes:18,servings:4,ingredients:[['Tortilla wraps','4'],['Cheddar','120 g'],['Bell pepper','1'],['Sweetcorn','80 g'],['Tomato salsa','100 g']],instructions:'1. Grate the cheese and chop the pepper. 2. Add filling to half of each wrap and fold. 3. Ask an adult to supervise warming the wraps in a pan until the filling is hot and the outside is golden. 4. Cut into wedges and serve with salsa.',allergens:['Wheat','Milk'],tags:['Vegetarian'],nutrition:{caloriesKcal:390,proteinG:17,carbsG:45,fatG:16},image:'/assets/recipes/seasonal/vegetable-quesadillas.webp'},
 {title:'Apple cinnamon oat muffins',description:'Soft muffins with apple, oats and cinnamon.',category:'Breakfast',minutes:30,servings:8,ingredients:[['Oats','120 g'],['Plain flour','120 g'],['Apple','1'],['Eggs','2'],['Milk','120 ml'],['Baking powder','2 tsp'],['Cinnamon','1 tsp']],instructions:'1. Ask an adult to preheat the oven to 180°C. 2. Mix the dry ingredients. 3. Stir in grated apple, eggs and milk. 4. Divide into muffin cases and bake until set; an adult should handle the hot tray.',allergens:['Wheat','Eggs','Milk','Oats'],tags:['Vegetarian'],nutrition:{caloriesKcal:180,proteinG:5,carbsG:29,fatG:5},image:'/assets/recipes/seasonal/apple-oat-muffins.webp'},
 {title:'Broccoli and cheddar soup',description:'A smooth, comforting soup with broccoli and potato.',category:'Lunch',minutes:30,servings:4,ingredients:[['Broccoli','1 head'],['Potatoes','2'],['Onion','1'],['Vegetable stock','750 ml'],['Milk','150 ml'],['Cheddar','80 g']],instructions:'1. Chop the vegetables with adult supervision. 2. Simmer broccoli, potatoes, onion and stock until tender. 3. Blend carefully away from the heat with adult help. 4. Stir in milk and cheese until melted.',allergens:['Milk','Celery'],tags:['Vegetarian'],nutrition:{caloriesKcal:260,proteinG:12,carbsG:32,fatG:9},image:'/assets/recipes/seasonal/broccoli-cheddar-soup.webp'},
 {title:'Lemon chickpea couscous bowls',description:'Couscous, chickpeas, tomatoes, cucumber and lemon dressing.',category:'Lunch',minutes:20,servings:4,ingredients:[['Couscous','250 g'],['Chickpeas','1 can'],['Cucumber','1/2'],['Cherry tomatoes','200 g'],['Lemon','1'],['Olive oil','1 tbsp']],instructions:'1. Prepare couscous following the packet directions. 2. Rinse chickpeas and wash vegetables. 3. Mix lemon juice with olive oil. 4. Combine everything and serve.',allergens:['Wheat'],tags:['Vegetarian','Vegan','Dairy-free'],nutrition:{caloriesKcal:390,proteinG:14,carbsG:65,fatG:8},image:'/assets/recipes/seasonal/chickpea-couscous.webp'},
 {title:'Tofu and vegetable noodles',description:'Noodles tossed with tofu, broccoli and carrots.',category:'Dinner',minutes:25,servings:4,ingredients:[['Noodles','250 g'],['Firm tofu','300 g'],['Broccoli','1 small head'],['Carrots','2'],['Soy sauce','2 tbsp'],['Sesame oil','1 tsp']],instructions:'1. Prepare noodles according to the packet. 2. Wash and chop the vegetables. 3. Ask an adult to supervise cooking tofu and vegetables until hot. 4. Add noodles and sauce and toss together.',allergens:['Soy','Wheat','Sesame'],tags:['Vegetarian','Vegan'],nutrition:{caloriesKcal:430,proteinG:21,carbsG:58,fatG:12},image:'/assets/recipes/seasonal/tofu-vegetable-noodles.webp'},
 {title:'Spinach and potato frittata',description:'An oven-finished egg dish with potatoes and spinach.',category:'Dinner',minutes:35,servings:4,ingredients:[['Eggs','6'],['Potatoes','300 g'],['Spinach','80 g'],['Onion','1/2'],['Cheddar','50 g']],instructions:'1. Ask an adult to supervise cooking the potatoes until tender. 2. Whisk the eggs. 3. Add spinach, onion and potatoes to an oven-safe dish, pour over eggs and add cheese. 4. An adult should bake until the centre is fully set and handle the hot dish.',allergens:['Eggs','Milk'],tags:['Vegetarian','Gluten-free'],nutrition:{caloriesKcal:310,proteinG:20,carbsG:24,fatG:14},image:'/assets/recipes/seasonal/spinach-potato-frittata.webp'},
 {title:'Berry and banana overnight oats',description:'A make-ahead breakfast with oats, yoghurt, banana and berries.',category:'Breakfast',minutes:10,servings:2,ingredients:[['Oats','100 g'],['Milk','180 ml'],['Plain yoghurt','100 g'],['Banana','1'],['Mixed berries','100 g']],instructions:'1. Mix oats, milk and yoghurt in a covered container. 2. Refrigerate overnight. 3. Add sliced banana and washed berries before serving. 4. Keep refrigerated until ready to eat.',allergens:['Oats','Milk'],tags:['Vegetarian','Make-ahead'],nutrition:{caloriesKcal:320,proteinG:12,carbsG:53,fatG:7},image:'/assets/recipes/seasonal/berry-banana-oats.webp'},
 {title:'Sweetcorn fritters with herbed dip',description:'Golden corn fritters served with a simple yoghurt and herb dip.',category:'Lunch',minutes:25,servings:4,ingredients:[['Sweetcorn','250 g'],['Egg','1'],['Plain flour','80 g'],['Milk','80 ml'],['Baking powder','1 tsp'],['Plain yoghurt','120 g'],['Chives','1 tbsp']],instructions:'1. Mix sweetcorn, egg, flour, milk and baking powder. 2. Stir yoghurt and chopped chives together. 3. Ask an adult to supervise cooking small spoonfuls of batter in a pan until thoroughly cooked on both sides. 4. Serve with the dip.',allergens:['Eggs','Wheat','Milk'],tags:['Vegetarian'],nutrition:{caloriesKcal:280,proteinG:10,carbsG:38,fatG:9},image:'/assets/recipes/seasonal/sweetcorn-fritters.webp'}
];
const insertV35=db.prepare(`INSERT INTO recipes(user_id,title,description,ingredients,instructions,servings,minutes,category,source,created_at,allergens_json,dietary_tags_json,nutrition_json,image_path) VALUES(NULL,?,?,?,?,?,?,?,'system',?,?,?,?,?)`);
for(const r of v35Recipes)if(!findSystemRecipe.get(r.title))insertV35.run(r.title,r.description,JSON.stringify(r.ingredients.map(([name,qty])=>({name,qty}))),r.instructions,r.servings,r.minutes,r.category,new Date().toISOString(),JSON.stringify(r.allergens),JSON.stringify(r.tags),JSON.stringify(r.nutrition),r.image);

const defaultRecipeMeta = [
 ['Creamy tomato pasta',['Milk','Wheat'],['Vegetarian'],{caloriesKcal:520,proteinG:18,carbsG:76,fatG:16}],
 ['Oatmeal with apple',['Oats','Milk'],['Vegetarian'],{caloriesKcal:280,proteinG:10,carbsG:49,fatG:6}],
 ['Chickpea wraps',['Wheat','Milk'],['Vegetarian'],{caloriesKcal:410,proteinG:15,carbsG:58,fatG:12}],
 ['Oven salmon and potatoes',['Fish'],['Gluten-free'],{caloriesKcal:490,proteinG:34,carbsG:45,fatG:18}],
 ['Banana pancakes',['Eggs','Oats'],['Vegetarian'],{caloriesKcal:300,proteinG:12,carbsG:44,fatG:9}]
];
const updateMeta=db.prepare("UPDATE recipes SET allergens_json=?,dietary_tags_json=?,nutrition_json=? WHERE source='system' AND title=? AND nutrition_json='{}'");
for(const [title,allergens,tags,nutrition] of defaultRecipeMeta) updateMeta.run(JSON.stringify(allergens),JSON.stringify(tags),JSON.stringify(nutrition),title);
db.prepare("UPDATE recipes SET image_path='/assets/recipes/creamy-tomato-pasta.webp' WHERE source='system' AND title='Creamy tomato pasta' AND image_path=''").run();
const recipeImages = [
 ['Oven salmon and potatoes','/assets/recipes/herb-salmon-potatoes.webp'],
 ['Chickpea wraps','/assets/recipes/chickpea-wraps.webp'],
 ['Banana pancakes','/assets/recipes/berry-pancakes.webp'],
 ['Tomato basil penne','/assets/recipes/tomato-penne.webp']
];
for(const [title,imagePath] of recipeImages) db.prepare("UPDATE recipes SET image_path=? WHERE source='system' AND title=? AND image_path=''").run(imagePath,title);
db.prepare("UPDATE recipes SET difficulty=CASE WHEN minutes<=20 THEN 'Easy' WHEN minutes<=40 THEN 'Medium' ELSE 'Advanced' END WHERE source='system' AND difficulty='Medium'").run();
app.use(express.json({limit:'5mb'}));
app.use(express.urlencoded({extended:false}));
app.use((req,res,next)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('Permissions-Policy','camera=(), microphone=(self), geolocation=(self)');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob:; connect-src 'self'; font-src 'self' data: https://fonts.gstatic.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
 if (['POST','PUT','PATCH','DELETE'].includes(req.method) && req.path.startsWith('/api/') && req.headers.origin) {
  try { const originHost = new URL(req.headers.origin).host; if (originHost !== req.get('host')) return res.status(403).json({error:'Cross-origin request rejected.'}); }
  catch { return res.status(403).json({error:'Invalid request origin.'}); }
 }
 next();
});
function appendSetCookie(res,value){const current=res.getHeader('Set-Cookie');res.setHeader('Set-Cookie',current?(Array.isArray(current)?[...current,value]:[current,value]):value)}
function cookieValue(req,name){const prefix=name+'=';const raw=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(prefix));return raw?decodeURIComponent(raw.slice(prefix.length)):''}
app.use((req,res,next)=>{
 res.setHeader('Cache-Control',req.path.startsWith('/api/')?'no-store':'public, max-age=0, must-revalidate');
 let token=cookieValue(req,'fp_csrf');
 if(!/^[a-f0-9]{64}$/.test(token)){token=crypto.randomBytes(32).toString('hex');appendSetCookie(res,`fp_csrf=${token}; SameSite=Strict; Path=/; Max-Age=2592000${process.env.NODE_ENV==='production'?'; Secure':''}`)}
 req.csrfCookie=token;next();
});
app.get('/api/health',(req,res)=>res.json({ok:true,version:'3.7.0',database:'sqlite',storage:process.env.RAILWAY_VOLUME_MOUNT_PATH?'railway-volume':(process.env.FOOD_PLAN_DATA_DIR?'configured-directory':'local-data-directory'),aiConfigured:!!(process.env.GEMINI_API_KEY||process.env.OPENAI_API_KEY),features:['csrf-protection','guided-cooking','nutrition','allergens','ai-recipe','ai-history','ai-meal-plan','shopping-sync','family-meals','family-shopping','family-notifications','daily-missions','account-recovery','price-import','backup-restore','automated-backup','retailer-feed-sync','price-history','oauth-pkce','family-rewards','nearby-store-search','push-notifications','gusio-refresh','ai-approved-actions','unit-price-comparison','expanded-recipe-library','academy-quizzes','recipe-substitutions','recipe-offer-matching','railway-volume-storage','receipt-capture','receipt-attachments','shopping-basket-estimator','admin-overview','gusio-configuration-diagnostics','25-demo-receipts']}));
app.get('/api/ready',(req,res)=>{try{db.prepare('SELECT 1 AS ready').get();res.status(200).json({ready:true,version:'3.7.0'})}catch(error){res.status(503).json({ready:false,error:'Database is not ready.'})}});
app.use(express.static(path.join(__dirname,'public')));
const sessions = db.prepare('SELECT * FROM sessions WHERE token_hash=?');
function hash(v){return crypto.createHash('sha256').update(v).digest('hex')}
function auth(req,res,next){
 const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('fp_session='))?.slice(11);
 if(!token){req.user=null;return next()}
 const row=sessions.get(hash(token));
 if(!row || row.expires_at<Date.now()){req.user=null;return next()}
 req.user=db.prepare('SELECT id,email,name,email_verified FROM users WHERE id=?').get(row.user_id)||null;
 req.sessionToken=token; next();
}
app.use(auth);
app.use((req,res,next)=>{
 if(!['POST','PUT','PATCH','DELETE'].includes(req.method)||!req.path.startsWith('/api/'))return next();
 const header=String(req.headers['x-csrf-token']||''),cookie=String(req.csrfCookie||'');
 const safeEqual=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y)};
 if(!/^[a-f0-9]{64}$/.test(header)||!safeEqual(header,cookie))return res.status(403).json({error:'Security token missing or invalid. Reload the page and try again.'});
 if(req.user){
  const row=sessions.get(hash(req.sessionToken));
  if(row&&!row.csrf_hash){db.prepare('UPDATE sessions SET csrf_hash=? WHERE token_hash=?').run(hash(header),hash(req.sessionToken));}
  else if(row&&row.csrf_hash&&!safeEqual(row.csrf_hash,hash(header)))return res.status(403).json({error:'Your security token has expired. Reload the page and try again.'});
 }
 next();
});
function requireAuth(req,res,next){if(!req.user)return res.status(401).json({error:'Please sign in first.'});next()}
const familyEventClients = new Set();
function broadcastFamily(groupId, type='family-updated', excludeUserId=null){
 for(const client of familyEventClients){
  if(client.groupId!==Number(groupId)||client.userId===Number(excludeUserId)||client.res.writableEnded)continue;
  try{client.res.write(`event: ${type}\ndata: ${JSON.stringify({at:Date.now()})}\n\n`)}catch{}
 }
}
function sendWebPush(userId,payload){
 if(!process.env.VAPID_PUBLIC_KEY||!process.env.VAPID_PRIVATE_KEY||!process.env.VAPID_SUBJECT)return;
 try{const webpush=require('web-push');webpush.setVapidDetails(process.env.VAPID_SUBJECT,process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);const subscriptions=db.prepare('SELECT id,endpoint,subscription_json FROM push_subscriptions WHERE user_id=?').all(userId);for(const row of subscriptions){let subscription;try{subscription=JSON.parse(row.subscription_json)}catch{db.prepare('DELETE FROM push_subscriptions WHERE id=?').run(row.id);continue;}webpush.sendNotification(subscription,JSON.stringify(payload),{TTL:60*60}).catch(error=>{if([404,410].includes(error.statusCode))db.prepare('DELETE FROM push_subscriptions WHERE id=?').run(row.id);else console.warn('Food Plan push delivery failed:',error.message)});}}catch(error){console.warn('Food Plan Web Push is configured but the web-push package/key setup is unavailable:',error.message)}
}
function addNotification(userId,title,body,kind='info'){
 db.prepare('INSERT INTO user_notifications(user_id,title,body,kind,created_at) VALUES(?,?,?,?,?)').run(userId,String(title).slice(0,120),String(body).slice(0,500),String(kind).slice(0,30),new Date().toISOString());
 sendWebPush(userId,{title:String(title).slice(0,120),body:String(body).slice(0,180),url:'/',tag:`food-plan-${kind}`});
}
function notifyFamilyMembers(groupId,excludeUserId,title,body,kind='family'){
 const members=db.prepare('SELECT user_id FROM family_group_members WHERE group_id=? AND user_id<>?').all(groupId,excludeUserId);
 for(const member of members){addNotification(member.user_id,title,body,kind);}
}
async function sendAppEmail(to,subject,html){
 const key=process.env.RESEND_API_KEY,from=process.env.MAIL_FROM;
 if(!key||!from)return {sent:false,reason:'Email delivery is not configured. Set RESEND_API_KEY and MAIL_FROM on the server.'};
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({from,to:[to],subject,html})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.message||`Email provider returned HTTP ${response.status}`);
 return {sent:true,id:result.id||null};
}
function createAuthToken(userId,purpose,minutes=30){
 const token=crypto.randomBytes(32).toString('hex'),tokenHash=hash(token),now=new Date().toISOString();
 db.prepare('INSERT INTO auth_tokens(user_id,token_hash,purpose,expires_at,created_at) VALUES(?,?,?,?,?)').run(userId,tokenHash,purpose,Date.now()+minutes*60000,now);
 return token;
}
function tokenBaseUrl(req){return String(process.env.BASE_URL||`${req.protocol}://${req.get('host')}`).replace(/\/$/,'')}

function isAdminEmail(email){
 const allowed=String(process.env.FOOD_PLAN_ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 return allowed.includes(String(email||'').trim().toLowerCase());
}
function safeUser(u){return {id:u.id,email:u.email,name:u.name,isAdmin:isAdminEmail(u.email),emailVerified:!!u.email_verified}}
function encryptGusioToken(token){
 const secret=process.env.GUSIO_TOKEN_ENCRYPTION_KEY||process.env.GUSIO_CLIENT_SECRET;if(!secret)throw new Error('A Gusio token encryption key is required.');
 const key=crypto.scryptSync(secret,'food-plan-gusio-token',32),iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv),encrypted=Buffer.concat([cipher.update(String(token),'utf8'),cipher.final()]);
 return `enc:v1:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted.toString('hex')}`;
}
function decryptGusioToken(value){
 const parts=String(value||'').split(':');if(parts.length!==5||parts[0]!=='enc'||parts[1]!=='v1')throw new Error('Stored Gusio token cannot be decrypted.');
 const secret=process.env.GUSIO_TOKEN_ENCRYPTION_KEY||process.env.GUSIO_CLIENT_SECRET;if(!secret)throw new Error('A Gusio token encryption key is required.');
 const key=crypto.scryptSync(secret,'food-plan-gusio-token',32),decipher=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(parts[2],'hex'));decipher.setAuthTag(Buffer.from(parts[3],'hex'));return Buffer.concat([decipher.update(Buffer.from(parts[4],'hex')),decipher.final()]).toString('utf8');
}
async function refreshGusioConnection(userId){
 const row=db.prepare('SELECT * FROM gusio_connections WHERE user_id=?').get(userId);if(!row)return null;
 if(!row.token_expires_at||row.token_expires_at>Date.now()+60000)return row;
 if(!row.refresh_token)throw new Error('Gusio access token expired and no refresh token was issued. Reconnect Gusio.');
 const base=process.env.GUSIO_BASE_URL,refreshToken=decryptGusioToken(row.refresh_token),response=await fetch(new URL('/oauth/token',base),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grant_type:'refresh_token',refresh_token:refreshToken,client_id:process.env.GUSIO_CLIENT_ID,client_secret:process.env.GUSIO_CLIENT_SECRET})});
 if(!response.ok)throw new Error('Gusio token refresh was rejected. Reconnect Gusio.');const data=await response.json();if(!data.access_token)throw new Error('Gusio refresh response did not contain an access token.');
 db.prepare('UPDATE gusio_connections SET access_token=?,refresh_token=?,token_expires_at=?,token_scope=? WHERE user_id=?').run(encryptGusioToken(data.access_token),data.refresh_token?encryptGusioToken(data.refresh_token):row.refresh_token,Date.now()+Math.max(0,Number(data.expires_in)||0)*1000,String(data.scope||row.token_scope||'').slice(0,500),userId);
 return db.prepare('SELECT * FROM gusio_connections WHERE user_id=?').get(userId);
}
function familyCode(){return crypto.randomBytes(5).toString('hex').toUpperCase()}
function familyMembership(userId){
 return db.prepare(`SELECT g.*,m.role AS my_role FROM family_group_members m JOIN family_groups g ON g.id=m.group_id WHERE m.user_id=?`).get(userId);
}
function ensureFamily(user){
 let group=familyMembership(user.id);
 if(group)return group;
 const code=familyCode(), now=new Date().toISOString();
 const r=db.prepare('INSERT INTO family_groups(name,owner_user_id,invite_code,created_at) VALUES(?,?,?,?)').run(`${user.name}'s family`,user.id,code,now);
 const id=Number(r.lastInsertRowid);
 db.prepare('INSERT INTO family_group_members(group_id,user_id,role,joined_at) VALUES(?,?,?,?)').run(id,user.id,'Owner',now);
 db.prepare('INSERT INTO family_group_state(group_id,data_json,updated_at) VALUES(?,?,?)').run(id,JSON.stringify({tasks:[],completedLessons:[],goals:[],rewards:[],rewardClaims:[],activeLesson:'prep',lessonProgress:{}}),now);
 return familyMembership(user.id);
}
function familyResponse(group,currentUserId){
 const members=db.prepare(`SELECT u.id,u.name,m.role,m.joined_at FROM family_group_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=? ORDER BY CASE WHEN u.id=? THEN 0 ELSE 1 END,u.name`).all(group.id,currentUserId);
 const state=db.prepare('SELECT data_json FROM family_group_state WHERE group_id=?').get(group.id);
 let data={tasks:[],completedLessons:[],goals:[],rewards:[],rewardClaims:[],activeLesson:'prep',lessonProgress:{}};try{if(state)data=JSON.parse(state.data_json)}catch{}
 return {group:{id:group.id,name:group.name,ownerUserId:group.owner_user_id,inviteCode:group.owner_user_id===currentUserId?group.invite_code:null,myRole:group.my_role},members,state:data};
}
function cleanFamilyState(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const text=(v,max=160)=>String(v??'').trim().slice(0,max);
 const tasks=Array.isArray(input.tasks)?input.tasks.slice(0,200).map(raw=>{const t=raw&&typeof raw==='object'?raw:{};return {id:text(t.id,60)||crypto.randomUUID(),task:text(t.task,160),assigneeId:t.assigneeId!==null&&t.assigneeId!==''&&Number.isInteger(Number(t.assigneeId))?Number(t.assigneeId):null,assigneeName:text(t.assigneeName,60)||'Everyone',category:text(t.category,40)||'Cooking',dueDate:/^\d{4}-\d{2}-\d{2}$/.test(String(t.dueDate||''))?String(t.dueDate):'',done:!!t.done,points:clampFamilyPoints(t.points),createdAt:text(t.createdAt,40)||new Date().toISOString()};}).filter(t=>t.task):[];
 const completedLessons=Array.isArray(input.completedLessons)?[...new Set(input.completedLessons.map(x=>text(x,30)).filter(x=>['wash','prep','stove','oven','fridge','cupboard','plate'].includes(x)))].slice(0,7):[];
 const goals=Array.isArray(input.goals)?input.goals.slice(0,30).map(raw=>{const g=raw&&typeof raw==='object'?raw:{};return {id:text(g.id,60)||crypto.randomUUID(),title:text(g.title,120),target:Math.max(1,Math.min(1000,Number(g.target)||1)),progress:Math.max(0,Math.min(1000,Number(g.progress)||0))};}).filter(g=>g.title):[];
 const rewards=Array.isArray(input.rewards)?input.rewards.slice(0,30).map(raw=>{const r=raw&&typeof raw==='object'?raw:{};return {id:text(r.id,60)||crypto.randomUUID(),title:text(r.title,100),cost:Math.max(1,Math.min(1000,Number(r.cost)||1)),createdAt:text(r.createdAt,40)};}).filter(r=>r.title):[];
 const rewardClaims=Array.isArray(input.rewardClaims)?input.rewardClaims.slice(0,500).map(raw=>{const c=raw&&typeof raw==='object'?raw:{};return {id:text(c.id,60)||crypto.randomUUID(),rewardId:text(c.rewardId,60),title:text(c.title,100),cost:Math.max(1,Math.min(1000,Number(c.cost)||1)),userId:Number.isInteger(Number(c.userId))?Number(c.userId):0,userName:text(c.userName,60),status:['pending','approved','rejected','fulfilled'].includes(c.status)?c.status:'pending',createdAt:text(c.createdAt,40),updatedAt:text(c.updatedAt,40),approvedBy:Number.isInteger(Number(c.approvedBy))?Number(c.approvedBy):null};}).filter(c=>c.rewardId&&c.userId):[];
 const validLessons=['wash','prep','stove','oven','fridge','cupboard','plate'];
 const activeLesson=validLessons.includes(input.activeLesson)?input.activeLesson:'prep';
 const lessonProgress={}; if(input.lessonProgress&&typeof input.lessonProgress==='object'&&!Array.isArray(input.lessonProgress)){for(const key of validLessons){const steps=input.lessonProgress[key];if(Array.isArray(steps))lessonProgress[key]=steps.slice(0,12).map(Boolean);}}
 return {tasks,completedLessons,goals,rewards,rewardClaims,activeLesson,lessonProgress};
}
function clampFamilyPoints(value){return Math.max(0,Math.min(100,Math.floor(Number(value)||0)))}
function awardPoints(userId, amount, reason){
 if(!Number.isInteger(amount)||amount<=0)return;
 db.prepare('INSERT OR IGNORE INTO points_wallets(user_id,points) VALUES(?,0)').run(userId);
 db.prepare('UPDATE points_wallets SET points=points+? WHERE user_id=?').run(amount,userId);
 db.prepare('INSERT INTO points_events(user_id,amount,reason,created_at) VALUES(?,?,?,?)').run(userId,amount,reason,new Date().toISOString());
}

function issueSession(userId,res){
 const token=crypto.randomBytes(32).toString('hex'),csrf=crypto.randomBytes(32).toString('hex');
 db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,csrf_hash) VALUES(?,?,?,?)').run(hash(token),userId,Date.now()+30*86400000,hash(csrf));
 appendSetCookie(res,`fp_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.NODE_ENV==='production'?'; Secure':''}`);
 appendSetCookie(res,`fp_csrf=${csrf}; SameSite=Strict; Path=/; Max-Age=2592000${process.env.NODE_ENV==='production'?'; Secure':''}`);
}
const authAttemptBuckets=new Map();
function authAttemptLimit(req,res,next){
 const key=`${req.ip||req.socket.remoteAddress||'unknown'}:${req.path}`,now=Date.now();
 const attempts=(authAttemptBuckets.get(key)||[]).filter(t=>now-t<15*60*1000);
 if(attempts.length>=20)return res.status(429).json({error:'Too many sign-in attempts. Please wait 15 minutes.'});
 attempts.push(now);authAttemptBuckets.set(key,attempts);next();
}
app.get('/api/preferences',requireAuth,(req,res)=>{
 const pref=db.prepare('SELECT theme,language,allergen_exclusions_json,auto_speak_ai FROM user_preferences WHERE user_id=?').get(req.user.id)||{theme:'light',language:'en',allergen_exclusions_json:'[]',auto_speak_ai:0};let allergenExclusions=[];try{allergenExclusions=JSON.parse(pref.allergen_exclusions_json||'[]')}catch{};res.json({theme:pref.theme,language:pref.language,allergenExclusions,autoSpeakAI:!!pref.auto_speak_ai});
});
app.put('/api/preferences',requireAuth,(req,res)=>{
 const theme=['light','dark','system'].includes(req.body?.theme)?req.body.theme:'light',language=['en','ru','uk','da'].includes(req.body?.language)?req.body.language:'en';
 const allergenExclusions=Array.isArray(req.body?.allergenExclusions)?[...new Set(req.body.allergenExclusions.map(x=>String(x).trim().slice(0,40)).filter(Boolean))].slice(0,30):[];
 const autoSpeakAI=!!req.body?.autoSpeakAI;
 db.prepare(`INSERT INTO user_preferences(user_id,theme,language,allergen_exclusions_json,auto_speak_ai,updated_at) VALUES(?,?,?,?,?,?)
 ON CONFLICT(user_id) DO UPDATE SET theme=excluded.theme,language=excluded.language,allergen_exclusions_json=excluded.allergen_exclusions_json,auto_speak_ai=excluded.auto_speak_ai,updated_at=excluded.updated_at`).run(req.user.id,theme,language,JSON.stringify(allergenExclusions),autoSpeakAI?1:0,new Date().toISOString());res.json({ok:true,theme,language,allergenExclusions,autoSpeakAI});
});
app.get('/api/me',(req,res)=>res.json({user:req.user?safeUser(req.user):null}));
app.post('/api/register',authAttemptLimit,async(req,res)=>{
 const {email,name,password}=req.body||{};
 if(!email||!name||!password||String(password).length<8)return res.status(400).json({error:'Enter your name, email and a password with at least 8 characters.'});
 const normalized=String(email).trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))return res.status(400).json({error:'Enter a valid email address.'});
 const salt=crypto.randomBytes(16).toString('hex');
 const pwd=crypto.scryptSync(String(password),salt,64).toString('hex');
 try{
  const requireVerification=!!(process.env.RESEND_API_KEY&&process.env.MAIL_FROM);
  const result=db.prepare('INSERT INTO users(email,name,password_hash,password_salt,email_verified,created_at) VALUES(?,?,?,?,?,?)').run(normalized,String(name).trim().slice(0,60),pwd,salt,requireVerification?0:1,new Date().toISOString());
  const user=db.prepare('SELECT id,email,name,email_verified FROM users WHERE id=?').get(Number(result.lastInsertRowid));
  issueSession(user.id,res);db.prepare('INSERT OR IGNORE INTO points_wallets(user_id,points) VALUES(?,0)').run(user.id);
  let verification={sent:false};if(requireVerification){try{const token=createAuthToken(user.id,'verify_email',60*24);verification=await sendAppEmail(normalized,'Verify your Food Plan email',`<p>Hello ${String(name).replace(/[<>]/g,'')},</p><p>Verify your email for Food Plan:</p><p><a href="${tokenBaseUrl(req)}/api/auth/verify?token=${token}">Verify email address</a></p><p>This link expires in 24 hours.</p>`)}catch(error){console.warn('Food Plan verification email failed:',error.message)}}
  res.json({user:safeUser(user),verification,verificationRequired:requireVerification});
 }catch(e){res.status(409).json({error:'An account with this email may already exist.'})}
});
app.post('/api/login',authAttemptLimit,(req,res)=>{
 const email=String(req.body?.email||'').trim().toLowerCase(), password=String(req.body?.password||'');
 const u=db.prepare('SELECT * FROM users WHERE email=?').get(email);
 if(!u)return res.status(401).json({error:'Email or password is incorrect.'});
 const actual=crypto.scryptSync(password,u.password_salt,64);
 const expected=Buffer.from(u.password_hash,'hex');
 if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return res.status(401).json({error:'Email or password is incorrect.'});
 issueSession(u.id,res);db.prepare('INSERT OR IGNORE INTO points_wallets(user_id,points) VALUES(?,0)').run(u.id);res.json({user:safeUser(u)});
});
app.post('/api/logout',(req,res)=>{
 if(req.sessionToken)db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(req.sessionToken));
 appendSetCookie(res,'fp_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');appendSetCookie(res,'fp_csrf=; SameSite=Strict; Path=/; Max-Age=0');res.json({ok:true});
});
app.post('/api/account/password',requireAuth,(req,res)=>{
 const current=String(req.body?.currentPassword||''),next=String(req.body?.newPassword||'');
 if(next.length<10||next.length>200)return res.status(400).json({error:'New password must contain 10–200 characters.'});
 const user=db.prepare('SELECT password_hash,password_salt FROM users WHERE id=?').get(req.user.id),actual=crypto.scryptSync(current,user.password_salt,64),expected=Buffer.from(user.password_hash,'hex');
 if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return res.status(401).json({error:'Current password is incorrect.'});
 const salt=crypto.randomBytes(16).toString('hex'),pwd=crypto.scryptSync(next,salt,64).toString('hex');
 db.prepare('UPDATE users SET password_hash=?,password_salt=? WHERE id=?').run(pwd,salt,req.user.id);
 db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').run(req.user.id,hash(req.sessionToken||''));
 res.json({ok:true});
});
app.delete('/api/account',requireAuth,(req,res)=>{
 const password=String(req.body?.password||''),u=db.prepare('SELECT password_hash,password_salt FROM users WHERE id=?').get(req.user.id);
 const actual=crypto.scryptSync(password,u.password_salt,64),expected=Buffer.from(u.password_hash,'hex');
 if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return res.status(401).json({error:'Password confirmation failed.'});
 const id=req.user.id;const ownedReceiptFiles=db.prepare('SELECT file_path FROM receipts WHERE user_id=? AND file_path<>\'\'').all(id);db.exec('BEGIN');try{
  const membership=db.prepare('SELECT group_id,role FROM family_group_members WHERE user_id=?').get(id);
  let familySuccessor=null;
  if(membership?.role==='Owner'){
   familySuccessor=db.prepare('SELECT user_id FROM family_group_members WHERE group_id=? AND user_id<>? ORDER BY joined_at LIMIT 1').get(membership.group_id,id);
   if(familySuccessor){db.prepare('UPDATE family_groups SET owner_user_id=? WHERE id=?').run(familySuccessor.user_id,membership.group_id);db.prepare("UPDATE family_group_members SET role=CASE WHEN user_id=? THEN 'Owner' ELSE role END WHERE group_id=?").run(familySuccessor.user_id,membership.group_id);}
   else {db.prepare('DELETE FROM family_meals WHERE group_id=?').run(membership.group_id);db.prepare('DELETE FROM family_shopping_items WHERE group_id=?').run(membership.group_id);db.prepare('DELETE FROM family_group_state WHERE group_id=?').run(membership.group_id);db.prepare('DELETE FROM family_group_members WHERE group_id=?').run(membership.group_id);db.prepare('DELETE FROM family_groups WHERE id=?').run(membership.group_id);}
  } else if(membership?.group_id){familySuccessor=db.prepare('SELECT owner_user_id AS user_id FROM family_groups WHERE id=?').get(membership.group_id);}
  if(membership?.group_id && familySuccessor){db.prepare('UPDATE family_meals SET user_id=? WHERE group_id=? AND user_id=?').run(familySuccessor.user_id,membership.group_id,id);db.prepare('UPDATE family_shopping_items SET added_by=? WHERE group_id=? AND added_by=?').run(familySuccessor.user_id,membership.group_id,id);db.prepare('UPDATE family_shopping_items SET checked_by=NULL WHERE group_id=? AND checked_by=?').run(membership.group_id,id);db.prepare('DELETE FROM family_group_members WHERE group_id=? AND user_id=?').run(membership.group_id,id);}
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);db.prepare('DELETE FROM auth_tokens WHERE user_id=?').run(id);db.prepare('DELETE FROM user_notifications WHERE user_id=?').run(id);db.prepare('DELETE FROM push_subscriptions WHERE user_id=?').run(id);db.prepare('DELETE FROM academy_quiz_progress WHERE user_id=?').run(id);db.prepare('DELETE FROM ai_messages WHERE user_id=?').run(id);db.prepare('DELETE FROM gusio_connections WHERE user_id=?').run(id);db.prepare('DELETE FROM recipe_favorites WHERE user_id=?').run(id);db.prepare('DELETE FROM points_events WHERE user_id=?').run(id);db.prepare('DELETE FROM points_wallets WHERE user_id=?').run(id);db.prepare('DELETE FROM daily_mission_claims WHERE user_id=?').run(id);db.prepare('DELETE FROM shopping_checks WHERE user_id=?').run(id);db.prepare('DELETE FROM budgets WHERE user_id=?').run(id);db.prepare('DELETE FROM pantry_items WHERE user_id=?').run(id);db.prepare('DELETE FROM receipts WHERE user_id=?').run(id);db.prepare('DELETE FROM expenses WHERE user_id=?').run(id);db.prepare('DELETE FROM plans WHERE user_id=?').run(id);db.prepare('DELETE FROM shopping_items WHERE user_id=?').run(id);db.prepare('DELETE FROM user_preferences WHERE user_id=?').run(id);db.prepare('DELETE FROM price_imports WHERE imported_by=?').run(id);db.prepare('DELETE FROM recipes WHERE user_id=?').run(id);db.prepare('DELETE FROM users WHERE id=?').run(id);db.exec('COMMIT');
 }catch(error){try{db.exec('ROLLBACK')}catch{};throw error}
 for(const item of ownedReceiptFiles){try{fs.unlinkSync(item.file_path)}catch{}}
 appendSetCookie(res,'fp_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');appendSetCookie(res,'fp_csrf=; SameSite=Strict; Path=/; Max-Age=0');res.json({ok:true});
});
app.post('/api/auth/forgot-password',authAttemptLimit,async(req,res)=>{
 const email=String(req.body?.email||'').trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'Enter a valid email address.'});
 const user=db.prepare('SELECT id,email FROM users WHERE email=?').get(email);
 if(user&&process.env.RESEND_API_KEY&&process.env.MAIL_FROM){try{const token=createAuthToken(user.id,'reset_password',30);await sendAppEmail(email,'Reset your Food Plan password',`<p>Someone requested a password reset for your Food Plan account.</p><p><a href="${tokenBaseUrl(req)}/?reset=${token}">Reset password</a></p><p>This link expires in 30 minutes. Ignore this email if you did not request it.</p>`)}catch(error){console.error('Password reset email failed:',error.message)}}
 res.json({ok:true,message:'If that account exists and email delivery is configured, a reset link has been sent.'});
});
app.post('/api/auth/reset-password',(req,res)=>{
 const token=String(req.body?.token||''),password=String(req.body?.password||'');if(!/^[a-f0-9]{64}$/.test(token)||password.length<10||password.length>200)return res.status(400).json({error:'A valid reset link and a 10–200 character password are required.'});
 const row=db.prepare("SELECT * FROM auth_tokens WHERE token_hash=? AND purpose='reset_password' AND used_at='' AND expires_at>?").get(hash(token),Date.now());if(!row)return res.status(400).json({error:'Reset link is invalid or has expired.'});
 const salt=crypto.randomBytes(16).toString('hex'),pwd=crypto.scryptSync(password,salt,64).toString('hex');db.exec('BEGIN');try{db.prepare('UPDATE users SET password_hash=?,password_salt=? WHERE id=?').run(pwd,salt,row.user_id);db.prepare("UPDATE auth_tokens SET used_at=? WHERE user_id=? AND purpose='reset_password' AND used_at=''").run(new Date().toISOString(),row.user_id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(row.user_id);db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}
 res.json({ok:true});
});
app.get('/api/auth/verify',(req,res)=>{
 const token=String(req.query.token||'');if(!/^[a-f0-9]{64}$/.test(token))return res.status(400).send('Verification link is invalid.');
 const row=db.prepare("SELECT * FROM auth_tokens WHERE token_hash=? AND purpose='verify_email' AND used_at='' AND expires_at>?").get(hash(token),Date.now());if(!row)return res.status(400).send('Verification link is invalid or expired. Sign in and request a new link.');
 db.exec('BEGIN');try{db.prepare('UPDATE users SET email_verified=1 WHERE id=?').run(row.user_id);db.prepare('UPDATE auth_tokens SET used_at=? WHERE id=?').run(new Date().toISOString(),row.id);db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}
 res.redirect('/?verified=1');
});
app.post('/api/auth/resend-verification',requireAuth,async(req,res)=>{
 const user=db.prepare('SELECT email,email_verified FROM users WHERE id=?').get(req.user.id);if(user.email_verified)return res.json({ok:true,message:'Your email is already verified.'});if(!process.env.RESEND_API_KEY||!process.env.MAIL_FROM)return res.status(503).json({error:'Email delivery is not configured. Set RESEND_API_KEY and MAIL_FROM on the server.'});
 const token=createAuthToken(req.user.id,'verify_email',60*24);try{const result=await sendAppEmail(user.email,'Verify your Food Plan email',`<p><a href="${tokenBaseUrl(req)}/api/auth/verify?token=${token}">Verify your email address</a></p><p>This link expires in 24 hours.</p>`);res.json({ok:true,...result})}catch(error){res.status(502).json({error:'Verification email could not be sent.'})}
});
app.get('/api/push/status',requireAuth,(req,res)=>{
 const configured=!!(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY&&process.env.VAPID_SUBJECT),count=db.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id=?').get(req.user.id).n;
 res.json({configured,subscribed:count>0,subscriptionCount:count,publicKey:configured?process.env.VAPID_PUBLIC_KEY:''});
});
app.post('/api/push/subscription',requireAuth,(req,res)=>{
 if(!process.env.VAPID_PUBLIC_KEY||!process.env.VAPID_PRIVATE_KEY||!process.env.VAPID_SUBJECT)return res.status(503).json({error:'Push delivery is not configured. Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT on the server.'});
 const sub=req.body||{},endpoint=String(sub.endpoint||'').trim();let valid=false;try{const u=new URL(endpoint);valid=u.protocol==='https:'&&u.hostname&&!u.username&&!u.password}catch{};if(!valid||!sub.keys?.p256dh||!sub.keys?.auth||String(sub.keys.p256dh).length>300||String(sub.keys.auth).length>200)return res.status(400).json({error:'The browser push subscription is invalid.'});
 const now=new Date().toISOString();db.prepare('INSERT INTO push_subscriptions(user_id,endpoint,subscription_json,created_at,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,subscription_json=excluded.subscription_json,updated_at=excluded.updated_at').run(req.user.id,endpoint,JSON.stringify({endpoint,keys:{p256dh:String(sub.keys.p256dh),auth:String(sub.keys.auth)},expirationTime:sub.expirationTime||null}),now,now);res.json({ok:true});
});
app.delete('/api/push/subscription',requireAuth,(req,res)=>{
 const endpoint=String(req.body?.endpoint||'').trim();if(endpoint)db.prepare('DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?').run(endpoint,req.user.id);else db.prepare('DELETE FROM push_subscriptions WHERE user_id=?').run(req.user.id);res.json({ok:true});
});
app.get('/api/notifications',requireAuth,(req,res)=>{const rows=db.prepare('SELECT id,title,body,kind,read_at,created_at FROM user_notifications WHERE user_id=? ORDER BY id DESC LIMIT 50').all(req.user.id);res.json({notifications:rows,unread:rows.filter(x=>!x.read_at).length})});
app.put('/api/notifications/read-all',requireAuth,(req,res)=>{db.prepare("UPDATE user_notifications SET read_at=? WHERE user_id=? AND read_at=''").run(new Date().toISOString(),req.user.id);res.json({ok:true})});
app.put('/api/notifications/:id/read',requireAuth,(req,res)=>{const r=db.prepare('UPDATE user_notifications SET read_at=? WHERE id=? AND user_id=?').run(new Date().toISOString(),Number(req.params.id),req.user.id);if(!r.changes)return res.status(404).json({error:'Notification not found.'});res.json({ok:true})});
app.get('/api/events',requireAuth,(req,res)=>{
 const group=familyMembership(req.user.id);res.status(200);res.setHeader('Content-Type','text/event-stream');res.setHeader('Cache-Control','no-cache, no-transform');res.setHeader('Connection','keep-alive');res.flushHeaders?.();
 const client={userId:req.user.id,groupId:group?.id||0,res};familyEventClients.add(client);res.write(`event: connected\ndata: ${JSON.stringify({at:Date.now()})}\n\n`);
 const heartbeat=setInterval(()=>{if(!res.writableEnded)res.write(': ping\n\n')},25000);req.on('close',()=>{clearInterval(heartbeat);familyEventClients.delete(client)});
});

// Family spaces sync across accounts and devices through an invite code.
app.get('/api/family',requireAuth,(req,res)=>{
 const group=ensureFamily(req.user);
 res.json(familyResponse(group,req.user.id));
});
app.put('/api/family',requireAuth,(req,res)=>{
 const group=familyMembership(req.user.id);
 if(!group)return res.status(404).json({error:'Family space not found.'});
 const data=cleanFamilyState(req.body?.state);
 if(!data)return res.status(400).json({error:'A valid family state is required.'});
 const priorRow=db.prepare('SELECT data_json FROM family_group_state WHERE group_id=?').get(group.id);let prior={tasks:[],completedLessons:[],rewards:[],rewardClaims:[]};try{if(priorRow)prior=JSON.parse(priorRow.data_json)}catch{}
 data.rewards=Array.isArray(prior.rewards)?prior.rewards:[];data.rewardClaims=Array.isArray(prior.rewardClaims)?prior.rewardClaims:[];
 const priorDone=new Set((prior.tasks||[]).filter(t=>t.done).map(t=>String(t.id))), lessonDone=new Set(prior.completedLessons||[]);
 for(const task of data.tasks.filter(t=>t.done&&!priorDone.has(String(t.id)))){const reason=`Family mission completed:${task.id}`;if(!db.prepare('SELECT id FROM points_events WHERE user_id=? AND reason=?').get(req.user.id,reason))awardPoints(req.user.id,5,reason);}
 for(const lesson of data.completedLessons.filter(key=>!lessonDone.has(key))){const reason=`Kitchen lesson completed:${lesson}`;if(!db.prepare('SELECT id FROM points_events WHERE user_id=? AND reason=?').get(req.user.id,reason))awardPoints(req.user.id,10,reason);}
 db.prepare(`INSERT INTO family_group_state(group_id,data_json,updated_at) VALUES(?,?,?)
 ON CONFLICT(group_id) DO UPDATE SET data_json=excluded.data_json,updated_at=excluded.updated_at`).run(group.id,JSON.stringify(data),new Date().toISOString());
 broadcastFamily(group.id,'family-updated',req.user.id);
 notifyFamilyMembers(group.id,req.user.id,'Family space updated',`${req.user.name} updated shared missions, goals or kitchen lesson progress.`);
 res.json({ok:true,state:data});
});
function getFamilyData(groupId){const row=db.prepare('SELECT data_json FROM family_group_state WHERE group_id=?').get(groupId);try{return row?JSON.parse(row.data_json):{tasks:[],completedLessons:[],goals:[],rewards:[],rewardClaims:[]}}catch{return {tasks:[],completedLessons:[],goals:[],rewards:[],rewardClaims:[]}}}
function saveFamilyData(groupId,data){db.prepare('INSERT INTO family_group_state(group_id,data_json,updated_at) VALUES(?,?,?) ON CONFLICT(group_id) DO UPDATE SET data_json=excluded.data_json,updated_at=excluded.updated_at').run(groupId,JSON.stringify(data),new Date().toISOString())}
app.post('/api/family/rewards',requireAuth,(req,res)=>{
 const group=familyMembership(req.user.id);if(!group)return res.status(404).json({error:'Family space not found.'});if(group.owner_user_id!==req.user.id)return res.status(403).json({error:'Only the family owner can create rewards.'});
 const title=String(req.body?.title||'').trim().slice(0,100),cost=Math.max(1,Math.min(1000,Math.floor(Number(req.body?.cost)||1)));if(!title)return res.status(400).json({error:'Enter a reward name.'});const data=getFamilyData(group.id);data.rewards=Array.isArray(data.rewards)?data.rewards:[];if(data.rewards.length>=30)return res.status(400).json({error:'This family already has 30 rewards.'});const reward={id:crypto.randomUUID(),title,cost,createdAt:new Date().toISOString()};data.rewards.push(reward);saveFamilyData(group.id,data);broadcastFamily(group.id,'family-updated',req.user.id);notifyFamilyMembers(group.id,req.user.id,'A family reward was added',`${req.user.name} added “${title}” for ${cost} points.`);res.json({ok:true,reward});
});
app.post('/api/family/rewards/:id/claim',requireAuth,(req,res)=>{
 const group=familyMembership(req.user.id);if(!group)return res.status(404).json({error:'Family space not found.'});const data=getFamilyData(group.id),reward=(data.rewards||[]).find(x=>x.id===req.params.id);if(!reward)return res.status(404).json({error:'Family reward not found.'});
 const duplicate=(data.rewardClaims||[]).some(x=>x.rewardId===reward.id&&Number(x.userId)===req.user.id&&['pending','approved','fulfilled'].includes(x.status));if(duplicate)return res.status(409).json({error:'You already have an active or completed claim for this reward.'});
 const earned=(data.tasks||[]).filter(t=>t.done&&Number(t.assigneeId)===req.user.id).reduce((n,t)=>n+(Number(t.points)||10),0),spent=(data.rewardClaims||[]).filter(x=>Number(x.userId)===req.user.id&&['pending','approved','fulfilled'].includes(x.status)).reduce((n,x)=>n+(Number(x.cost)||0),0),available=Math.max(0,earned-spent);if(available<reward.cost)return res.status(400).json({error:`You need ${reward.cost} points; ${available} are available.`});
 const claim={id:crypto.randomUUID(),rewardId:reward.id,title:reward.title,cost:reward.cost,userId:req.user.id,userName:req.user.name,status:'pending',createdAt:new Date().toISOString(),approvedBy:null};data.rewardClaims=Array.isArray(data.rewardClaims)?data.rewardClaims:[];data.rewardClaims.push(claim);saveFamilyData(group.id,data);broadcastFamily(group.id,'family-updated',req.user.id);notifyFamilyMembers(group.id,req.user.id,'Family reward requested',`${req.user.name} requested “${reward.title}”.`);res.json({ok:true,claim,availablePoints:available-reward.cost});
});
app.put('/api/family/rewards/claims/:claimId',requireAuth,(req,res)=>{
 const group=familyMembership(req.user.id);if(!group)return res.status(404).json({error:'Family space not found.'});if(group.owner_user_id!==req.user.id)return res.status(403).json({error:'Only the family owner can review reward claims.'});const status=String(req.body?.status||'');if(!['approved','rejected','fulfilled'].includes(status))return res.status(400).json({error:'Choose approved, rejected or fulfilled.'});const data=getFamilyData(group.id),claim=(data.rewardClaims||[]).find(x=>x.id===req.params.claimId);if(!claim)return res.status(404).json({error:'Reward claim not found.'});if(claim.status==='fulfilled'||claim.status==='rejected')return res.status(409).json({error:'This claim is already closed.'});if(status==='fulfilled'&&claim.status!=='approved')return res.status(409).json({error:'Approve the claim before marking it fulfilled.'});claim.status=status;claim.approvedBy=req.user.id;claim.updatedAt=new Date().toISOString();saveFamilyData(group.id,data);broadcastFamily(group.id,'family-updated',req.user.id);addNotification(claim.userId,'Family reward updated',`Your request for “${claim.title}” is ${status}.`,'family');res.json({ok:true,claim});
});
app.post('/api/family/join',requireAuth,(req,res)=>{
 const code=String(req.body?.inviteCode||'').trim().toUpperCase();
 if(!/^[A-F0-9]{10}$/.test(code))return res.status(400).json({error:'Enter the 10-character family invite code.'});
 const target=db.prepare('SELECT * FROM family_groups WHERE invite_code=?').get(code);
 if(!target)return res.status(404).json({error:'That family invite code was not found.'});
 const current=familyMembership(req.user.id);
 if(current?.id===target.id)return res.json(familyResponse(current,req.user.id));
 if(current){
  const count=db.prepare('SELECT COUNT(*) AS n FROM family_group_members WHERE group_id=?').get(current.id).n;
  if(current.owner_user_id!==req.user.id||count!==1)return res.status(409).json({error:'This account already belongs to a family space. Ask its owner to manage membership first.'});
  db.prepare('DELETE FROM family_group_members WHERE group_id=? AND user_id=?').run(current.id,req.user.id);
  db.prepare('DELETE FROM family_group_state WHERE group_id=?').run(current.id);
  db.prepare('DELETE FROM family_groups WHERE id=?').run(current.id);
 }
 try{db.prepare('INSERT INTO family_group_members(group_id,user_id,role,joined_at) VALUES(?,?,?,?)').run(target.id,req.user.id,'Member',new Date().toISOString());}
 catch{return res.status(409).json({error:'This account is already linked to another family space.'});}
 const joined=familyMembership(req.user.id);res.json(familyResponse(joined,req.user.id));
});
app.post('/api/family/invite/rotate',requireAuth,(req,res)=>{
 const group=familyMembership(req.user.id);
 if(!group)return res.status(404).json({error:'Family space not found.'});
 if(group.owner_user_id!==req.user.id)return res.status(403).json({error:'Only the family owner can refresh the invite code.'});
 const code=familyCode();db.prepare('UPDATE family_groups SET invite_code=? WHERE id=?').run(code,group.id);
 res.json({inviteCode:code});
});
app.delete('/api/family/members/:id',requireAuth,(req,res)=>{
 const group=familyMembership(req.user.id),memberId=Number(req.params.id);
 if(!group)return res.status(404).json({error:'Family space not found.'});
 if(group.owner_user_id!==req.user.id)return res.status(403).json({error:'Only the family owner can remove members.'});
 if(memberId===group.owner_user_id)return res.status(400).json({error:'The family owner cannot remove themselves.'});
 db.prepare('DELETE FROM family_group_members WHERE group_id=? AND user_id=?').run(group.id,memberId);
 res.json(familyResponse(group,req.user.id));
});
app.get('/api/family/meals',requireAuth,(req,res)=>{
 const group=ensureFamily(req.user);
 const meals=db.prepare(`SELECT fm.id,fm.user_id AS added_by_user_id,fm.meal_date,fm.meal_type,fm.recipe_id,fm.custom_title,r.title AS recipe_title,u.name AS added_by
  FROM family_meals fm LEFT JOIN recipes r ON r.id=fm.recipe_id JOIN users u ON u.id=fm.user_id
  WHERE fm.group_id=? ORDER BY fm.meal_date,fm.meal_type`).all(group.id);
 res.json({meals});
});
app.post('/api/family/meals',requireAuth,(req,res)=>{
 const group=ensureFamily(req.user), date=String(req.body?.date||''), mealType=req.body?.mealType;
 const recipeId=req.body?.recipeId?Number(req.body.recipeId):null, customTitle=String(req.body?.customTitle||'').trim().slice(0,120);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!['Breakfast','Lunch','Dinner','Snack'].includes(mealType)||(!recipeId&&!customTitle))return res.status(400).json({error:'Choose a valid date, meal type and recipe or title.'});
 if(recipeId&&!db.prepare("SELECT id FROM recipes WHERE id=? AND (source='system' OR user_id=?)").get(recipeId,req.user.id))return res.status(404).json({error:'Recipe not found.'});
 const result=db.prepare('INSERT INTO family_meals(group_id,user_id,meal_date,meal_type,recipe_id,custom_title,created_at) VALUES(?,?,?,?,?,?,?)').run(group.id,req.user.id,date,mealType,recipeId,customTitle,new Date().toISOString());
 broadcastFamily(group.id,'family-updated',req.user.id);notifyFamilyMembers(group.id,req.user.id,'Family meal added',`${req.user.name} added a meal to the shared plan.`);res.json({id:Number(result.lastInsertRowid)});
});
app.delete('/api/family/meals/:id',requireAuth,(req,res)=>{
 const group=familyMembership(req.user.id);if(!group)return res.status(404).json({error:'Family space not found.'});
 const result=db.prepare('DELETE FROM family_meals WHERE id=? AND group_id=? AND (user_id=? OR ?=(SELECT owner_user_id FROM family_groups WHERE id=?))').run(Number(req.params.id),group.id,req.user.id,req.user.id,group.id);
 if(!result.changes)return res.status(404).json({error:'Family meal not found or cannot be removed.'});broadcastFamily(group.id,'family-updated',req.user.id);notifyFamilyMembers(group.id,req.user.id,'Family meal removed',`${req.user.name} changed the shared meal plan.`);res.json({ok:true});
});

const priceCatalog = require('./data/prices.json');
function copenhagenDate(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Copenhagen',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
app.get('/api/prices',requireAuth,(req,res)=>{
 const today=copenhagenDate();
 const storeFilter=String(req.query.store||'').trim().toLowerCase();
 const query=String(req.query.q||'').trim().toLowerCase();
 const imported=db.prepare('SELECT store_id AS storeId,product AS product,display,price,unit,category,details,valid_from AS validFrom,valid_until AS validUntil,source_name AS sourceName,source_url AS sourceUrl,checked_at AS checkedAt FROM price_imports WHERE valid_from<=? AND valid_until>=?').all(today,today).map(x=>({...x,source:'manual-import'}));
 let offers=[...priceCatalog.offers.filter(item=>item.validFrom<=today && item.validUntil>=today),...imported];
 const stores=priceCatalog.stores.map(store=>({...store,active:store.validFrom<=today&&store.validUntil>=today||imported.some(o=>o.storeId===store.id),expired:store.validUntil<today,upcoming:store.validFrom>today}));
 if(storeFilter)offers=offers.filter(item=>item.storeId===storeFilter);
 if(query)offers=offers.filter(item=>`${item.display} ${item.product} ${item.details} ${item.category}`.toLowerCase().includes(query));
 res.json({location:priceCatalog.location,currency:priceCatalog.currency,checkedAt:priceCatalog.checkedAt,today,note:priceCatalog.note,stores,offers,importedCount:imported.length});
});
function validIsoDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return false;const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value}
function importPricePayload(payload,userId){
 const storeId=String(payload?.storeId||'').trim(),store=priceCatalog.stores.find(x=>x.id===storeId),sourceName=String(payload?.sourceName||'').trim().slice(0,120),sourceUrl=String(payload?.sourceUrl||'').trim(),checkedAt=String(payload?.checkedAt||'').slice(0,10),offers=Array.isArray(payload?.offers)?payload.offers:[];
 let sourceValid=false;try{const u=new URL(sourceUrl);sourceValid=u.protocol==='https:'&&!!u.hostname&&!u.username&&!u.password}catch{}
 if(!store||!sourceName||!sourceValid||!validIsoDate(checkedAt)||checkedAt>copenhagenDate()||!offers.length||offers.length>300)throw new Error('Provide a known store, valid HTTPS source, checked date and 1–300 offers.');
 const rows=[];for(const raw of offers){const o=raw&&typeof raw==='object'?raw:{};const display=String(o.display||'').trim().slice(0,140),product=String(o.product||display).trim().slice(0,140),price=Number(o.price),unit=String(o.unit||'').trim().slice(0,50),category=String(o.category||'Other').trim().slice(0,50),details=String(o.details||'').trim().slice(0,500),validFrom=String(o.validFrom||'').slice(0,10),validUntil=String(o.validUntil||'').slice(0,10);
  if(!display||!Number.isFinite(price)||price<=0||price>100000||!validIsoDate(validFrom)||!validIsoDate(validUntil)||validFrom>validUntil||validUntil<checkedAt)throw new Error('An offer has invalid display, price or validity dates.');
  const productKey=String(o.productKey||product).trim().toLowerCase().slice(0,140);if(!productKey)throw new Error('Each offer needs a product key.');rows.push({productKey,display,product,price,unit,category,details,validFrom,validUntil});}
 const insert=db.prepare(`INSERT INTO price_imports(store_id,product_key,display,product,price,unit,category,details,valid_from,valid_until,source_name,source_url,checked_at,imported_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(store_id,product_key,valid_from,valid_until,source_url) DO UPDATE SET display=excluded.display,product=excluded.product,price=excluded.price,unit=excluded.unit,category=excluded.category,details=excluded.details,source_name=excluded.source_name,checked_at=excluded.checked_at,imported_by=excluded.imported_by,created_at=excluded.created_at`);
 const now=new Date().toISOString();db.exec('BEGIN');try{for(const r of rows)insert.run(storeId,r.productKey,r.display,r.product,r.price,r.unit,r.category,r.details,r.validFrom,r.validUntil,sourceName,sourceUrl,checkedAt,userId,now);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 return {imported:rows.length,store:store.name,checkedAt};
}
function configuredStoreFeeds(){let raw={};try{raw=JSON.parse(process.env.FOOD_PLAN_STORE_FEEDS_JSON||'{}')}catch{return {}};const out={};for(const store of priceCatalog.stores){const f=raw[store.id];if(!f||typeof f!=='object')continue;try{const u=new URL(String(f.url||''));if(u.protocol!=='https:'||!u.hostname||u.username||u.password||u.hostname==='localhost'||u.hostname.endsWith('.local')||/^127\.|^10\.|^192\.168\.|^169\.254\./.test(u.hostname))continue;out[store.id]={url:u.toString(),sourceName:String(f.sourceName||store.name).slice(0,120),sourceUrl:String(f.sourceUrl||f.url).slice(0,500),tokenEnv:/^[A-Z][A-Z0-9_]{2,80}$/.test(String(f.tokenEnv||''))?String(f.tokenEnv):''};}catch{}}return out}
app.post('/api/admin/prices/import',requireAuth,(req,res)=>{
 if(!isAdminEmail(req.user.email))return res.status(403).json({error:'Price imports are restricted to configured Food Plan administrators.'});
 try{const result=importPricePayload(req.body,req.user.id);res.json({ok:true,...result})}catch(error){res.status(400).json({error:error.message})}
});
app.get('/api/admin/store-integrations',requireAuth,(req,res)=>{
 if(!isAdminEmail(req.user.email))return res.status(403).json({error:'Administrator access required.'});const feeds=configuredStoreFeeds();
 res.json({feeds:priceCatalog.stores.map(store=>{const feed=feeds[store.id],last=db.prepare('SELECT status,offer_count,message,synced_at FROM price_feed_syncs WHERE store_id=? ORDER BY id DESC LIMIT 1').get(store.id);return {storeId:store.id,store:store.name,configured:!!feed,sourceName:feed?.sourceName||'',lastSync:last||null}}),note:'A feed works only when a retailer or authorized provider supplies a real JSON endpoint and credentials.'});
});
app.post('/api/admin/prices/sync',requireAuth,async(req,res)=>{
 if(!isAdminEmail(req.user.email))return res.status(403).json({error:'Administrator access required.'});const feeds=configuredStoreFeeds(),ids=Array.isArray(req.body?.stores)?req.body.stores.filter(x=>typeof x==='string').slice(0,5):Object.keys(feeds);if(!ids.length)return res.status(400).json({error:'No retailer feeds are configured. Add FOOD_PLAN_STORE_FEEDS_JSON in the server .env file.'});
 const results=[];for(const storeId of ids){const feed=feeds[storeId];if(!feed){results.push({storeId,ok:false,error:'No secure feed is configured for this store.'});continue;}const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);try{
  const headers={'Accept':'application/json','User-Agent':'FoodPlan/3.3 retailer-feed-sync'};if(feed.tokenEnv&&process.env[feed.tokenEnv])headers.Authorization=`Bearer ${process.env[feed.tokenEnv]}`;
  const response=await fetch(feed.url,{headers,signal:controller.signal,redirect:'error'});if(!response.ok)throw new Error(`Retailer feed returned HTTP ${response.status}`);const text=await response.text();if(text.length>2*1024*1024)throw new Error('Retailer feed exceeds the 2 MB response limit.');const payload=JSON.parse(text);
  const result=importPricePayload({storeId,sourceName:payload.sourceName||feed.sourceName,sourceUrl:payload.sourceUrl||feed.sourceUrl,checkedAt:payload.checkedAt,offers:payload.offers},req.user.id);
  db.prepare('INSERT INTO price_feed_syncs(store_id,status,offer_count,message,synced_at,initiated_by) VALUES(?,?,?,?,?,?)').run(storeId,'success',result.imported,'Imported verified feed offers.',new Date().toISOString(),req.user.id);results.push({storeId,ok:true,...result});
 }catch(error){const message=error.name==='AbortError'?'Feed request timed out.':String(error.message||'Feed sync failed.').slice(0,220);db.prepare('INSERT INTO price_feed_syncs(store_id,status,offer_count,message,synced_at,initiated_by) VALUES(?,?,?,?,?,?)').run(storeId,'error',0,message,new Date().toISOString(),req.user.id);results.push({storeId,ok:false,error:message});}finally{clearTimeout(timer)}}
 res.json({ok:results.some(x=>x.ok),results,note:'Only configured, authenticated JSON feeds were queried. Missing feeds were not simulated.'});
});
app.get('/api/prices/history',requireAuth,(req,res)=>{
 const storeId=String(req.query.store||'').trim().slice(0,30),query=String(req.query.q||'').trim().toLowerCase().slice(0,100);let rows=db.prepare('SELECT store_id AS storeId,product_key AS productKey,display,product,price,unit,category,valid_from AS validFrom,valid_until AS validUntil,source_name AS sourceName,source_url AS sourceUrl,checked_at AS checkedAt FROM price_imports ORDER BY checked_at DESC,id DESC LIMIT 500').all();if(storeId)rows=rows.filter(x=>x.storeId===storeId);if(query)rows=rows.filter(x=>(x.product+' '+x.display+' '+x.productKey).toLowerCase().includes(query));res.json({history:rows.slice(0,200),note:'History includes imported price records only; it is not a continuous daily price series.'});
});
function comparablePrice(price,unit){
 const u=String(unit||'').trim().toLowerCase().replace(/,/g,'.');
 if(!u)return null;
 const match=u.match(/(\d+(?:\.\d+)?)\s*(kg|g|l|ml|stk|pcs?|pieces?)/i);
 if(match){const amount=Number(match[1]),kind=match[2].toLowerCase();if(!amount)return null;
  if(kind==='kg'||kind==='g')return {basis:'kg',unitPrice:Number(price)/(kind==='kg'?amount:amount/1000)};
  if(kind==='l'||kind==='ml')return {basis:'L',unitPrice:Number(price)/(kind==='l'?amount:amount/1000)};
  return {basis:'piece',unitPrice:Number(price)/amount};
 }
 if(/^(per\s*)?kg$/.test(u))return {basis:'kg',unitPrice:Number(price)};
 if(/^(per\s*)?l(itre|iter)?$/.test(u))return {basis:'L',unitPrice:Number(price)};
 if(/^(per\s*)?(pc|pcs|piece|pieces|stk)$/.test(u))return {basis:'piece',unitPrice:Number(price)};
 return null;
}
app.get('/api/prices/compare',requireAuth,(req,res)=>{
 const today=copenhagenDate(),q=String(req.query.q||'').trim().toLowerCase().slice(0,100);
 const imported=db.prepare('SELECT store_id AS storeId,product_key AS productKey,display,product,price,unit,valid_from AS validFrom,valid_until AS validUntil,source_name AS sourceName,source_url AS sourceUrl,checked_at AS checkedAt FROM price_imports WHERE valid_from<=? AND valid_until>=?').all(today,today);
 const base=priceCatalog.offers.filter(o=>o.validFrom<=today&&o.validUntil>=today).map(o=>({...o,productKey:String(o.productKey||o.product||o.display).toLowerCase().trim()}));
 const rows=[...base,...imported].filter(o=>!q||`${o.productKey} ${o.product||''} ${o.display||''}`.toLowerCase().includes(q));
 const groups=new Map();for(const o of rows){const key=String(o.productKey||o.product||o.display||'').toLowerCase().replace(/[^a-z0-9æøå]+/g,' ').trim();const unit=comparablePrice(o.price,o.unit);if(!key||!unit)continue;const groupKey=key+'|'+unit.basis;if(!groups.has(groupKey))groups.set(groupKey,{product:key,basis:unit.basis,offers:[]});groups.get(groupKey).offers.push({storeId:o.storeId,display:o.display||o.product,price:Number(o.price),unit:o.unit,unitPrice:Math.round(unit.unitPrice*100)/100,validFrom:o.validFrom,validUntil:o.validUntil,checkedAt:o.checkedAt||priceCatalog.checkedAt,sourceName:o.sourceName||'Price snapshot',sourceUrl:o.sourceUrl||''});}
 const comparisons=[...groups.values()].filter(g=>g.offers.length>1).map(g=>({...g,offers:g.offers.sort((a,b)=>a.unitPrice-b.unitPrice),bestStore:g.offers[0].storeId,bestUnitPrice:g.offers[0].unitPrice})).sort((a,b)=>a.product.localeCompare(b.product));
 res.json({comparisons:comparisons.slice(0,100),checkedAt:today,currency:'DKK',note:'Only records with a parseable matching unit are compared. Imported and flyer prices may not reflect branch stock; verify each source and expiry date.'});
});

app.get('/api/shopping/best-store',requireAuth,(req,res)=>{
 const today=copenhagenDate();const shopping=db.prepare('SELECT id,name,quantity FROM shopping_items WHERE user_id=? AND checked=0 ORDER BY name').all(req.user.id);
 if(!shopping.length)return res.json({today,budget:db.prepare('SELECT weekly_limit FROM budgets WHERE user_id=?').get(req.user.id)?.weekly_limit||0,items:0,options:[],note:'Add unchecked items to your shopping list first.'});
 const imported=db.prepare('SELECT store_id AS storeId,display,product,price,unit,valid_from AS validFrom,valid_until AS validUntil,source_name AS sourceName,source_url AS sourceUrl,checked_at AS checkedAt FROM price_imports WHERE valid_from<=? AND valid_until>=?').all(today,today);
 const offers=[...priceCatalog.offers.filter(o=>o.validFrom<=today&&o.validUntil>=today),...imported];
 const norm=value=>String(value||'').toLowerCase().replace(/[^a-z0-9æøå]+/g,' ').trim().replace(/\s+/g,' ');
 const matches=(item,offer)=>{const a=norm(item),b=norm(offer.product||offer.display);return !!a&&!!b&&(a===b||(a.length>=4&&b.includes(a))||(b.length>=4&&a.includes(b)))};
 const stores=new Map((priceCatalog.stores||[]).map(x=>[x.id,x.name]));for(const offer of offers)if(!stores.has(offer.storeId))stores.set(offer.storeId,offer.storeId);
 const options=[];for(const [storeId,storeName] of stores){const matched=[],missing=[];let total=0;for(const item of shopping){const choices=offers.filter(o=>o.storeId===storeId&&matches(item.name,o)).sort((a,b)=>Number(a.price)-Number(b.price));if(!choices.length){missing.push(item.name);continue;}const best=choices[0];matched.push({item:item.name,quantity:item.quantity||'',display:best.display||best.product,packagePrice:Number(best.price),unit:best.unit||'',validFrom:best.validFrom,validUntil:best.validUntil,sourceName:best.sourceName||'Dated flyer',sourceUrl:best.sourceUrl||''});total+=Number(best.price);}
  if(matched.length)options.push({storeId,storeName,matched,missing,covered:matched.length,total:Math.round(total*100)/100,coverage:Math.round(matched.length/shopping.length*100)});
 }
 options.sort((a,b)=>b.covered-a.covered||a.total-b.total);const budget=db.prepare('SELECT weekly_limit FROM budgets WHERE user_id=?').get(req.user.id)?.weekly_limit||0;
 res.json({today,currency:'DKK',items:shopping.length,budget,options,note:'First-stage estimate: exact or contained product-name matches only. It adds one package price per matched shopping-list line, does not calculate quantities or serving costs, and ignores unmatched items. These are dated flyer/import records, not live shelf prices or confirmed branch stock.'});
});

app.post('/api/stores/nearby',requireAuth,async(req,res)=>{
 const lat=Number(req.body?.latitude),lon=Number(req.body?.longitude),radius=Math.max(1000,Math.min(10000,Number(req.body?.radius)||5000));
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<-90||lat>90||lon<-180||lon>180)return res.status(400).json({error:'A valid location is required.'});
 const query=`[out:json][timeout:12];(node["shop"="supermarket"](around:${radius},${lat},${lon});way["shop"="supermarket"](around:${radius},${lat},${lon});relation["shop"="supermarket"](around:${radius},${lat},${lon}););out center tags;`;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14000);try{
  const response=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'FoodPlan/3.3 store-finder'},body:'data='+encodeURIComponent(query),signal:controller.signal,redirect:'error'});
  if(!response.ok)throw new Error(`OpenStreetMap service returned HTTP ${response.status}`);const text=await response.text();if(text.length>3*1024*1024)throw new Error('Store search response was too large.');const data=JSON.parse(text);
  const stores=(data.elements||[]).map(el=>{const tags=el.tags||{},point=el.type==='node'?{lat:el.lat,lon:el.lon}:el.center;if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lon))return null;const name=String(tags.name||tags.brand||'Supermarket').slice(0,120),address=[tags['addr:street'],tags['addr:housenumber'],tags['addr:postcode'],tags['addr:city']].filter(Boolean).join(' ');const dlat=(point.lat-lat)*Math.PI/180,dlon=(point.lon-lon)*Math.PI/180,a=Math.sin(dlat/2)**2+Math.cos(lat*Math.PI/180)*Math.cos(point.lat*Math.PI/180)*Math.sin(dlon/2)**2,km=6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));return {name,address,latitude:point.lat,longitude:point.lon,distanceKm:Math.round(km*10)/10,brand:String(tags.brand||'').slice(0,80),openingHours:String(tags.opening_hours||'').slice(0,120)}}).filter(Boolean).sort((a,b)=>a.distanceKm-b.distanceKm).slice(0,25);
  res.json({stores,source:'OpenStreetMap',radiusMetres:radius,retrievedAt:new Date().toISOString(),note:'Locations come from OpenStreetMap community data. Verify opening hours, branch details and stock with the retailer.'});
 }catch(error){res.status(502).json({error:error.name==='AbortError'?'Nearby store search timed out.':'Could not retrieve nearby supermarkets. Try again later.'})}finally{clearTimeout(timer)}
});
app.get('/api/recipes',requireAuth,(req,res)=>{
 const rows=db.prepare(`SELECT r.*,CASE WHEN f.recipe_id IS NULL THEN 0 ELSE 1 END AS favorite FROM recipes r LEFT JOIN recipe_favorites f ON f.recipe_id=r.id AND f.user_id=? WHERE r.source='system' OR r.user_id=? ORDER BY r.source DESC,r.title`).all(req.user.id,req.user.id);
 const parse=(value,fallback)=>{try{return JSON.parse(value||'')}catch{return fallback}};
 res.json({recipes:rows.map(r=>({...r,ingredients:parse(r.ingredients,[]),allergens:parse(r.allergens_json,[]),dietaryTags:parse(r.dietary_tags_json,[]),nutrition:parse(r.nutrition_json,{}),imagePath:r.image_path||'',favorite:!!r.favorite}))});
});
app.put('/api/recipes/:id/favorite',requireAuth,(req,res)=>{
 const id=Number(req.params.id), recipe=db.prepare("SELECT id FROM recipes WHERE id=? AND (source='system' OR user_id=?)").get(id,req.user.id);
 if(!Number.isInteger(id)||!recipe)return res.status(404).json({error:'Recipe not found.'});
 if(req.body?.favorite){db.prepare('INSERT OR IGNORE INTO recipe_favorites(user_id,recipe_id,created_at) VALUES(?,?,?)').run(req.user.id,id,new Date().toISOString());}
 else db.prepare('DELETE FROM recipe_favorites WHERE user_id=? AND recipe_id=?').run(req.user.id,id);
 res.json({ok:true,favorite:!!req.body?.favorite});
});
app.post('/api/recipes',requireAuth,(req,res)=>{
 const {title,description='',ingredients=[],instructions='',servings=2,minutes=30,category='Dinner'}=req.body||{};
 const difficulty=['Easy','Medium','Advanced'].includes(req.body?.difficulty)?req.body.difficulty:'Easy';
 if(!String(title||'').trim()||!Array.isArray(ingredients)||!ingredients.length||!String(instructions).trim())return res.status(400).json({error:'Add a title, ingredients and instructions.'});
 if(ingredients.length>80)return res.status(400).json({error:'Too many ingredients.'});
 const cleanIngredients=ingredients.slice(0,80).map(i=>({name:String(i?.name||'').trim().slice(0,100),qty:String(i?.qty||'').trim().slice(0,60)})).filter(i=>i.name);
 if(!cleanIngredients.length)return res.status(400).json({error:'Each ingredient needs a name.'});
 const cleanList=(value,max=20)=>Array.isArray(value)?[...new Set(value.map(x=>String(x).trim().slice(0,50)).filter(Boolean))].slice(0,max):[];
 const nutrition=req.body?.nutrition&&typeof req.body.nutrition==='object'?req.body.nutrition:{};
 const cleanNutrition={};
 for(const key of ['caloriesKcal','proteinG','carbsG','fatG']){const n=Number(nutrition[key]);if(Number.isFinite(n)&&n>=0&&n<=5000)cleanNutrition[key]=Math.round(n*10)/10;}
 const result=db.prepare(`INSERT INTO recipes(user_id,title,description,ingredients,instructions,servings,minutes,category,source,created_at,allergens_json,dietary_tags_json,nutrition_json,image_path,difficulty)
 VALUES(?,?,?,?,?,?,?,?, 'custom',?,?,?,?,?,?)`).run(req.user.id,String(title).trim().slice(0,100),String(description).slice(0,500),JSON.stringify(cleanIngredients),String(instructions).slice(0,8000),Math.max(1,Math.min(50,Number(servings)||2)),Math.max(1,Math.min(600,Number(minutes)||30)),String(category).slice(0,30),new Date().toISOString(),JSON.stringify(cleanList(req.body?.allergens)),JSON.stringify(cleanList(req.body?.dietaryTags)),JSON.stringify(cleanNutrition),String(req.body?.imagePath||'').slice(0,240),difficulty);
 awardPoints(req.user.id,25,'Created a recipe');res.json({id:Number(result.lastInsertRowid)});
});
app.put('/api/recipes/:id',requireAuth,(req,res)=>{
 const id=Number(req.params.id), title=String(req.body?.title||'').trim(), ingredients=req.body?.ingredients, instructions=String(req.body?.instructions||'').trim();
 if(!Number.isInteger(id)||!title||title.length>100||!Array.isArray(ingredients)||!ingredients.length||ingredients.length>80||!instructions)return res.status(400).json({error:'Check the recipe title, ingredients and instructions.'});
 const owned=db.prepare("SELECT id,difficulty FROM recipes WHERE id=? AND user_id=? AND source='custom'").get(id,req.user.id);if(!owned)return res.status(404).json({error:'Recipe not found.'});
 const cleanIngredients=ingredients.map(i=>({name:String(i?.name||'').trim().slice(0,100),qty:String(i?.qty||'').trim().slice(0,60)})).filter(i=>i.name);
 const cleanList=value=>Array.isArray(value)?[...new Set(value.map(x=>String(x).trim().slice(0,50)).filter(Boolean))].slice(0,20):[];
 const nutrition={};for(const key of ['caloriesKcal','proteinG','carbsG','fatG']){const n=Number(req.body?.nutrition?.[key]);if(Number.isFinite(n)&&n>=0&&n<=5000)nutrition[key]=Math.round(n*10)/10;}
 db.prepare("UPDATE recipes SET title=?,description=?,ingredients=?,instructions=?,servings=?,minutes=?,category=?,allergens_json=?,dietary_tags_json=?,nutrition_json=?,difficulty=? WHERE id=? AND user_id=? AND source='custom'").run(title,String(req.body?.description||'').slice(0,500),JSON.stringify(cleanIngredients),instructions.slice(0,8000),Math.max(1,Math.min(50,Number(req.body?.servings)||2)),Math.max(1,Math.min(600,Number(req.body?.minutes)||30)),String(req.body?.category||'Dinner').slice(0,30),JSON.stringify(cleanList(req.body?.allergens)),JSON.stringify(cleanList(req.body?.dietaryTags)),JSON.stringify(nutrition),['Easy','Medium','Advanced'].includes(req.body?.difficulty)?req.body.difficulty:(owned.difficulty||'Medium'),id,req.user.id);
 res.json({ok:true});
});
app.delete('/api/recipes/:id',requireAuth,(req,res)=>{
 const r=db.prepare("DELETE FROM recipes WHERE id=? AND user_id=? AND source='custom'").run(Number(req.params.id),req.user.id);
 if(!r.changes)return res.status(404).json({error:'Recipe not found or cannot be deleted.'});
 res.json({ok:true});
});
app.get('/api/plans',requireAuth,(req,res)=>{
 const rows=db.prepare(`SELECT p.*,r.title AS recipe_title FROM plans p LEFT JOIN recipes r ON r.id=p.recipe_id WHERE p.user_id=? ORDER BY p.plan_date,p.meal_type`).all(req.user.id);
 res.json({plans:rows});
});
app.post('/api/plans',requireAuth,(req,res)=>{
 const {date,mealType,recipeId,customTitle=''}=req.body||{};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date))||!['Breakfast','Lunch','Dinner','Snack'].includes(mealType)||(!recipeId&&!String(customTitle||'').trim()))return res.status(400).json({error:'Choose a valid date, meal type and recipe or custom meal name.'});
 if(recipeId){const r=db.prepare("SELECT id FROM recipes WHERE id=? AND (source='system' OR user_id=?)").get(Number(recipeId),req.user.id);if(!r)return res.status(404).json({error:'Recipe not found.'})}
 const result=db.prepare('INSERT INTO plans(user_id,plan_date,meal_type,recipe_id,custom_title) VALUES(?,?,?,?,?)').run(req.user.id,date,mealType,recipeId?Number(recipeId):null,String(customTitle).slice(0,120));
 awardPoints(req.user.id,10,'Added a meal to the planner');res.json({id:Number(result.lastInsertRowid)});
});
app.delete('/api/plans/:id',requireAuth,(req,res)=>{db.prepare('DELETE FROM plans WHERE id=? AND user_id=?').run(Number(req.params.id),req.user.id);res.json({ok:true})});
app.get('/api/gusio/status',requireAuth,async(req,res)=>{
 let c=db.prepare('SELECT gusio_user_id,connected_at,token_expires_at,refresh_token FROM gusio_connections WHERE user_id=?').get(req.user.id);let refreshError='';
 if(c&&c.token_expires_at&&c.token_expires_at<=Date.now()+60000){try{await refreshGusioConnection(req.user.id);c=db.prepare('SELECT gusio_user_id,connected_at,token_expires_at,refresh_token FROM gusio_connections WHERE user_id=?').get(req.user.id)}catch(error){refreshError=error.message}}
 res.json({connected:!!c,connection:c?{gusio_user_id:c.gusio_user_id,connected_at:c.connected_at,expiresAt:c.token_expires_at||null,refreshConfigured:!!c.refresh_token}:null,refreshError,configured:!!(process.env.GUSIO_BASE_URL&&process.env.GUSIO_CLIENT_ID&&process.env.GUSIO_CLIENT_SECRET)});
});
const oauthStates=new Map();
app.get('/auth/gusio/start',requireAuth,(req,res)=>{
 const base=process.env.GUSIO_BASE_URL, client=process.env.GUSIO_CLIENT_ID, redirect=process.env.GUSIO_REDIRECT_URI||`${process.env.BASE_URL||`http://localhost:${PORT}`}/auth/gusio/callback`;
 if(!base||!client||!process.env.GUSIO_CLIENT_SECRET)return res.status(503).send('Gusio connection is not configured yet. Configure the OAuth settings in .env and enable the OAuth endpoints in Gusio.');
 const state=crypto.randomBytes(24).toString('hex'),verifier=crypto.randomBytes(48).toString('base64url');
 const challenge=crypto.createHash('sha256').update(verifier).digest('base64url');
 oauthStates.set(state,{userId:req.user.id,created:Date.now(),verifier});
 const url=new URL('/oauth/authorize',base);
 url.searchParams.set('response_type','code');url.searchParams.set('client_id',client);url.searchParams.set('redirect_uri',redirect);url.searchParams.set('scope','profile');url.searchParams.set('state',state);url.searchParams.set('code_challenge',challenge);url.searchParams.set('code_challenge_method','S256');
 res.redirect(url.toString());
});
app.get('/auth/gusio/callback',requireAuth,async(req,res)=>{
 const state=String(req.query.state||''), code=String(req.query.code||''), saved=oauthStates.get(state);
 if(!saved||saved.userId!==req.user.id||Date.now()-saved.created>10*60*1000||!code)return res.status(400).send('Connection could not be verified. Return to Food Plan and try again.');
 oauthStates.delete(state);
 try{
  const base=process.env.GUSIO_BASE_URL, redirect=process.env.GUSIO_REDIRECT_URI||`${process.env.BASE_URL||`http://localhost:${PORT}`}/auth/gusio/callback`;
  const tokenRes=await fetch(new URL('/oauth/token',base),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({grant_type:'authorization_code',code,code_verifier:saved.verifier,client_id:process.env.GUSIO_CLIENT_ID,client_secret:process.env.GUSIO_CLIENT_SECRET,redirect_uri:redirect})});
  if(!tokenRes.ok)throw new Error('Token exchange failed');
  const tokenData=await tokenRes.json();
  const profileRes=await fetch(new URL('/api/oauth/userinfo',base),{headers:{Authorization:`Bearer ${tokenData.access_token}`}});
  if(!profileRes.ok)throw new Error('Profile lookup failed');
  const profile=await profileRes.json();
  if(!tokenData.access_token)throw new Error('OAuth response did not contain an access token');
  db.prepare(`INSERT INTO gusio_connections(user_id,gusio_user_id,access_token,connected_at,refresh_token,token_expires_at,token_scope) VALUES(?,?,?,?,?,?,?)
   ON CONFLICT(user_id) DO UPDATE SET gusio_user_id=excluded.gusio_user_id,access_token=excluded.access_token,connected_at=excluded.connected_at,refresh_token=excluded.refresh_token,token_expires_at=excluded.token_expires_at,token_scope=excluded.token_scope`)
   .run(req.user.id,String(profile.sub||profile.id||''),encryptGusioToken(String(tokenData.access_token)),new Date().toISOString(),tokenData.refresh_token?encryptGusioToken(String(tokenData.refresh_token)):'',Date.now()+Math.max(0,Number(tokenData.expires_in)||0)*1000,String(tokenData.scope||'').slice(0,500));
  res.redirect('/?gusio=connected');
 }catch(e){res.redirect('/?gusio=error')}
});
app.post('/api/gusio/disconnect',requireAuth,(req,res)=>{db.prepare('DELETE FROM gusio_connections WHERE user_id=?').run(req.user.id);res.json({ok:true})});

// Persistent guided-cooking sessions. Steps are educational prompts; hot appliances and sharp tools require adult supervision.
function parseCookingSteps(instructions){
 const raw=String(instructions||'').replace(/\r/g,'').trim();
 let parts=raw.split(/\n+/).map(x=>x.trim()).filter(Boolean);
 if(parts.length<=1)parts=raw.split(/(?<=[.!?])\s+(?=\d+[.)]\s)/).map(x=>x.trim()).filter(Boolean);
 return parts.slice(0,30).map(x=>x.replace(/^\d+[.)]\s*/,''));
}
app.get('/api/cooking/sessions',requireAuth,(req,res)=>{
 const rows=db.prepare(`SELECT cs.*,r.title AS recipe_title,r.image_path AS recipe_image FROM cooking_sessions cs JOIN recipes r ON r.id=cs.recipe_id WHERE cs.user_id=? ORDER BY CASE cs.status WHEN 'active' THEN 0 ELSE 1 END,cs.updated_at DESC LIMIT 30`).all(req.user.id);
 res.json({sessions:rows.map(x=>({...x,completed:(()=>{try{return JSON.parse(x.completed_json||'[]')}catch{return[]}})()}))});
});
app.post('/api/cooking/sessions',requireAuth,(req,res)=>{
 const id=Number(req.body?.recipeId),recipe=db.prepare("SELECT id,title,instructions,ingredients,minutes,servings,image_path FROM recipes WHERE id=? AND (source='system' OR user_id=?)").get(id,req.user.id);
 if(!recipe)return res.status(404).json({error:'Recipe not found.'});
 let row=db.prepare("SELECT * FROM cooking_sessions WHERE user_id=? AND recipe_id=? AND status='active' ORDER BY updated_at DESC LIMIT 1").get(req.user.id,id);
 if(!row){const now=new Date().toISOString(),r=db.prepare("INSERT INTO cooking_sessions(user_id,recipe_id,current_step,completed_json,status,started_at,updated_at) VALUES(?,?,0,'[]','active',?,?)").run(req.user.id,id,now,now);row=db.prepare('SELECT * FROM cooking_sessions WHERE id=?').get(Number(r.lastInsertRowid));}
 res.json({session:{id:row.id,recipeId:id,currentStep:row.current_step,completed:JSON.parse(row.completed_json||'[]'),status:row.status,startedAt:row.started_at},recipe:{id:recipe.id,title:recipe.title,steps:parseCookingSteps(recipe.instructions),ingredients:JSON.parse(recipe.ingredients||'[]'),minutes:recipe.minutes,servings:recipe.servings,imagePath:recipe.image_path||''},safety:'This is a guided learning checklist. Ask an adult to supervise knives, hot pans and ovens.'});
});
app.put('/api/cooking/sessions/:id/step',requireAuth,(req,res)=>{
 const id=Number(req.params.id),stepIndex=Number(req.body?.stepIndex),done=!!req.body?.done,row=db.prepare("SELECT cs.*,r.instructions FROM cooking_sessions cs JOIN recipes r ON r.id=cs.recipe_id WHERE cs.id=? AND cs.user_id=?").get(id,req.user.id);
 if(!row||row.status!=='active')return res.status(404).json({error:'Active cooking session not found.'});
 const steps=parseCookingSteps(row.instructions);if(!Number.isInteger(stepIndex)||stepIndex<0||stepIndex>=steps.length)return res.status(400).json({error:'Invalid cooking step.'});
 let completed=[];try{completed=JSON.parse(row.completed_json||'[]')}catch{};const set=new Set(completed.map(Number));if(done)set.add(stepIndex);else set.delete(stepIndex);completed=[...set].sort((a,b)=>a-b);
 const currentStep=completed.length?Math.min(steps.length,Math.max(...completed)+1):0,finished=completed.length===steps.length,now=new Date().toISOString();
 db.prepare("UPDATE cooking_sessions SET current_step=?,completed_json=?,status=?,updated_at=?,completed_at=? WHERE id=? AND user_id=?").run(currentStep,JSON.stringify(completed),finished?'completed':'active',now,finished?now:'',id,req.user.id);
 if(finished)awardPoints(req.user.id,40,'Completed a guided cooking session');
 res.json({ok:true,completed,currentStep,stepsTotal:steps.length,finished,xpAwarded:finished?40:0});
});

// Food Plan 3.5: server-scored cooking and planning Academy quizzes.
const academyQuizzes = [
 {id:'hygiene',title:'Food hygiene basics',description:'Clean preparation and preventing cross-contamination.',questions:[
  {q:'When should you wash your hands while preparing food?',options:['Only after cooking','Before handling food and after touching raw food','Only when they look dirty'],answer:1},
  {q:'Where should sealed raw meat be stored in a fridge?',options:['On the lowest shelf, below ready-to-eat food','Above uncovered fruit','In the fridge door'],answer:0},
  {q:'What should you do with a board used for raw meat?',options:['Wipe it with a dry cloth','Use it for salad straight away','Wash and sanitise it before another use'],answer:2},
  {q:'What is the safest choice if you are unsure whether leftovers were stored correctly?',options:['Taste a little','Ask an adult and follow food-safety guidance; do not taste-test','Reheat them many times'],answer:1}
 ]},
 {id:'allergens',title:'Allergen awareness',description:'Labels, ingredient changes and avoiding cross-contact.',questions:[
  {q:'What should you check before serving packaged food to someone with an allergy?',options:['Only the front of the package','The full ingredient and allergen label every time','The colour of the package'],answer:1},
  {q:'A recipe says “may contain nuts”. What should you do for a person with a nut allergy?',options:['Ignore it if nuts are not listed as an ingredient','Remove visible nuts','Do not assume it is safe; check with the person and follow their allergy plan'],answer:2},
  {q:'How can cross-contact happen?',options:['Using the same unclean utensil for different foods','Putting food on a clean plate','Reading a label'],answer:0},
  {q:'A product recipe or package has changed. What is the right action?',options:['Use the old allergen information','Check the current package label again','Assume the allergens are unchanged'],answer:1}
 ]},
 {id:'storage',title:'Smart food storage',description:'Dates, chilling and safe leftover habits.',questions:[
  {q:'What does a “use by” date mainly relate to?',options:['Food safety','The package design','The best price'],answer:0},
  {q:'What is a sensible way to store leftovers?',options:['Leave them out overnight','Cool and refrigerate promptly in a covered container, following local guidance','Store them beside cleaning products'],answer:1},
  {q:'What should you do if a food label gives specific storage instructions?',options:['Follow the instructions on the label','Ignore them after opening','Store everything at room temperature'],answer:0},
  {q:'Which method is safest for checking whether food is safe?',options:['Taste a small amount','Smell it only','Follow dates, storage instructions and trusted food-safety advice'],answer:2}
 ]},
 {id:'budget',title:'Meal planning & budget',description:'Plan ahead and compare like-for-like prices.',questions:[
  {q:'What is the fairest way to compare two different package sizes?',options:['Compare the package colours','Compare unit prices using the same measurement','Choose the larger package automatically'],answer:1},
  {q:'Why check your pantry before making a shopping list?',options:['To avoid buying items you already have','To make the list longer','To ignore expiry dates'],answer:0},
  {q:'A flyer offer has expired. What should the app show?',options:['Keep showing it as a current offer','Hide it from current offers or clearly label it expired','Change the price itself'],answer:1},
  {q:'What helps keep a meal plan within a budget?',options:['Plan meals around available ingredients and a spending limit','Shop without a list','Assume every store has the same price'],answer:0}
 ]}
];
app.get('/api/academy/quizzes',requireAuth,(req,res)=>{
 const progress=db.prepare('SELECT quiz_id,best_score,attempts,completed_at,reward_claimed FROM academy_quiz_progress WHERE user_id=?').all(req.user.id);
 const byId=new Map(progress.map(row=>[row.quiz_id,row]));
 res.json({passMark:75,quizzes:academyQuizzes.map(quiz=>({id:quiz.id,title:quiz.title,description:quiz.description,questions:quiz.questions.map(({q,options})=>({q,options})) ,progress:byId.get(quiz.id)?{bestScore:byId.get(quiz.id).best_score,attempts:byId.get(quiz.id).attempts,passed:byId.get(quiz.id).best_score>=75,completedAt:byId.get(quiz.id).completed_at,rewardClaimed:!!byId.get(quiz.id).reward_claimed}:{bestScore:0,attempts:0,passed:false,completedAt:'',rewardClaimed:false}}))});
});
app.post('/api/academy/quizzes/:id/attempt',requireAuth,(req,res)=>{
 const quiz=academyQuizzes.find(item=>item.id===String(req.params.id));
 if(!quiz)return res.status(404).json({error:'Academy quiz not found.'});
 const answers=req.body?.answers;
 if(!Array.isArray(answers)||answers.length!==quiz.questions.length||answers.some((value,index)=>!Number.isInteger(value)||value<0||value>=quiz.questions[index].options.length))return res.status(400).json({error:'Submit one valid answer for each question.'});
 const correct=answers.reduce((count,value,index)=>count+(value===quiz.questions[index].answer?1:0),0),score=Math.round(correct/quiz.questions.length*100),passed=score>=75,now=new Date().toISOString();
 try{
  db.exec('BEGIN IMMEDIATE');
  db.prepare('INSERT OR IGNORE INTO academy_quiz_progress(user_id,quiz_id,best_score,attempts,completed_at,reward_claimed,updated_at) VALUES(?,?,0,0,\'\',0,?)').run(req.user.id,quiz.id,now);
  const previous=db.prepare('SELECT best_score,attempts,completed_at,reward_claimed FROM academy_quiz_progress WHERE user_id=? AND quiz_id=?').get(req.user.id,quiz.id);
  const reward=passed&&!previous.reward_claimed?20:0;
  db.prepare('UPDATE academy_quiz_progress SET best_score=?,attempts=?,completed_at=?,reward_claimed=?,updated_at=? WHERE user_id=? AND quiz_id=?')
   .run(Math.max(previous.best_score,score),previous.attempts+1,passed?now:(previous.completed_at||''),previous.reward_claimed||reward?1:0,now,req.user.id,quiz.id);
  if(reward)awardPoints(req.user.id,reward,`Academy quiz: ${quiz.title}`);
  db.exec('COMMIT');
  const updated=db.prepare('SELECT best_score,attempts,completed_at,reward_claimed FROM academy_quiz_progress WHERE user_id=? AND quiz_id=?').get(req.user.id,quiz.id);
  res.json({ok:true,quizId:quiz.id,correct,total:quiz.questions.length,score,passed,xpAwarded:reward,progress:{bestScore:updated.best_score,attempts:updated.attempts,passed:updated.best_score>=75,completedAt:updated.completed_at,rewardClaimed:!!updated.reward_claimed},message:passed?'Quiz passed.':'Not passed yet. Review the lesson and try again.'});
 }catch(error){try{db.exec('ROLLBACK')}catch{};console.error('Academy quiz attempt failed:',error);res.status(500).json({error:'Quiz result could not be saved.'});}
});

// Ingredient suggestions are cooking ideas only. They are never a guarantee of allergy safety.
const ingredientSubstitutions = [
 {ingredient:'milk',aliases:['cow milk','whole milk'],suggestions:[{name:'Unsweetened oat drink',ratio:'1:1',note:'Works in many pancakes, sauces and baking recipes.'},{name:'Unsweetened soy drink',ratio:'1:1',note:'Can work in savoury dishes; check the soy allergen label.'}]},
 {ingredient:'butter',aliases:['unsalted butter'],suggestions:[{name:'Neutral vegetable oil',ratio:'about ¾ as much oil',note:'Often suitable for muffins and some cakes; texture may change.'},{name:'Olive oil',ratio:'about ¾ as much oil',note:'Best in savoury cooking and some breads.'}]},
 {ingredient:'egg',aliases:['eggs'],suggestions:[{name:'Ground flaxseed mixed with water',ratio:'1 tbsp flax + 3 tbsp water per egg',note:'Useful as a binder in some baking; not suitable for every recipe.'},{name:'Mashed banana',ratio:'about ¼ cup per egg',note:'Adds sweetness and banana flavour to baked goods.'}]},
 {ingredient:'plain yoghurt',aliases:['yogurt','greek yoghurt','greek yogurt'],suggestions:[{name:'Unsweetened soy yoghurt',ratio:'1:1',note:'Check the allergen statement and choose plain, unsweetened type.'},{name:'Sour cream',ratio:'1:1',note:'Dairy-based; not suitable for milk allergy.'}]},
 {ingredient:'cream',aliases:['cooking cream','heavy cream'],suggestions:[{name:'Unsweetened oat cooking cream',ratio:'1:1',note:'Suitable for some sauces; flavour and thickness vary.'},{name:'Blended soft tofu',ratio:'1:1 by volume',note:'Can thicken savoury sauces; contains soy.'}]},
 {ingredient:'wheat flour',aliases:['plain flour','all-purpose flour'],suggestions:[{name:'Certified gluten-free flour blend',ratio:'follow the blend label',note:'Check that the blend is suitable for the recipe and is not cross-contaminated.'},{name:'Oat flour',ratio:'start with 1:1 by weight',note:'Texture differs; use certified gluten-free oats where required.'}]},
 {ingredient:'rice',aliases:['white rice','brown rice'],suggestions:[{name:'Quinoa',ratio:'1:1 dry volume, adjust liquid',note:'Different cooking time; rinse and follow its package directions.'},{name:'Bulgur',ratio:'1:1 dry volume',note:'Contains wheat, so it is not gluten-free.'}]},
 {ingredient:'chicken',aliases:['chicken breast','chicken thighs'],suggestions:[{name:'Firm tofu',ratio:'similar weight',note:'Plant-based option; contains soy and needs its own cooking time.'},{name:'Chickpeas',ratio:'similar drained weight',note:'Useful in curries and bowls; check the recipe seasoning.'}]},
 {ingredient:'cheddar',aliases:['cheddar cheese'],suggestions:[{name:'Mature vegan-style block',ratio:'similar amount',note:'Check ingredients and allergen statements; products vary.'},{name:'Mozzarella',ratio:'similar amount',note:'Dairy-based and melts differently.'}]},
 {ingredient:'soy sauce',aliases:['soya sauce'],suggestions:[{name:'Coconut aminos',ratio:'1:1',note:'Flavour is usually milder and sweeter; check the label.'},{name:'Gluten-free tamari',ratio:'1:1',note:'May still contain soy; check the allergen label.'}]},
 {ingredient:'lemon',aliases:['lemon juice'],suggestions:[{name:'Lime juice',ratio:'1:1',note:'Similar acidity with a slightly different flavour.'},{name:'Mild vinegar',ratio:'use less, then taste',note:'Adds acidity but not citrus flavour.'}]},
 {ingredient:'parsley',aliases:['fresh parsley'],suggestions:[{name:'Fresh coriander',ratio:'1:1',note:'Strong flavour difference; best in salads and some savoury dishes.'},{name:'Chives',ratio:'1:1',note:'Milder, onion-like flavour.'}]}
];
app.get('/api/recipes/substitutions',requireAuth,(req,res)=>{
 const query=String(req.query.ingredient||'').trim().toLowerCase().slice(0,80);
 if(query.length<2)return res.status(400).json({error:'Enter at least two characters for an ingredient.'});
 const result=ingredientSubstitutions.filter(item=>item.ingredient.includes(query)||query.includes(item.ingredient)||item.aliases.some(alias=>alias.includes(query)||query.includes(alias))).slice(0,5);
 res.json({query,results:result,note:'These are recipe suggestions, not allergy-safe guarantees. For allergies, check every package label, cross-contact warnings and the person’s allergy plan; do not rely on substitutions alone.'});
});

app.get('/api/recipes/:id/offers',requireAuth,(req,res)=>{
 const id=Number(req.params.id),recipe=db.prepare("SELECT id,title,ingredients FROM recipes WHERE id=? AND (source='system' OR user_id=?)").get(id,req.user.id);
 if(!Number.isInteger(id)||!recipe)return res.status(404).json({error:'Recipe not found.'});
 let ingredients=[];try{ingredients=JSON.parse(recipe.ingredients||'[]')}catch{}
 const today=copenhagenDate();
 const storeNames=new Map((priceCatalog.stores||[]).map(store=>[store.id,store.name]));
 const imported=db.prepare('SELECT store_id AS storeId,display,product,price,unit,valid_from AS validFrom,valid_until AS validUntil,source_name AS sourceName,source_url AS sourceUrl,checked_at AS checkedAt FROM price_imports WHERE valid_from<=? AND valid_until>=?').all(today,today);
 const base=(priceCatalog.offers||[]).filter(o=>o.validFrom<=today&&o.validUntil>=today);
 const normalize=value=>String(value||'').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
 const offers=[...base,...imported];
 const matches=[];
 for(const ingredient of ingredients){
  const name=String(ingredient.name||'').trim();if(!name)continue;
  const words=normalize(name).split(' ').filter(word=>word.length>=4&&!['fresh','large','small','chopped','cooked','plain','frozen','organic'].includes(word));
  for(const offer of offers){const searchable=normalize(`${offer.display||''} ${offer.product||''} ${offer.category||''}`);if(words.some(word=>searchable.includes(word)))matches.push({...offer,storeName:storeNames.get(offer.storeId)||offer.storeId,matchedIngredient:name,price:Number(offer.price)});}
 }
 const unique=[...new Map(matches.map(item=>[`${item.storeId}|${item.display}|${item.validFrom}|${item.sourceUrl}`,item])).values()].slice(0,40);
 res.json({recipe:{id:recipe.id,title:recipe.title},today,offers:unique,note:'Matches are based on ingredient-name text, not full recipe quantities. Prices are package prices from dated flyer/import records, not cost per serving or confirmation of branch stock.'});
});

// Food Plan v2.0: points, persistent shopping checks, budget and private AI assistant.
function getDailyMissions(userId){
 const day=copenhagenDate();
 const count=(sql,...args)=>Number(db.prepare(sql).get(...args)?.n||0);
 const definitions=[
  {id:'plan-one',title:'Plan a meal for today',description:'Add at least one meal to today’s calendar.',target:1,reward:10,progress:count('SELECT COUNT(*) n FROM plans WHERE user_id=? AND plan_date=?',userId,day)},
  {id:'pantry-two',title:'Check your pantry',description:'Add two pantry products today.',target:2,reward:10,progress:count("SELECT COUNT(*) n FROM pantry_items WHERE user_id=? AND substr(created_at,1,10)=?",userId,day)},
  {id:'recipe-one',title:'Create a recipe',description:'Save one personal recipe today.',target:1,reward:15,progress:count("SELECT COUNT(*) n FROM recipes WHERE user_id=? AND source='custom' AND substr(created_at,1,10)=?",userId,day)},
  {id:'shopping-two',title:'Prepare your shopping list',description:'Add two products to your personal shopping list today.',target:2,reward:10,progress:count("SELECT COUNT(*) n FROM shopping_items WHERE user_id=? AND substr(created_at,1,10)=?",userId,day)}
 ];
 return definitions.map(m=>({...m,completed:m.progress>=m.target,claimed:!!db.prepare('SELECT 1 FROM daily_mission_claims WHERE user_id=? AND mission_date=? AND mission_key=?').get(userId,day,m.id),date:day}));
}
app.get('/api/points',requireAuth,(req,res)=>{
 db.prepare('INSERT OR IGNORE INTO points_wallets(user_id,points) VALUES(?,0)').run(req.user.id);
 const wallet=db.prepare('SELECT points FROM points_wallets WHERE user_id=?').get(req.user.id);
 const events=db.prepare('SELECT amount,reason,created_at FROM points_events WHERE user_id=? ORDER BY id DESC LIMIT 20').all(req.user.id);
 const points=wallet.points;
 const recipeCount=db.prepare("SELECT COUNT(*) AS n FROM recipes WHERE user_id=? AND source='custom'").get(req.user.id).n;
 const planCount=db.prepare('SELECT COUNT(*) AS n FROM plans WHERE user_id=?').get(req.user.id).n;
 const pantryCount=db.prepare('SELECT COUNT(*) AS n FROM pantry_items WHERE user_id=?').get(req.user.id).n;
 const expenseCount=db.prepare('SELECT COUNT(*) AS n FROM expenses WHERE user_id=?').get(req.user.id).n;
 const shoppingCount=db.prepare('SELECT COUNT(*) AS n FROM shopping_items WHERE user_id=?').get(req.user.id).n;
 const family=familyMembership(req.user.id);let familyData={completedLessons:[],tasks:[]};try{if(family){const row=db.prepare('SELECT data_json FROM family_group_state WHERE group_id=?').get(family.id);if(row)familyData=JSON.parse(row.data_json)}}catch{}
 const lessonCount=familyData.completedLessons?.length||0,missionCount=(familyData.tasks||[]).filter(t=>t.done).length;
 const achievements=[
  {id:'first-recipe',title:'First recipe',description:'Save your first personal recipe',unlocked:recipeCount>=1},
  {id:'recipe-five',title:'Recipe creator',description:'Save five personal recipes',unlocked:recipeCount>=5},
  {id:'planner-5',title:'Meal planner',description:'Plan five meals',unlocked:planCount>=5},
  {id:'meal-master',title:'Meal master',description:'Plan twenty meals',unlocked:planCount>=20},
  {id:'points-100',title:'Point collector',description:'Earn 100 Points',unlocked:points>=100},
  {id:'pantry-10',title:'Pantry keeper',description:'Track ten pantry ingredients',unlocked:pantryCount>=10},
  {id:'family-lessons',title:'Kitchen learner',description:'Complete three family kitchen lessons',unlocked:lessonCount>=3},
  {id:'all-lessons',title:'Kitchen academy graduate',description:'Complete all seven kitchen lessons',unlocked:lessonCount>=7},
  {id:'budget-5',title:'Budget tracker',description:'Record five shopping expenses',unlocked:expenseCount>=5},
  {id:'shopping-20',title:'Shopping organiser',description:'Add twenty products to your shopping list',unlocked:shoppingCount>=20},
  {id:'family-missions',title:'Team player',description:'Complete five family cooking missions',unlocked:missionCount>=5}
 ];
 const skills=[
  {id:'planning',title:'Meal planning',count:planCount,target:10},
  {id:'recipes',title:'Recipe creation',count:recipeCount,target:5},
  {id:'kitchen',title:'Kitchen lessons',count:lessonCount,target:7},
  {id:'shopping',title:'Shopping organisation',count:shoppingCount,target:20},
  {id:'budget',title:'Budget tracking',count:expenseCount,target:10}
 ].map(x=>({...x,progress:Math.min(100,Math.round(x.count/x.target*100)),level:Math.min(5,Math.floor(x.count/x.target)+1)}));
 res.json({points,xp:points,level:Math.floor(points/100)+1,stars:Math.floor(points/100),progress:points%100,achievements,skills,dailyMissions:getDailyMissions(req.user.id),events});
});
app.post('/api/points/missions/:id/claim',requireAuth,(req,res)=>{
 const mission=getDailyMissions(req.user.id).find(x=>x.id===String(req.params.id));
 if(!mission)return res.status(404).json({error:'Daily mission not found.'});
 if(mission.claimed)return res.status(409).json({error:'This daily mission was already claimed.'});
 if(!mission.completed)return res.status(400).json({error:'Complete the mission before claiming its reward.'});
 try{db.exec('BEGIN');const claimed=db.prepare('INSERT OR IGNORE INTO daily_mission_claims(user_id,mission_date,mission_key,claimed_at) VALUES(?,?,?,?)').run(req.user.id,mission.date,mission.id,new Date().toISOString());
  if(!claimed.changes){db.exec('ROLLBACK');return res.status(409).json({error:'This daily mission was already claimed.'})}
  awardPoints(req.user.id,mission.reward,`Daily mission: ${mission.title}`);db.exec('COMMIT');
 }catch(error){try{db.exec('ROLLBACK')}catch{};throw error}
 res.json({ok:true,reward:mission.reward,mission:mission.title});
});
app.post('/api/points/daily',requireAuth,(req,res)=>{
 const day=copenhagenDate();
 try{db.exec('BEGIN');const claimed=db.prepare("INSERT OR IGNORE INTO daily_mission_claims(user_id,mission_date,mission_key,claimed_at) VALUES(?,?,?,?)").run(req.user.id,day,'checkin',new Date().toISOString());
  if(!claimed.changes){db.exec('ROLLBACK');return res.json({claimed:false,message:'Daily XP check-in already claimed today.'})}
  awardPoints(req.user.id,5,'Daily check-in');db.exec('COMMIT');
 }catch(error){try{db.exec('ROLLBACK')}catch{};throw error}
 res.json({claimed:true,points:5});
});
app.get('/api/shopping/checks',requireAuth,(req,res)=>{
 res.json({checks:db.prepare('SELECT item_key,checked FROM shopping_checks WHERE user_id=?').all(req.user.id)});
});
app.put('/api/shopping/checks/:key',requireAuth,(req,res)=>{
 const key=String(req.params.key||'').slice(0,180);
 if(!key)return res.status(400).json({error:'Invalid item.'});
 db.prepare(`INSERT INTO shopping_checks(user_id,item_key,checked,updated_at) VALUES(?,?,?,?)
 ON CONFLICT(user_id,item_key) DO UPDATE SET checked=excluded.checked,updated_at=excluded.updated_at`)
 .run(req.user.id,key,req.body?.checked?1:0,new Date().toISOString());
 res.json({ok:true});
});
app.get('/api/shopping/items',requireAuth,(req,res)=>{
 const items=db.prepare('SELECT id,name,quantity,category,checked,source,created_at,updated_at FROM shopping_items WHERE user_id=? ORDER BY checked,category,name').all(req.user.id);
 res.json({items});
});
function shoppingCategory(name){
 const n=String(name).toLowerCase();
 if(/apple|banana|berry|tomato|potato|carrot|onion|lettuce|spinach|pepper|broccoli|cucumber|courgette|vegetable|fruit/.test(n))return 'Fruit & vegetables';
 if(/milk|cheese|yoghurt|yogurt|cream|butter|feta/.test(n))return 'Dairy';
 if(/chicken|beef|pork|salmon|fish|tuna|meat/.test(n))return 'Meat & fish';
 if(/bread|wrap|tortilla|flour|pasta|rice|oat|couscous/.test(n))return 'Bakery & grains';
 if(/frozen/.test(n))return 'Frozen';return 'Pantry';
}
app.post('/api/shopping/items',requireAuth,(req,res)=>{
 const name=String(req.body?.name||'').trim().slice(0,100),quantity=String(req.body?.quantity||'').trim().slice(0,100),category=String(req.body?.category||shoppingCategory(name)).slice(0,50);
 if(!name)return res.status(400).json({error:'Enter an item name.'});const now=new Date().toISOString();
 const result=db.prepare('INSERT INTO shopping_items(user_id,name,quantity,category,checked,source,created_at,updated_at) VALUES(?,?,?,?,0,?,?,?)').run(req.user.id,name,quantity,category,'manual',now,now);
 res.json({id:Number(result.lastInsertRowid)});
});
app.put('/api/shopping/items/:id',requireAuth,(req,res)=>{
 const id=Number(req.params.id),current=db.prepare('SELECT * FROM shopping_items WHERE id=? AND user_id=?').get(id,req.user.id);
 if(!current)return res.status(404).json({error:'Shopping item not found.'});
 const checked=req.body?.checked===undefined?current.checked:(req.body.checked?1:0),quantity=req.body?.quantity===undefined?current.quantity:String(req.body.quantity).slice(0,100),category=req.body?.category===undefined?current.category:String(req.body.category).slice(0,50);
 db.prepare('UPDATE shopping_items SET checked=?,quantity=?,category=?,updated_at=? WHERE id=? AND user_id=?').run(checked,quantity,category,new Date().toISOString(),id,req.user.id);res.json({ok:true});
});
app.delete('/api/shopping/items/:id',requireAuth,(req,res)=>{const r=db.prepare('DELETE FROM shopping_items WHERE id=? AND user_id=?').run(Number(req.params.id),req.user.id);if(!r.changes)return res.status(404).json({error:'Shopping item not found.'});res.json({ok:true});});
app.post('/api/shopping/generate',requireAuth,(req,res)=>{
 const planned=db.prepare(`SELECT r.ingredients FROM plans p JOIN recipes r ON r.id=p.recipe_id WHERE p.user_id=? ORDER BY p.plan_date`).all(req.user.id);
 const pantry=new Set(db.prepare('SELECT lower(name) AS name FROM pantry_items WHERE user_id=?').all(req.user.id).map(x=>x.name));
 const merged=new Map();for(const row of planned){let ingredients=[];try{ingredients=JSON.parse(row.ingredients)}catch{}for(const item of ingredients){const name=String(item.name||'').trim(),key=name.toLowerCase();if(!name||pantry.has(key))continue;if(!merged.has(key))merged.set(key,{name,qty:[]});if(item.qty)merged.get(key).qty.push(String(item.qty));}}
 db.prepare("DELETE FROM shopping_items WHERE user_id=? AND source='plan'").run(req.user.id);
 const now=new Date().toISOString(),insert=db.prepare('INSERT INTO shopping_items(user_id,name,quantity,category,checked,source,created_at,updated_at) VALUES(?,?,?,?,0,?,?,?)');let count=0;
 for(const item of merged.values()){insert.run(req.user.id,item.name,[...new Set(item.qty)].join(' + '),shoppingCategory(item.name),'plan',now,now);count++;}
 res.json({ok:true,created:count,skippedPantry:pantry.size});
});
// Family shopping is shared across all invited members of one household.
app.get('/api/family/shopping',requireAuth,(req,res)=>{
 const group=ensureFamily(req.user);if(!group)return res.status(404).json({error:'Join a family space first.'});
 const items=db.prepare(`SELECT i.id,i.added_by,i.checked_by,i.name,i.quantity,i.category,i.checked,i.source,i.created_at,i.updated_at,u.name AS added_by_name,cu.name AS checked_by_name
  FROM family_shopping_items i JOIN users u ON u.id=i.added_by LEFT JOIN users cu ON cu.id=i.checked_by
  WHERE i.group_id=? ORDER BY i.checked,i.category,i.name`).all(group.id);
 res.json({items});
});
app.post('/api/family/shopping',requireAuth,(req,res)=>{
 const group=ensureFamily(req.user);if(!group)return res.status(404).json({error:'Join a family space first.'});
 const name=String(req.body?.name||'').trim().slice(0,100),quantity=String(req.body?.quantity||'').trim().slice(0,100),category=String(req.body?.category||shoppingCategory(name)).trim().slice(0,50);
 if(!name)return res.status(400).json({error:'Enter an item name.'});const now=new Date().toISOString();
 const result=db.prepare('INSERT INTO family_shopping_items(group_id,added_by,name,quantity,category,checked,source,created_at,updated_at) VALUES(?,?,?,?,?,0,?,?,?)').run(group.id,req.user.id,name,quantity,category,'manual',now,now);
 broadcastFamily(group.id,'family-updated',req.user.id);notifyFamilyMembers(group.id,req.user.id,'Shopping list updated',`${req.user.name} added an item to the shared list.`);res.json({id:Number(result.lastInsertRowid)});
});
app.put('/api/family/shopping/:id',requireAuth,(req,res)=>{
 const group=ensureFamily(req.user);if(!group)return res.status(404).json({error:'Join a family space first.'});
 const id=Number(req.params.id),item=db.prepare('SELECT * FROM family_shopping_items WHERE id=? AND group_id=?').get(id,group.id);
 if(!Number.isInteger(id)||!item)return res.status(404).json({error:'Family shopping item not found.'});
 const checked=req.body?.checked===undefined?item.checked:(req.body.checked?1:0),quantity=req.body?.quantity===undefined?item.quantity:String(req.body.quantity).trim().slice(0,100),category=req.body?.category===undefined?item.category:String(req.body.category).trim().slice(0,50);
 db.prepare('UPDATE family_shopping_items SET checked=?,checked_by=?,quantity=?,category=?,updated_at=? WHERE id=? AND group_id=?').run(checked,checked?req.user.id:null,quantity,category,new Date().toISOString(),id,group.id);
 broadcastFamily(group.id,'family-updated',req.user.id);if(checked!==item.checked)notifyFamilyMembers(group.id,req.user.id,'Shopping item checked',`${req.user.name} updated ${item.name} on the shared list.`);res.json({ok:true});
});
app.delete('/api/family/shopping/:id',requireAuth,(req,res)=>{
 const group=ensureFamily(req.user);if(!group)return res.status(404).json({error:'Join a family space first.'});
 const result=db.prepare('DELETE FROM family_shopping_items WHERE id=? AND group_id=?').run(Number(req.params.id),group.id);
 if(!result.changes)return res.status(404).json({error:'Family shopping item not found.'});broadcastFamily(group.id,'family-updated',req.user.id);notifyFamilyMembers(group.id,req.user.id,'Shopping list updated',`${req.user.name} removed an item from the shared list.`);res.json({ok:true});
});
app.post('/api/family/shopping/generate',requireAuth,(req,res)=>{
 const group=ensureFamily(req.user);if(!group)return res.status(404).json({error:'Join a family space first.'});
 const planned=db.prepare(`SELECT r.ingredients FROM family_meals m JOIN recipes r ON r.id=m.recipe_id WHERE m.group_id=? ORDER BY m.meal_date`).all(group.id);
 const merged=new Map();for(const row of planned){let ingredients=[];try{ingredients=JSON.parse(row.ingredients)}catch{}for(const item of ingredients){const name=String(item.name||'').trim(),key=name.toLowerCase();if(!name)continue;if(!merged.has(key))merged.set(key,{name,qty:[]});if(item.qty)merged.get(key).qty.push(String(item.qty));}}
 db.prepare("DELETE FROM family_shopping_items WHERE group_id=? AND source='plan'").run(group.id);
 const now=new Date().toISOString(),insert=db.prepare('INSERT INTO family_shopping_items(group_id,added_by,name,quantity,category,checked,source,created_at,updated_at) VALUES(?,?,?,?,?,0,?,?,?)');let count=0;
 for(const item of merged.values()){insert.run(group.id,req.user.id,item.name,[...new Set(item.qty)].join(' + '),shoppingCategory(item.name),'plan',now,now);count++;}
 res.json({ok:true,created:count,note:'Review the shared household pantry before shopping.'});
});

app.post('/api/family/backup/restore',requireAuth,(req,res)=>{
 const group=ensureFamily(req.user);if(!group)return res.status(404).json({error:'Join a family space first.'});
 if(group.owner_user_id!==req.user.id)return res.status(403).json({error:'Only the family owner can restore shared family data.'});
 const b=req.body;if(!b||b.format!=='FoodPlanFamilyBackup'||![1,2].includes(b.version)||!b.state||!Array.isArray(b.state.tasks))return res.status(400).json({error:'This is not a supported family backup.'});
 if((b.version===2&&(!Array.isArray(b.meals)||!Array.isArray(b.shopping)))||b.meals?.length>2000||b.shopping?.length>3000)return res.status(413).json({error:'The family backup contains too many or invalid records.'});
 const state=cleanFamilyState(b.state);if(!state)return res.status(400).json({error:'Invalid family state.'});
 const memberIds=new Set(db.prepare('SELECT user_id FROM family_group_members WHERE group_id=?').all(group.id).map(x=>Number(x.user_id)));
 state.rewardClaims=(state.rewardClaims||[]).filter(x=>memberIds.has(Number(x.userId))&&(state.rewards||[]).some(r=>r.id===x.rewardId));
 try{db.exec('BEGIN');
  db.prepare('INSERT INTO family_group_state(group_id,data_json,updated_at) VALUES(?,?,?) ON CONFLICT(group_id) DO UPDATE SET data_json=excluded.data_json,updated_at=excluded.updated_at').run(group.id,JSON.stringify(state),new Date().toISOString());
  if(b.version===2){
   db.prepare('DELETE FROM family_meals WHERE group_id=?').run(group.id);db.prepare('DELETE FROM family_shopping_items WHERE group_id=?').run(group.id);
   for(const m of b.meals){const date=String(m.meal_date||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!['Breakfast','Lunch','Dinner','Snack'].includes(m.meal_type))continue;let recipeId=null;const candidate=Number(m.recipe_id);if(Number.isInteger(candidate)&&candidate>0){const owned=db.prepare("SELECT r.id FROM recipes r LEFT JOIN family_group_members fm ON fm.user_id=r.user_id AND fm.group_id=? WHERE r.id=? AND (r.source='system' OR fm.user_id IS NOT NULL)").get(group.id,candidate);if(owned)recipeId=owned.id;}const author=memberIds.has(Number(m.added_by_user_id))?Number(m.added_by_user_id):req.user.id;const title=String(m.custom_title||m.recipe_title||'').trim().slice(0,120);if(!recipeId&&!title)continue;db.prepare('INSERT INTO family_meals(group_id,user_id,meal_date,meal_type,recipe_id,custom_title,created_at) VALUES(?,?,?,?,?,?,?)').run(group.id,author,date,m.meal_type,recipeId,recipeId?'':title,new Date().toISOString());}
   for(const item of b.shopping){const name=String(item.name||'').trim();if(!name)continue;const author=memberIds.has(Number(item.added_by))?Number(item.added_by):req.user.id,checked=!!item.checked,checkedBy=memberIds.has(Number(item.checked_by))?Number(item.checked_by):null;db.prepare('INSERT INTO family_shopping_items(group_id,added_by,name,quantity,category,checked,source,checked_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(group.id,author,name.slice(0,100),String(item.quantity||'').slice(0,100),String(item.category||'Other').slice(0,50),checked?1:0,['manual','plan'].includes(item.source)?item.source:'manual',checkedBy,new Date().toISOString(),new Date().toISOString());}
  }
  db.exec('COMMIT');res.json({ok:true,state,meals:b.version===2?b.meals.length:0,shopping:b.version===2?b.shopping.length:0});
 }catch(error){try{db.exec('ROLLBACK')}catch{};console.error('Family backup restore failed:',error);res.status(400).json({error:'Family backup could not be restored; previous family data was rolled back.'});}
});

app.get('/api/budget',requireAuth,(req,res)=>{
 const budget=db.prepare('SELECT weekly_limit FROM budgets WHERE user_id=?').get(req.user.id);
 const expenses=db.prepare('SELECT id,title,amount,spent_on,store FROM expenses WHERE user_id=? ORDER BY spent_on DESC,id DESC LIMIT 100').all(req.user.id);
 res.json({weeklyLimit:budget?.weekly_limit||0,expenses});
});
app.put('/api/budget',requireAuth,(req,res)=>{
 const limit=Number(req.body?.weeklyLimit);
 if(!Number.isFinite(limit)||limit<0||limit>100000)return res.status(400).json({error:'Enter a valid weekly budget.'});
 db.prepare(`INSERT INTO budgets(user_id,weekly_limit,updated_at) VALUES(?,?,?)
 ON CONFLICT(user_id) DO UPDATE SET weekly_limit=excluded.weekly_limit,updated_at=excluded.updated_at`)
 .run(req.user.id,limit,new Date().toISOString());res.json({ok:true});
});
app.post('/api/budget/expenses',requireAuth,(req,res)=>{
 const title=String(req.body?.title||'').trim(),amount=Number(req.body?.amount),spentOn=String(req.body?.spentOn||'').slice(0,10),store=String(req.body?.store||'').slice(0,60);
 if(!title||title.length>100||!Number.isFinite(amount)||amount<=0||amount>100000||!/^\d{4}-\d{2}-\d{2}$/.test(spentOn))return res.status(400).json({error:'Enter a title, valid amount and date.'});
 const r=db.prepare('INSERT INTO expenses(user_id,title,amount,spent_on,store,created_at) VALUES(?,?,?,?,?,?)').run(req.user.id,title,amount,spentOn,store,new Date().toISOString());
 awardPoints(req.user.id,2,'Recorded a shopping expense');res.json({id:Number(r.lastInsertRowid)});
});
app.delete('/api/budget/expenses/:id',requireAuth,(req,res)=>{
 db.prepare('DELETE FROM expenses WHERE id=? AND user_id=?').run(Number(req.params.id),req.user.id);res.json({ok:true});
});

// Food Plan 3.7: private receipt capture. Totals are entered by the user; no OCR is claimed.
const receiptMimeExtensions = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
function validReceiptFile(buffer,mime){
 if(mime==='image/jpeg')return buffer.length>3&&buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff;
 if(mime==='image/png')return buffer.length>8&&buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(mime==='image/webp')return buffer.length>12&&buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP';
 if(mime==='application/pdf')return buffer.length>5&&buffer.toString('ascii',0,5)==='%PDF-';
 return false;
}
app.get('/api/receipts',requireAuth,(req,res)=>{
 const receipts=db.prepare(`SELECT id,store,receipt_date AS receiptDate,total,currency,notes,file_name AS fileName,file_mime AS fileMime,created_at AS createdAt,CASE WHEN file_path<>'' THEN 1 ELSE 0 END AS hasAttachment FROM receipts WHERE user_id=? ORDER BY receipt_date DESC,id DESC LIMIT 200`).all(req.user.id);
 res.json({receipts,attachmentNote:'Receipt files are private and are not included in portable JSON backups. Export the original files separately if you need an archive.'});
});
app.post('/api/receipts',requireAuth,(req,res)=>{
 const store=String(req.body?.store||'').trim().slice(0,80),date=String(req.body?.receiptDate||'').slice(0,10),total=Number(req.body?.total),notes=String(req.body?.notes||'').trim().slice(0,500);
 if(!store||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(total)||total<=0||total>100000)return res.status(400).json({error:'Enter a store, receipt date and total between 0.01 and 100000 DKK.'});
 let savedPath='',fileName='',fileMime='';
 if(req.body?.fileBase64){
  fileMime=String(req.body.fileMime||'').toLowerCase();if(!receiptMimeExtensions[fileMime])return res.status(400).json({error:'Attach a JPEG, PNG, WebP image or PDF receipt.'});
  const encoded=String(req.body.fileBase64);if(encoded.length>4_200_000||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))return res.status(413).json({error:'Receipt attachment must be 3 MB or smaller.'});
  const bytes=Buffer.from(encoded,'base64');if(bytes.length>3*1024*1024||!validReceiptFile(bytes,fileMime))return res.status(400).json({error:'The uploaded file does not match its declared format, or is too large.'});
  const userDir=path.join(RECEIPT_DIR,String(req.user.id));fs.mkdirSync(userDir,{recursive:true});const generated=crypto.randomBytes(16).toString('hex')+'.'+receiptMimeExtensions[fileMime];savedPath=path.join(userDir,generated);fs.writeFileSync(savedPath,bytes,{flag:'wx'});fileName=String(req.body.fileName||'receipt').replace(/[^a-zA-Z0-9._ -]/g,'').slice(0,100)||'receipt';
 }
 const now=new Date().toISOString();let expenseId=null,receiptId=null;
 try{db.exec('BEGIN');const expense=db.prepare('INSERT INTO expenses(user_id,title,amount,spent_on,store,created_at) VALUES(?,?,?,?,?,?)').run(req.user.id,`Receipt - ${store}`,total,date,store,now);expenseId=Number(expense.lastInsertRowid);
  const receipt=db.prepare("INSERT INTO receipts(user_id,expense_id,store,receipt_date,total,currency,notes,file_name,file_mime,file_path,created_at) VALUES(?,?,?,?,?,'DKK',?,?,?,?,?)").run(req.user.id,expenseId,store,date,total,notes,fileName,fileMime,savedPath,now);receiptId=Number(receipt.lastInsertRowid);db.exec('COMMIT');
 }catch(error){try{db.exec('ROLLBACK')}catch{};if(savedPath){try{fs.unlinkSync(savedPath)}catch{}};console.error('Receipt save failed:',error);return res.status(500).json({error:'The receipt could not be saved.'})}
 awardPoints(req.user.id,2,'Saved a receipt');res.status(201).json({ok:true,id:receiptId,expenseId,hasAttachment:!!savedPath});
});
app.get('/api/receipts/:id/file',requireAuth,(req,res)=>{
 const item=db.prepare('SELECT file_path,file_name,file_mime FROM receipts WHERE id=? AND user_id=?').get(Number(req.params.id),req.user.id);
 if(!item||!item.file_path)return res.status(404).json({error:'Receipt attachment not found.'});
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Disposition',`inline; filename=\"${String(item.file_name||'receipt').replace(/[\"\\\r\n]/g,'_')}\"`);res.type(item.file_mime);res.sendFile(path.resolve(item.file_path));
});
app.delete('/api/receipts/:id',requireAuth,(req,res)=>{
 const id=Number(req.params.id),item=db.prepare('SELECT file_path,expense_id FROM receipts WHERE id=? AND user_id=?').get(id,req.user.id);if(!item)return res.status(404).json({error:'Receipt not found.'});
 db.exec('BEGIN');try{db.prepare('DELETE FROM receipts WHERE id=? AND user_id=?').run(id,req.user.id);if(item.expense_id)db.prepare('DELETE FROM expenses WHERE id=? AND user_id=?').run(item.expense_id,req.user.id);db.exec('COMMIT')}catch(error){try{db.exec('ROLLBACK')}catch{};throw error}
 if(item.file_path){try{fs.unlinkSync(item.file_path)}catch{}}res.json({ok:true});
});

// Food Plan v2.1: private pantry inventory with additive migration.
app.get('/api/pantry',requireAuth,(req,res)=>{
 const items=db.prepare('SELECT id,name,quantity,category,expires_on,notes,created_at,updated_at FROM pantry_items WHERE user_id=? ORDER BY CASE WHEN expires_on="" THEN 1 ELSE 0 END,expires_on,name').all(req.user.id);
 res.json({items});
});
app.post('/api/pantry',requireAuth,(req,res)=>{
 const name=String(req.body?.name||'').trim(), quantity=String(req.body?.quantity||'').trim().slice(0,60),
 category=String(req.body?.category||'Other').slice(0,40), expiresOn=String(req.body?.expiresOn||'').trim(),
 notes=String(req.body?.notes||'').trim().slice(0,300);
 if(!name||name.length>100)return res.status(400).json({error:'Enter a product name up to 100 characters.'});
 if(expiresOn&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(expiresOn))return res.status(400).json({error:'Enter a valid expiry date.'});
 const now=new Date().toISOString();
 const result=db.prepare('INSERT INTO pantry_items(user_id,name,quantity,category,expires_on,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)')
  .run(req.user.id,name,quantity,category,expiresOn,notes,now,now);
 awardPoints(req.user.id,2,'Added a pantry item');
 res.json({id:Number(result.lastInsertRowid)});
});
app.put('/api/pantry/:id',requireAuth,(req,res)=>{
 const id=Number(req.params.id), name=String(req.body?.name||'').trim(), quantity=String(req.body?.quantity||'').trim().slice(0,60),
 category=String(req.body?.category||'Other').slice(0,40), expiresOn=String(req.body?.expiresOn||'').trim(),
 notes=String(req.body?.notes||'').trim().slice(0,300);
 if(!Number.isInteger(id)||!name||name.length>100||(expiresOn&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(expiresOn)))return res.status(400).json({error:'Check the product details and expiry date.'});
 const result=db.prepare('UPDATE pantry_items SET name=?,quantity=?,category=?,expires_on=?,notes=?,updated_at=? WHERE id=? AND user_id=?')
  .run(name,quantity,category,expiresOn,notes,new Date().toISOString(),id,req.user.id);
 if(!result.changes)return res.status(404).json({error:'Pantry item not found.'});
 res.json({ok:true});
});
app.delete('/api/pantry/:id',requireAuth,(req,res)=>{
 const result=db.prepare('DELETE FROM pantry_items WHERE id=? AND user_id=?').run(Number(req.params.id),req.user.id);
 if(!result.changes)return res.status(404).json({error:'Pantry item not found.'});
 res.json({ok:true});
});

// Portable personal backup. Family collaboration is kept separate so one member cannot overwrite everyone else's data.
app.get('/api/backup',requireAuth,(req,res)=>{
 const payload={format:'FoodPlanBackup',version:4,exportedAt:new Date().toISOString(),user:{name:req.user.name,email:req.user.email},recipes:db.prepare("SELECT id,title,description,ingredients,instructions,servings,minutes,category,allergens_json,dietary_tags_json,nutrition_json,image_path,difficulty FROM recipes WHERE user_id=? AND source='custom'").all(req.user.id),plans:db.prepare('SELECT p.plan_date,p.meal_type,p.recipe_id,p.custom_title,r.title AS recipe_title FROM plans p LEFT JOIN recipes r ON r.id=p.recipe_id WHERE p.user_id=?').all(req.user.id),favorites:db.prepare('SELECT r.title FROM recipe_favorites f JOIN recipes r ON r.id=f.recipe_id WHERE f.user_id=?').all(req.user.id).map(x=>x.title),pantry:db.prepare('SELECT name,quantity,category,expires_on,notes FROM pantry_items WHERE user_id=?').all(req.user.id),budget:db.prepare('SELECT weekly_limit FROM budgets WHERE user_id=?').get(req.user.id)||{weekly_limit:0},expenses:db.prepare('SELECT title,amount,spent_on,store FROM expenses WHERE user_id=?').all(req.user.id),shopping:db.prepare('SELECT name,quantity,category,checked,source FROM shopping_items WHERE user_id=?').all(req.user.id),cookingSessions:db.prepare('SELECT r.title AS recipe_title,cs.current_step,cs.completed_json,cs.status,cs.started_at,cs.updated_at,cs.completed_at FROM cooking_sessions cs JOIN recipes r ON r.id=cs.recipe_id WHERE cs.user_id=? ORDER BY cs.updated_at DESC LIMIT 100').all(req.user.id),academyQuizzes:db.prepare('SELECT quiz_id,best_score,attempts,completed_at,reward_claimed FROM academy_quiz_progress WHERE user_id=?').all(req.user.id),receipts:db.prepare('SELECT store,receipt_date,total,currency,notes FROM receipts WHERE user_id=? ORDER BY receipt_date DESC LIMIT 1000').all(req.user.id)};
 res.setHeader('Content-Type','application/json');res.setHeader('Content-Disposition',`attachment; filename=food-plan-backup-${new Date().toISOString().slice(0,10)}.json`);res.json(payload);
});
app.post('/api/backup/restore',requireAuth,(req,res)=>{
 const b=req.body;if(!b||b.format!=='FoodPlanBackup'||![1,2,3,4].includes(b.version)||!Array.isArray(b.recipes)||!Array.isArray(b.plans)||!Array.isArray(b.pantry))return res.status(400).json({error:'This is not a supported Food Plan backup.'});
 if(b.recipes.length>500||b.plans.length>2000||b.pantry.length>1000||['expenses','shopping','favorites','cookingSessions','academyQuizzes','receipts'].some(k=>b[k]!==undefined&&!Array.isArray(b[k]))||['expenses','shopping','favorites','cookingSessions'].some(k=>Array.isArray(b[k])&&b[k].length>3000)||(Array.isArray(b.academyQuizzes)&&b.academyQuizzes.length>20)||(Array.isArray(b.receipts)&&b.receipts.length>1000))return res.status(413).json({error:'The backup contains too many or invalid records.'});
 const oldReceiptFiles=db.prepare("SELECT file_path FROM receipts WHERE user_id=? AND file_path<>''").all(req.user.id);const idMap=new Map();try{db.exec('BEGIN');
  db.prepare('DELETE FROM plans WHERE user_id=?').run(req.user.id);db.prepare('DELETE FROM recipe_favorites WHERE user_id=?').run(req.user.id);db.prepare("DELETE FROM recipes WHERE user_id=? AND source='custom'").run(req.user.id);db.prepare('DELETE FROM pantry_items WHERE user_id=?').run(req.user.id);db.prepare('DELETE FROM expenses WHERE user_id=?').run(req.user.id);db.prepare('DELETE FROM receipts WHERE user_id=?').run(req.user.id);db.prepare('DELETE FROM shopping_items WHERE user_id=?').run(req.user.id);db.prepare('DELETE FROM shopping_checks WHERE user_id=?').run(req.user.id);db.prepare('DELETE FROM cooking_sessions WHERE user_id=?').run(req.user.id);db.prepare('DELETE FROM academy_quiz_progress WHERE user_id=?').run(req.user.id);
  for(const r of b.recipes){const title=String(r.title||'').trim();if(!title)continue;const result=db.prepare("INSERT INTO recipes(user_id,title,description,ingredients,instructions,servings,minutes,category,source,created_at,allergens_json,dietary_tags_json,nutrition_json,image_path,difficulty) VALUES(?,?,?,?,?,?,?,?,'custom',?,?,?,?,?,?)").run(req.user.id,title.slice(0,100),String(r.description||'').slice(0,500),JSON.stringify(typeof r.ingredients==='string'?JSON.parse(r.ingredients):r.ingredients||[]),String(r.instructions||'').slice(0,8000),Math.max(1,Math.min(50,Number(r.servings)||2)),Math.max(1,Math.min(600,Number(r.minutes)||30)),String(r.category||'Dinner').slice(0,30),new Date().toISOString(),r.allergens_json||'[]',r.dietary_tags_json||'[]',r.nutrition_json||'{}',String(r.image_path||''),['Easy','Medium','Advanced'].includes(r.difficulty)?r.difficulty:'Medium');if(r.id!==undefined)idMap.set(Number(r.id),Number(result.lastInsertRowid));}
  for(const x of b.plans){const date=String(x.plan_date||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!['Breakfast','Lunch','Dinner','Snack'].includes(x.meal_type))continue;const recipeId=idMap.get(Number(x.recipe_id))||(x.recipe_title?db.prepare("SELECT id FROM recipes WHERE title=? AND (source='system' OR user_id=?) LIMIT 1").get(String(x.recipe_title).slice(0,100),req.user.id)?.id:null);db.prepare('INSERT INTO plans(user_id,plan_date,meal_type,recipe_id,custom_title) VALUES(?,?,?,?,?)').run(req.user.id,date,x.meal_type,recipeId,String(x.custom_title||'').slice(0,120));}
  for(const x of b.pantry){const name=String(x.name||'').trim();if(!name)continue;const now=new Date().toISOString();db.prepare('INSERT INTO pantry_items(user_id,name,quantity,category,expires_on,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)').run(req.user.id,name.slice(0,100),String(x.quantity||'').slice(0,60),String(x.category||'Other').slice(0,40),/^\d{4}-\d{2}-\d{2}$/.test(String(x.expires_on||''))?x.expires_on:'',String(x.notes||'').slice(0,300),now,now);}
  const limit=Number(b.budget?.weekly_limit)||0;db.prepare('INSERT INTO budgets(user_id,weekly_limit,updated_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET weekly_limit=excluded.weekly_limit,updated_at=excluded.updated_at').run(req.user.id,Math.max(0,Math.min(100000,limit)),new Date().toISOString());
  for(const x of b.expenses||[]){const amount=Number(x.amount),date=String(x.spent_on||'');if(!String(x.title||'').trim()||!Number.isFinite(amount)||amount<=0||amount>100000||!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;db.prepare('INSERT INTO expenses(user_id,title,amount,spent_on,store,created_at) VALUES(?,?,?,?,?,?)').run(req.user.id,String(x.title).slice(0,100),amount,date,String(x.store||'').slice(0,60),new Date().toISOString());}
  for(const titleValue of b.favorites||[]){const title=String(titleValue||'').slice(0,100);const r=db.prepare("SELECT id FROM recipes WHERE title=? AND (source='system' OR user_id=?) LIMIT 1").get(title,req.user.id);if(r)db.prepare('INSERT OR IGNORE INTO recipe_favorites(user_id,recipe_id,created_at) VALUES(?,?,?)').run(req.user.id,r.id,new Date().toISOString());}
  for(const x of b.shopping||[]){const name=String(x.name||'').trim();if(!name)continue;const now=new Date().toISOString();db.prepare('INSERT INTO shopping_items(user_id,name,quantity,category,checked,source,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)').run(req.user.id,name.slice(0,100),String(x.quantity||'').slice(0,100),String(x.category||'Other').slice(0,50),x.checked?1:0,['manual','plan'].includes(x.source)?x.source:'manual',now,now);}
  for(const x of (b.version>=2?b.cookingSessions||[]:[])){const title=String(x.recipe_title||'').slice(0,100),recipe=db.prepare("SELECT id FROM recipes WHERE title=? AND (source='system' OR user_id=?) LIMIT 1").get(title,req.user.id);if(!recipe)continue;let completed=[];try{completed=Array.isArray(x.completed_json)?x.completed_json:JSON.parse(x.completed_json||'[]')}catch{};const steps= db.prepare('SELECT instructions FROM recipes WHERE id=?').get(recipe.id);const count=parseCookingSteps(steps?.instructions).length;completed=[...new Set(completed.map(Number).filter(n=>Number.isInteger(n)&&n>=0&&n<count))];const status=x.status==='completed'&&completed.length===count?'completed':'active',now=new Date().toISOString();db.prepare('INSERT INTO cooking_sessions(user_id,recipe_id,current_step,completed_json,status,started_at,updated_at,completed_at) VALUES(?,?,?,?,?,?,?,?)').run(req.user.id,recipe.id,Math.min(count,completed.length?Math.max(...completed)+1:0),JSON.stringify(completed),status,String(x.started_at||now).slice(0,40),now,status==='completed'?String(x.completed_at||now).slice(0,40):'');}
  for(const x of (b.version>=3?b.academyQuizzes||[]:[])){const quiz=academyQuizzes.find(q=>q.id===String(x.quiz_id));const best=Math.max(0,Math.min(100,Math.floor(Number(x.best_score)||0))),attempts=Math.max(0,Math.min(10000,Math.floor(Number(x.attempts)||0)));if(!quiz||!attempts)continue;const now=new Date().toISOString();db.prepare('INSERT INTO academy_quiz_progress(user_id,quiz_id,best_score,attempts,completed_at,reward_claimed,updated_at) VALUES(?,?,?,?,?,?,?)').run(req.user.id,quiz.id,best,attempts,best>=75?String(x.completed_at||now).slice(0,40):'',(best>=75||x.reward_claimed)?1:0,now);}
  for(const x of (b.version>=4?b.receipts||[]:[])){const store=String(x.store||'').trim().slice(0,80),date=String(x.receipt_date||'').slice(0,10),total=Number(x.total);if(!store||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(total)||total<=0||total>100000)continue;const linkedExpense=db.prepare("SELECT id FROM expenses WHERE user_id=? AND title=? AND amount=? AND spent_on=? AND store=? ORDER BY id DESC LIMIT 1").get(req.user.id,`Receipt - ${store}`,total,date,store);db.prepare("INSERT INTO receipts(user_id,expense_id,store,receipt_date,total,currency,notes,created_at) VALUES(?,?,?,?,?,?,?,?)").run(req.user.id,linkedExpense?.id||null,store,date,total,'DKK',String(x.notes||'').slice(0,500),new Date().toISOString());}
  db.exec('COMMIT');for(const file of oldReceiptFiles){try{fs.unlinkSync(file.file_path)}catch{}}res.json({ok:true,recipes:idMap.size,plans:b.plans.length,pantry:b.pantry.length,receipts:b.version>=4?(b.receipts||[]).length:0,receiptAttachmentsRestored:false});
 }catch(error){try{db.exec('ROLLBACK')}catch{};console.error('Food Plan restore failed:',error);res.status(400).json({error:'The backup could not be restored. Your existing data has been rolled back.'});}
});

app.get('/api/ai/history',requireAuth,(req,res)=>{
 const messages=db.prepare('SELECT id,role,content,provider,created_at FROM ai_messages WHERE user_id=? ORDER BY id DESC LIMIT 40').all(req.user.id).reverse();res.json({messages});
});
app.delete('/api/ai/history',requireAuth,(req,res)=>{db.prepare('DELETE FROM ai_messages WHERE user_id=?').run(req.user.id);res.json({ok:true})});
function buildPersonalAIContext(userId){
 const pantry=db.prepare('SELECT name,quantity,expires_on FROM pantry_items WHERE user_id=? ORDER BY expires_on LIMIT 40').all(userId);
 const plans=db.prepare(`SELECT p.plan_date,p.meal_type,COALESCE(r.title,p.custom_title) AS title FROM plans p LEFT JOIN recipes r ON r.id=p.recipe_id WHERE p.user_id=? AND p.plan_date>=? ORDER BY p.plan_date LIMIT 30`).all(userId,copenhagenDate());
 const prefs=db.prepare('SELECT allergen_exclusions_json FROM user_preferences WHERE user_id=?').get(userId);let excluded=[];try{excluded=JSON.parse(prefs?.allergen_exclusions_json||'[]')}catch{}
 return `\nPRIVATE FOOD PLAN CONTEXT (use only when relevant):\nPantry: ${JSON.stringify(pantry)}\nUpcoming meals: ${JSON.stringify(plans)}\nAllergens to avoid: ${excluded.join(', ')||'none recorded'}. Use this context to personalise suggestions. Never claim access to live inventory or prices.`;
}
function aiProviderConfigs(){
 const geminiKey=process.env.GEMINI_API_KEY;
 const openaiKey=process.env.OPENAI_API_KEY;
 const preferred=String(process.env.FOOD_PLAN_AI_PROVIDER||'auto').toLowerCase();
 const gemini={provider:'gemini',model:process.env.GEMINI_MODEL||'gemini-2.5-flash',key:geminiKey};
 const openai={provider:'openai',model:process.env.FOOD_PLAN_AI_MODEL||'gpt-4o-mini',key:openaiKey};
 if(preferred==='gemini')return [gemini,openai].filter(x=>x.key);
 if(preferred==='openai')return [openai,gemini].filter(x=>x.key);
 return [gemini,openai].filter(x=>x.key);
}
const AI_SYSTEM_PROMPT='You are Food Plan AI Chef, a friendly practical cooking teacher inside the Food Plan app. Reply in the same language as the user; when the user writes Russian, answer in Russian. Help with recipes, ingredient substitutions, meal planning, grocery shopping, food budgeting, kitchen skills, food storage and safe cooking lessons. Give clear numbered steps, realistic timings, ingredient quantities and useful beginner tips. Ask one concise clarification if essential information is missing. Do not claim to know live supermarket prices or inventory. Do not provide medical diagnoses, extreme dieting advice or unsafe food handling instructions. For knives, hot surfaces, ovens and appliances, remind children to get responsible adult supervision. If asked unrelated questions, politely explain that you focus on food and cooking.';
async function callAIProvider(config,message){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),Number(process.env.FOOD_PLAN_AI_TIMEOUT_MS||25000));
 try{
  let response,data,answer='';
  if(config.provider==='gemini'){
   const endpoint=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.key)}`;
   response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({systemInstruction:{parts:[{text:AI_SYSTEM_PROMPT}]},contents:[{role:'user',parts:[{text:message}]}],generationConfig:{temperature:0.65,maxOutputTokens:1100}})});
   data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error?.message||`Gemini returned HTTP ${response.status}`);
   answer=(data.candidates?.[0]?.content?.parts||[]).map(part=>part.text||'').join('').trim();
  }else{
   const base=process.env.FOOD_PLAN_AI_URL||'https://api.openai.com/v1/chat/completions';
   response=await fetch(base,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${config.key}`},signal:controller.signal,body:JSON.stringify({model:config.model,max_tokens:1100,messages:[{role:'system',content:AI_SYSTEM_PROMPT},{role:'user',content:message}]})});
   data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error?.message||`AI-compatible provider returned HTTP ${response.status}`);
   answer=data.choices?.[0]?.message?.content?.trim()||'';
  }
  if(!answer)throw new Error(`${config.provider} returned an empty answer`);
  return answer;
 }finally{clearTimeout(timeout)}
}
const aiRequestTimes=new Map();
app.get('/api/ai/status',requireAuth,(req,res)=>{
 const configs=aiProviderConfigs(),active=configs[0];
 res.json({configured:configs.length>0,provider:active?.provider||null,model:active?.model||null,mode:String(process.env.FOOD_PLAN_AI_PROVIDER||'auto').toLowerCase(),fallbackAvailable:configs.length>1,geminiConfigured:!!process.env.GEMINI_API_KEY,openaiConfigured:!!process.env.OPENAI_API_KEY});
});
app.post('/api/ai/chat',requireAuth,async(req,res)=>{
 const message=String(req.body?.message||'').trim();
 const mode=['character','hologram','combined'].includes(req.body?.mode)?req.body.mode:'combined';
 if(!message||message.length>3000)return res.status(400).json({error:'Write a message up to 3,000 characters.'});
 const now=Date.now(),recent=(aiRequestTimes.get(req.user.id)||[]).filter(t=>now-t<60000);
 if(recent.length>=8)return res.status(429).json({error:'AI Chef usage limit reached. Please wait a minute and try again.'});
 recent.push(now);aiRequestTimes.set(req.user.id,recent);
 const configs=aiProviderConfigs();
 if(!configs.length)return res.status(503).json({error:'AI Chef is not configured. Add GEMINI_API_KEY or OPENAI_API_KEY to the server .env file, then restart Food Plan.'});
 const failures=[];
 for(const config of configs){
  try{
   const modePrompt=mode==='hologram'?'Present the answer in concise holographic-overlay style with short labelled sections. ':mode==='character'?'Speak warmly as the Food Plan chef character, with encouraging beginner-friendly coaching. ':'Use a balanced chef companion style with clear practical steps. ';
   const context=buildPersonalAIContext(req.user.id);
   const answer=await callAIProvider(config,modePrompt+message+context);
   const nowText=new Date().toISOString();db.prepare('INSERT INTO ai_messages(user_id,role,content,provider,created_at) VALUES(?,?,?,?,?)').run(req.user.id,'user',message,'',nowText);db.prepare('INSERT INTO ai_messages(user_id,role,content,provider,created_at) VALUES(?,?,?,?,?)').run(req.user.id,'assistant',answer,config.provider,nowText);
   db.prepare('DELETE FROM ai_messages WHERE user_id=? AND id NOT IN (SELECT id FROM ai_messages WHERE user_id=? ORDER BY id DESC LIMIT 80)').run(req.user.id,req.user.id);
   return res.json({answer,provider:config.provider,model:config.model,fallback:failures.length>0});
  }catch(error){
   failures.push(`${config.provider}: ${error.name==='AbortError'?'request timed out':error.message}`);
   console.error(`Food Plan ${config.provider} request failed:`,error.message);
  }
 }
 res.status(502).json({error:'AI Chef could not answer. Check your API keys, model names, provider quota and server connection.',details:process.env.NODE_ENV==='development'?failures:undefined});
});

function cleanAIAction(raw,userId){
 const type=String(raw?.type||''),category=['Produce','Dairy','Meat & fish','Bakery','Frozen','Pantry','Other'].includes(raw?.category)?raw.category:'Other';
 if(type==='shopping.add'||type==='pantry.add'){
  const name=String(raw?.name||'').trim().slice(0,100),quantity=String(raw?.quantity||'').trim().slice(0,70);
  if(!name)return null;
  if(type==='shopping.add')return {type,name,quantity,category};
  const expiresOn=String(raw?.expiresOn||'').slice(0,10);
  if(expiresOn&&!validIsoDate(expiresOn))return null;
  return {type,name,quantity,category,expiresOn};
 }
 if(type==='plan.add'){
  const date=String(raw?.date||'').slice(0,10),mealType=String(raw?.mealType||'');
  if(!validIsoDate(date)||!['Breakfast','Lunch','Dinner','Snack'].includes(mealType))return null;
  const dayDistance=Math.round((new Date(date+'T12:00:00Z')-new Date(copenhagenDate()+'T12:00:00Z'))/86400000);
  if(dayDistance < -7 || dayDistance > 60)return null;
  const recipeId=Number(raw?.recipeId||0);
  if(recipeId){
   const recipe=db.prepare("SELECT id,allergens_json FROM recipes WHERE id=? AND (source='system' OR user_id=?)").get(recipeId,userId);
   if(!recipe)return null;
   const pref=db.prepare('SELECT allergen_exclusions_json FROM user_preferences WHERE user_id=?').get(userId);let excluded=[];try{excluded=JSON.parse(pref?.allergen_exclusions_json||'[]')}catch{}
   let allergens=[];try{allergens=JSON.parse(recipe.allergens_json||'[]')}catch{}
   if(allergens.some(a=>excluded.some(x=>String(x).toLowerCase()===String(a).toLowerCase())))return null;
   return {type,date,mealType,recipeId};
  }
  const customTitle=String(raw?.customTitle||'').trim().slice(0,100);if(!customTitle)return null;
  return {type,date,mealType,customTitle};
 }
 return null;
}
app.post('/api/ai/actions/preview',requireAuth,async(req,res)=>{
 const prompt=String(req.body?.prompt||'').trim().slice(0,1200);if(prompt.length<4)return res.status(400).json({error:'Describe what Food Plan should prepare.'});
 const configs=aiProviderConfigs();if(!configs.length)return res.status(503).json({error:'AI Chef is not configured. Add a server-side Gemini or OpenAI key.'});
 const recipes=db.prepare("SELECT id,title,category,difficulty FROM recipes WHERE source='system' OR user_id=? ORDER BY title LIMIT 120").all(req.user.id);
 const instruction=`You are an assistant that prepares OPTIONAL changes to the signed-in user's Food Plan app. Current local date: ${copenhagenDate()}. User request: ${prompt}\n${buildPersonalAIContext(req.user.id)}\nAvailable recipe IDs: ${JSON.stringify(recipes)}\nReturn ONLY JSON: {"message":"short explanation in the user's language","actions":[...]}. Allowed action objects ONLY: {"type":"shopping.add","name":"...","quantity":"...","category":"Produce|Dairy|Meat & fish|Bakery|Frozen|Pantry|Other"}; {"type":"pantry.add","name":"...","quantity":"...","category":"...","expiresOn":"YYYY-MM-DD or empty"}; {"type":"plan.add","date":"YYYY-MM-DD","mealType":"Breakfast|Lunch|Dinner|Snack","recipeId":ID}; or {"type":"plan.add","date":"YYYY-MM-DD","mealType":"...","customTitle":"..."}. Make at most 8 actions. Use only provided recipe IDs. Do not invent prices, store stock, nutrition or branch availability. Do not delete, spend points, change account settings or perform actions outside this list. If the request is unclear, return no actions and ask a short question in message.`;
 const failures=[];
 for(const config of configs){try{
  const raw=await callAIProvider(config,instruction),clean=raw.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim(),parsed=JSON.parse(clean),actions=(Array.isArray(parsed.actions)?parsed.actions:[]).slice(0,8).map(x=>cleanAIAction(x,req.user.id)).filter(Boolean);
  const message=String(parsed.message||'Review these proposed changes before applying them.').slice(0,700);
  const nowText=new Date().toISOString();db.prepare('INSERT INTO ai_messages(user_id,role,content,provider,created_at) VALUES(?,?,?,?,?)').run(req.user.id,'user',prompt,'',nowText);db.prepare('INSERT INTO ai_messages(user_id,role,content,provider,created_at) VALUES(?,?,?,?,?)').run(req.user.id,'assistant',message+(actions.length?'\n\nProposed app actions: '+JSON.stringify(actions):'\n\nNo app changes proposed.'),config.provider,nowText);
  return res.json({message,actions,provider:config.provider,fallback:failures.length>0,requiresApproval:true});
 }catch(error){failures.push(`${config.provider}: ${error.message}`)}}
 res.status(502).json({error:'AI Chef could not prepare safe app actions. Try a more specific request.',details:process.env.NODE_ENV==='development'?failures:undefined});
});
app.post('/api/ai/actions/apply',requireAuth,(req,res)=>{
 const raw=Array.isArray(req.body?.actions)?req.body.actions:[];if(!raw.length||raw.length>8)return res.status(400).json({error:'Choose 1–8 proposed actions.'});
 const actions=raw.map(x=>cleanAIAction(x,req.user.id));if(actions.some(x=>!x))return res.status(400).json({error:'One or more proposed actions are invalid or no longer allowed. Generate a fresh preview.'});
 const now=new Date().toISOString(),created={shopping:0,pantry:0,plans:0};
 const insertShopping=db.prepare('INSERT INTO shopping_items(user_id,name,quantity,category,checked,source,created_at,updated_at) VALUES(?,?,?,?,0,?,?,?)');
 const insertPantry=db.prepare('INSERT INTO pantry_items(user_id,name,quantity,category,expires_on,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)');
 const insertPlan=db.prepare('INSERT INTO plans(user_id,plan_date,meal_type,recipe_id,custom_title) VALUES(?,?,?,?,?)');
 try{db.exec('BEGIN');for(const a of actions){
  if(a.type==='shopping.add'){insertShopping.run(req.user.id,a.name,a.quantity,a.category,'ai-approved',now,now);created.shopping++;}
  else if(a.type==='pantry.add'){insertPantry.run(req.user.id,a.name,a.quantity,a.category,a.expiresOn,'Added after user-approved AI Chef proposal.',now,now);created.pantry++;}
  else if(a.type==='plan.add'){insertPlan.run(req.user.id,a.date,a.mealType,a.recipeId||null,a.customTitle||'');created.plans++;}
 }db.exec('COMMIT')}catch(error){try{db.exec('ROLLBACK')}catch{};throw error}
 const total=created.shopping+created.pantry+created.plans;if(total)awardPoints(req.user.id,Math.min(20,total*2),'Approved AI Chef app actions');
 res.json({ok:true,created,message:'Only the changes you approved were saved.'});
});

app.post('/api/ai/recipe',requireAuth,async(req,res)=>{
 const prompt=String(req.body?.prompt||'').trim().slice(0,1200),ingredients=Array.isArray(req.body?.ingredients)?req.body.ingredients.map(x=>String(x).slice(0,80)).slice(0,30):[];
 if(!prompt&&!ingredients.length)return res.status(400).json({error:'Describe the dish or list ingredients you have.'});
 const configs=aiProviderConfigs();if(!configs.length)return res.status(503).json({error:'AI Chef is not configured. Add a Gemini or OpenAI key to the server .env file.'});
 const pref=db.prepare('SELECT language FROM user_preferences WHERE user_id=?').get(req.user.id);const language=({ru:'Russian',uk:'Ukrainian',da:'Danish',en:'English'}[pref?.language]||'English');const instruction=`Create one practical recipe for a beginner. Write title, description and instructions in ${language}. Return ONLY valid JSON with keys title, description, category, difficulty (Easy, Medium or Advanced), servings, minutes, ingredients (array of {name,qty}), instructions (string with numbered steps), allergens (array), dietaryTags (array), nutrition (object with approximate caloriesKcal, proteinG, carbsG, fatG per serving). Do not use markdown fences. Prompt: ${prompt||'Create a recipe from these ingredients.'}. Available ingredients: ${ingredients.join(', ')||'not specified'}.`;
 const failures=[];for(const config of configs){try{const raw=await callAIProvider(config,instruction);const clean=raw.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();const recipe=JSON.parse(clean);if(!recipe||typeof recipe.title!=='string'||!Array.isArray(recipe.ingredients)||!recipe.ingredients.length||typeof recipe.instructions!=='string')throw new Error('AI response did not match the recipe structure');recipe.title=recipe.title.slice(0,100);recipe.difficulty=['Easy','Medium','Advanced'].includes(recipe.difficulty)?recipe.difficulty:'Easy';recipe.ingredients=recipe.ingredients.slice(0,80).map(i=>({name:String(i.name||'').slice(0,100),qty:String(i.qty||'').slice(0,60)})).filter(i=>i.name);recipe.servings=Math.max(1,Math.min(50,Number(recipe.servings)||2));recipe.minutes=Math.max(1,Math.min(600,Number(recipe.minutes)||30));return res.json({recipe,provider:config.provider,fallback:failures.length>0,notice:'Nutrition values are AI estimates and should be checked.'});}catch(error){failures.push(`${config.provider}: ${error.message}`);}}
 res.status(502).json({error:'AI Chef could not generate a recipe in the required format.',details:process.env.NODE_ENV==='development'?failures:undefined});
});
app.post('/api/ai/meal-plan',requireAuth,async(req,res)=>{
 const days=Math.max(3,Math.min(7,Number(req.body?.days)||7)),start=String(req.body?.startDate||copenhagenDate());if(!/^\d{4}-\d{2}-\d{2}$/.test(start))return res.status(400).json({error:'Choose a valid start date.'});
 const configs=aiProviderConfigs();if(!configs.length)return res.status(503).json({error:'AI Chef is not configured.'});
 const pref=db.prepare('SELECT language,allergen_exclusions_json FROM user_preferences WHERE user_id=?').get(req.user.id);let avoid=[];try{avoid=JSON.parse(pref?.allergen_exclusions_json||'[]')}catch{}
 const available=db.prepare(`SELECT id,title,category,difficulty,minutes,allergens_json FROM recipes WHERE source='system' OR user_id=? ORDER BY title`).all(req.user.id).map(r=>({id:r.id,title:r.title,category:r.category,difficulty:r.difficulty,minutes:r.minutes,allergens:(()=>{try{return JSON.parse(r.allergens_json||'[]')}catch{return[]}})()})).filter(r=>!r.allergens.some(a=>avoid.some(x=>x.toLowerCase()===String(a).toLowerCase())));
 if(!available.length)return res.status(400).json({error:'No recipes are available after your allergen exclusions.'});
 const context=buildPersonalAIContext(req.user.id),language=({ru:'Russian',uk:'Ukrainian',da:'Danish',en:'English'}[pref?.language]||'English');
 const prompt=`Create a ${days}-day balanced meal plan starting ${start}. Reply with ONLY valid JSON object {"meals":[{"dayOffset":0,"mealType":"Breakfast|Lunch|Dinner|Snack","recipeId":123}]} in ${language}. Use ONLY these recipe IDs and never invent IDs: ${JSON.stringify(available)}. Add up to three meals per day, avoid allergens ${avoid.join(', ')||'none recorded'}, reuse recipes sensibly. Context:${context}`;
 for(const config of configs){try{const raw=await callAIProvider(config,prompt),clean=raw.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim(),parsed=JSON.parse(clean),meals=Array.isArray(parsed.meals)?parsed.meals:[];const allowed=new Set(available.map(r=>Number(r.id)));const valid=meals.filter(m=>Number.isInteger(Number(m.dayOffset))&&Number(m.dayOffset)>=0&&Number(m.dayOffset)<days&&['Breakfast','Lunch','Dinner','Snack'].includes(m.mealType)&&allowed.has(Number(m.recipeId))).slice(0,days*4);if(!valid.length)throw new Error('The model did not return valid available recipe IDs.');return res.json({meals:valid,days,startDate:start,provider:config.provider,note:'Review the suggested plan before saving it.'})}catch(error){console.error('Meal plan generation failed:',error.message)}}
 res.status(502).json({error:'AI could not create a valid meal plan. Try again or choose fewer days.'});
});
app.post('/api/ai/meal-plan/apply',requireAuth,(req,res)=>{
 const meals=Array.isArray(req.body?.meals)?req.body.meals:[];if(!meals.length||meals.length>28)return res.status(400).json({error:'Choose 1–28 suggested meals.'});
 const allowedTypes=['Breakfast','Lunch','Dinner','Snack'],insert=db.prepare('INSERT INTO plans(user_id,plan_date,meal_type,recipe_id,custom_title) VALUES(?,?,?,?,?)');let count=0;
 try{db.exec('BEGIN');for(const m of meals){const offset=Number(m.dayOffset),date=String(m.date||'');const computed=/^\d{4}-\d{2}-\d{2}$/.test(date)?date:'';const recipeId=Number(m.recipeId),type=String(m.mealType||'');if(!computed||!Number.isInteger(offset)||offset<0||offset>30||!allowedTypes.includes(type))continue;const recipe=db.prepare("SELECT id FROM recipes WHERE id=? AND (source='system' OR user_id=?)").get(recipeId,req.user.id);if(!recipe)continue;insert.run(req.user.id,computed,type,recipe.id,'');count++;}db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}
 if(count)awardPoints(req.user.id,Math.min(50,count*5),'Saved AI meal plan');res.json({ok:true,created:count});
});
app.get('/api/nutrition/search',requireAuth,async(req,res)=>{
 const query=String(req.query.q||'').trim().slice(0,100);if(query.length<2)return res.status(400).json({error:'Enter at least two characters.'});
 const url=new URL('https://world.openfoodfacts.org/cgi/search.pl');url.searchParams.set('search_terms',query);url.searchParams.set('search_simple','1');url.searchParams.set('action','process');url.searchParams.set('json','1');url.searchParams.set('page_size','8');url.searchParams.set('fields','product_name,brands,quantity,nutriments,code,url');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);try{const response=await fetch(url,{headers:{'User-Agent':'FoodPlan/3.2 (nutrition lookup)'},signal:controller.signal});if(!response.ok)throw new Error('Nutrition database unavailable.');const data=await response.json();const products=(data.products||[]).filter(p=>p.product_name).map(p=>({name:p.product_name,brand:p.brands||'',quantity:p.quantity||'',barcode:p.code||'',url:p.url||'',per100g:{caloriesKcal:p.nutriments?.['energy-kcal_100g']??null,proteinG:p.nutriments?.proteins_100g??null,carbsG:p.nutriments?.carbohydrates_100g??null,fatG:p.nutriments?.fat_100g??null}}));res.json({products,source:'Open Food Facts',retrievedAt:new Date().toISOString(),notice:'Community-submitted label data. Check the package for current and allergen information.'})}catch(error){res.status(502).json({error:error.name==='AbortError'?'Nutrition lookup timed out.':'Could not contact Open Food Facts.'})}finally{clearTimeout(timer)}
});

// Automatic SQLite snapshots. VACUUM INTO captures a consistent database image,
// including committed WAL data, without copying an actively changing DB file.
const BACKUP_DIR=process.env.FOOD_PLAN_BACKUP_DIR?path.resolve(process.env.FOOD_PLAN_BACKUP_DIR):path.join(DATA_DIR,'backups');
const BACKUP_INTERVAL_HOURS=Math.max(6,Math.min(24*30,Number(process.env.FOOD_PLAN_BACKUP_INTERVAL_HOURS)||24));
const BACKUP_RETENTION_DAYS=Math.max(1,Math.min(90,Number(process.env.FOOD_PLAN_BACKUP_RETENTION_DAYS)||14));
const PRICE_FEED_SYNC_HOURS=Math.max(3,Math.min(168,Number(process.env.FOOD_PLAN_PRICE_FEED_SYNC_HOURS)||12));
async function createScheduledPriceFeedSync(){
 const feeds=configuredStoreFeeds();if(!Object.keys(feeds).length)return;
 const adminEmails=String(process.env.FOOD_PLAN_ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);if(!adminEmails.length)return;
 const admin=db.prepare(`SELECT id FROM users WHERE lower(email) IN (${adminEmails.map(()=>'?').join(',')}) ORDER BY id LIMIT 1`).get(...adminEmails);if(!admin)return;
 for(const [storeId,feed] of Object.entries(feeds)){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{const headers={'Accept':'application/json','User-Agent':'FoodPlan/3.3 scheduled-price-feed'};if(feed.tokenEnv&&process.env[feed.tokenEnv])headers.Authorization=`Bearer ${process.env[feed.tokenEnv]}`;const response=await fetch(feed.url,{headers,signal:controller.signal,redirect:'error'});if(!response.ok)throw new Error(`Feed returned HTTP ${response.status}`);const text=await response.text();if(text.length>2*1024*1024)throw new Error('Feed exceeds 2 MB.');const payload=JSON.parse(text),result=importPricePayload({storeId,sourceName:payload.sourceName||feed.sourceName,sourceUrl:payload.sourceUrl||feed.sourceUrl,checkedAt:payload.checkedAt,offers:payload.offers},admin.id);db.prepare('INSERT INTO price_feed_syncs(store_id,status,offer_count,message,synced_at,initiated_by) VALUES(?,?,?,?,?,?)').run(storeId,'success',result.imported,'Scheduled verified feed import.',new Date().toISOString(),admin.id);
  }catch(error){db.prepare('INSERT INTO price_feed_syncs(store_id,status,offer_count,message,synced_at,initiated_by) VALUES(?,?,?,?,?,?)').run(storeId,'error',0,String(error.message||'Scheduled sync failed.').slice(0,220),new Date().toISOString(),admin.id)}finally{clearTimeout(timer)}
 }
}
function createScheduledDatabaseBackup(){
 const publicDir=path.resolve(__dirname,'public')+path.sep;
 if((BACKUP_DIR+path.sep).startsWith(publicDir))throw new Error('Database backup directory must not be inside public/.');
 require('fs').mkdirSync(BACKUP_DIR,{recursive:true});
 const stamp=new Date().toISOString().replace(/[:.]/g,'-');
 const target=path.join(BACKUP_DIR,`food-plan-${stamp}.sqlite`);
 db.exec(`VACUUM INTO '${target.replace(/'/g,"''")}'`);
 const fs=require('fs'),cutoff=Date.now()-BACKUP_RETENTION_DAYS*86400000;
 const snapshots=fs.readdirSync(BACKUP_DIR).filter(name=>/^food-plan-.*\.sqlite$/.test(name)).map(name=>({name,path:path.join(BACKUP_DIR,name),mtime:fs.statSync(path.join(BACKUP_DIR,name)).mtimeMs})).sort((a,b)=>b.mtime-a.mtime);
 snapshots.forEach((item,index)=>{if(item.mtime<cutoff||index>=14)try{fs.unlinkSync(item.path)}catch(error){console.warn('Could not prune old Food Plan backup:',error.message)}});
 console.log(`Food Plan database backup created: ${target}`);
 return target;
}
function listDatabaseBackups(){
 const fs=require('fs');if(!fs.existsSync(BACKUP_DIR))return [];
 return fs.readdirSync(BACKUP_DIR).filter(name=>/^food-plan-.*\.sqlite$/.test(name)).map(name=>{const stat=fs.statSync(path.join(BACKUP_DIR,name));return {name,createdAt:stat.mtime.toISOString(),bytes:stat.size};}).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,14);
}
app.get('/api/admin/overview',requireAuth,(req,res)=>{
 if(!isAdminEmail(req.user.email))return res.status(403).json({error:'Administrator access required.'});
 const dbBytes=(()=>{try{return fs.statSync(DB_PATH).size}catch{return 0}})();
 res.json({users:db.prepare('SELECT COUNT(*) n FROM users').get().n,recipes:db.prepare('SELECT COUNT(*) n FROM recipes').get().n,receipts:db.prepare('SELECT COUNT(*) n FROM receipts').get().n,families:db.prepare('SELECT COUNT(*) n FROM family_groups').get().n,priceImports:db.prepare('SELECT COUNT(*) n FROM price_imports').get().n,dbBytes,storage:process.env.RAILWAY_VOLUME_MOUNT_PATH?'Railway Volume':(process.env.FOOD_PLAN_DATA_DIR?'Configured persistent path':'Local data folder'),receiptStorage:RECEIPT_DIR});
});
app.get('/api/gusio/diagnostics',requireAuth,(req,res)=>{
 const present={GUSIO_BASE_URL:!!process.env.GUSIO_BASE_URL,GUSIO_CLIENT_ID:!!process.env.GUSIO_CLIENT_ID,GUSIO_CLIENT_SECRET:!!process.env.GUSIO_CLIENT_SECRET,GUSIO_REDIRECT_URI:!!process.env.GUSIO_REDIRECT_URI,GUSIO_TOKEN_ENCRYPTION_KEY:!!(process.env.GUSIO_TOKEN_ENCRYPTION_KEY||process.env.GUSIO_CLIENT_SECRET)};
 const connection=db.prepare('SELECT gusio_user_id,connected_at,token_expires_at,token_scope FROM gusio_connections WHERE user_id=?').get(req.user.id);
 res.json({configured:Object.values(present).every(Boolean),present,connected:!!connection,connection:connection?{connectedAt:connection.connected_at,expiresAt:connection.token_expires_at||null,scope:connection.token_scope||''}:null,note:'Configuration diagnostics only. A successful connection still requires the Gusio server to support the agreed OAuth2 Authorization Code + PKCE contract.'});
});
app.get('/api/prices/status',requireAuth,(req,res)=>{
 const today=copenhagenDate(),feeds=configuredStoreFeeds();const stores=priceCatalog.stores.map(store=>{const current=(priceCatalog.offers||[]).filter(o=>o.storeId===store.id&&o.validFrom<=today&&o.validUntil>=today).length+db.prepare('SELECT COUNT(*) n FROM price_imports WHERE store_id=? AND valid_from<=? AND valid_until>=?').get(store.id,today,today).n;const latest=db.prepare('SELECT status,offer_count,synced_at,message FROM price_feed_syncs WHERE store_id=? ORDER BY id DESC LIMIT 1').get(store.id);return {storeId:store.id,name:store.name,currentOffers:current,feedConfigured:!!feeds[store.id],lastSync:latest||null,flyerValidUntil:store.validUntil||''}});
 res.json({today,checkedAt:priceCatalog.checkedAt||'',stores,note:'A configured feed is not proof of live store stock. The app can only display prices returned by a verified feed or dated offer source.'});
});

app.get('/api/admin/backup-status',requireAuth,(req,res)=>{
 if(!isAdminEmail(req.user.email))return res.status(403).json({error:'Administrator access required.'});
 res.json({intervalHours:BACKUP_INTERVAL_HOURS,retentionDays:BACKUP_RETENTION_DAYS,backups:listDatabaseBackups()});
});
app.post('/api/admin/backup-now',requireAuth,(req,res)=>{
 if(!isAdminEmail(req.user.email))return res.status(403).json({error:'Administrator access required.'});
 try{const target=createScheduledDatabaseBackup();const stat=require('fs').statSync(target);res.json({ok:true,name:path.basename(target),createdAt:stat.mtime.toISOString(),bytes:stat.size});}
 catch(error){console.error('Manual Food Plan backup failed:',error.message);res.status(500).json({error:'Could not create database backup. Check server storage permissions.'});}
});
let backupIntervalTimer=null;
const backupTimer=setTimeout(()=>{
 try{createScheduledDatabaseBackup()}catch(error){console.error('Initial scheduled Food Plan backup failed:',error.message)}
 backupIntervalTimer=setInterval(()=>{try{createScheduledDatabaseBackup()}catch(error){console.error('Scheduled Food Plan backup failed:',error.message)}},BACKUP_INTERVAL_HOURS*60*60*1000);
 backupIntervalTimer.unref?.();
},60000);
backupTimer.unref?.();

app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
const priceFeedTimer=setInterval(()=>createScheduledPriceFeedSync().catch(error=>console.warn('Scheduled price feed sync failed:',error.message)),PRICE_FEED_SYNC_HOURS*60*60*1000);priceFeedTimer.unref?.();
const httpServer=app.listen(PORT,'0.0.0.0',()=>console.log(`Food Plan 3.7.0 running on port ${PORT}; SQLite: ${DB_PATH}`));
httpServer.requestTimeout=30000;httpServer.headersTimeout=35000;httpServer.keepAliveTimeout=5000;
let closing=false;
function gracefulShutdown(signal){if(closing)return;closing=true;console.log(`Food Plan received ${signal}; shutting down.`);clearTimeout(backupTimer);clearInterval(backupIntervalTimer);clearInterval(priceFeedTimer);httpServer.close(()=>{try{db.close()}catch{};process.exit(0)});setTimeout(()=>process.exit(1),10000).unref();}
process.on('SIGTERM',()=>gracefulShutdown('SIGTERM'));
process.on('SIGINT',()=>gracefulShutdown('SIGINT'));
