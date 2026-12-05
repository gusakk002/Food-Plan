const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
const kitchen = fs.readFileSync(path.join(root, 'public', 'kitchen3d.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');

test('Recipe metadata migration is additive and preserves previous user recipe columns', () => {
  assert.match(server, /ensureColumn\('recipes','allergens_json'/);
  assert.match(server, /ensureColumn\('recipes','dietary_tags_json'/);
  assert.match(server, /ensureColumn\('recipes','nutrition_json'/);
  assert.match(server, /ensureColumn\('recipes','image_path'/);
  assert.match(server, /allergens:parse\(r\.allergens_json,\[\]\)/);
  assert.match(server, /dietaryTags:parse\(r\.dietary_tags_json,\[\]\)/);
});

test('Built-in recipe catalogue has more family-friendly choices and per-serving estimates', () => {
  for (const title of ['Lentil and vegetable soup','Chicken rice bowl','Vegetable fried rice','Baked potato and bean bowls','Carrot and red lentil curry']) {
    assert.ok(server.includes(title), `missing seeded recipe: ${title}`);
  }
  assert.match(server, /caloriesKcal/);
  assert.match(server, /allergens_json/);
});

test('Recipe UI supports dietary filters, portion scaling and AI-generated recipe saving', () => {
  assert.match(app, /id="recipeDiet"/);
  assert.match(app, /data-portion-recipe/);
  assert.match(app, /scaledQuantity/);
  assert.match(app, /\/api\/ai\/recipe/);
  assert.match(app, /saveAIRecipe/);
});

test('Monthly meal planner renders a calendar and retains personal meal creation', () => {
  assert.match(app, /id="calendarMonth"/);
  assert.match(app, /calendar-grid/);
  assert.match(app, /id="planForm"/);
});

test('Shopping list has durable SQLite items and plan-to-pantry generation', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS shopping_items/);
  assert.match(server, /app\.post\('\/api\/shopping\/generate'/);
  assert.match(server, /skippedPantry/);
  assert.match(app, /id="generateShopping"/);
  assert.match(app, /data-shopping-item/);
});

test('Family meal plan synchronizes through SQLite family groups without multiplayer', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS family_meals/);
  assert.match(server, /app\.get\('\/api\/family\/meals'/);
  assert.match(server, /app\.post\('\/api\/family\/meals'/);
  assert.match(app, /id="familyMealForm"/);
  assert.doesNotMatch(app, /matchmaking|multiplayer room|online game room/i);
});

test('Account backup export and restore routes are present with transaction rollback', () => {
  assert.match(server, /app\.get\('\/api\/backup'/);
  assert.match(server, /app\.post\('\/api\/backup\/restore'/);
  assert.match(server, /db\.exec\('BEGIN'\)/);
  assert.match(server, /db\.exec\('ROLLBACK'\)/);
  assert.match(app, /id="downloadBackup"/);
  assert.match(app, /id="restoreBackup"/);
});

test('Expanded 3D kitchen contains oven and cupboard lessons and stations', () => {
  assert.match(kitchen, /oven: \{ title:/);
  assert.match(kitchen, /cupboard: \{ title:/);
  assert.match(kitchen, /key:'oven'/);
  assert.match(kitchen, /key:'cupboard'/);
  assert.match(app, /data-visit-station="oven"/);
  assert.match(app, /data-visit-station="cupboard"/);
});

test('PWA shell caches recipe photograph and has a fresh 3.6 cache version', () => {
  assert.match(sw, /food-plan-shell-v3\.7\.0-universe-pack-1/);
  assert.match(sw, /\/assets\/recipes\/creamy-tomato-pasta\.webp/);
  assert.match(sw, /\/assets\/chef\/chef-avatar\.webp/);
  const photo = path.join(root, 'public', 'assets', 'recipes', 'creamy-tomato-pasta.webp');
  assert.ok(fs.existsSync(photo));
  assert.ok(fs.statSync(photo).size > 10000);
});

test('Preferences include theme and supported AI voice languages', () => {
  assert.match(server, /app\.put\('\/api\/preferences'/);
  assert.match(app, /id="preferenceTheme"/);
  assert.match(app, /id="preferenceLanguage"/);
  assert.match(app, /ru:'ru-RU'/);
});

test('Security headers include CSP and state-changing APIs reject foreign browser origins', () => {
  assert.match(server, /Content-Security-Policy/);
  assert.match(server, /Cross-origin request rejected/);
});

test('Family shopping list is stored by family group and supports shared add/check/remove and meal-plan generation', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS family_shopping_items/);
  assert.match(server, /app\.get\('\/api\/family\/shopping'/);
  assert.match(server, /app\.post\('\/api\/family\/shopping'/);
  assert.match(server, /app\.put\('\/api\/family\/shopping\/:id'/);
  assert.match(server, /app\.delete\('\/api\/family\/shopping\/:id'/);
  assert.match(server, /app\.post\('\/api\/family\/shopping\/generate'/);
  assert.match(app, /id="familyShoppingForm"/);
  assert.match(app, /data-family-shopping-item/);
});

test('Dated supermarket price imports require configured admin emails, HTTPS sources, dates and bounded records', () => {
  assert.match(server, /FOOD_PLAN_ADMIN_EMAILS/);
  assert.match(server, /app\.post\('\/api\/admin\/prices\/import'/);
  assert.match(server, /Price imports are restricted to configured Food Plan administrators/);
  assert.match(server, /valid_from<=\?/);
  assert.match(server, /valid_until>=\?/);
  assert.match(app, /id="priceImportFile"/);
  assert.match(app, /\/api\/admin\/prices\/import/);
  assert.match(fs.readFileSync(path.join(root,'.env.example'),'utf8'), /^FOOD_PLAN_ADMIN_EMAILS=$/m);
});

test('AI Chef has an original local portrait and hologram presentation mode', () => {
  assert.match(app, /chef-avatar\.webp/);
  assert.match(app, /hologram/);
  assert.match(fs.readFileSync(path.join(root,'public','style.css'),'utf8'), /chef-scan/);
  const chef = path.join(root,'public','assets','chef','chef-avatar.webp');
  assert.ok(fs.existsSync(chef));
  assert.ok(fs.statSync(chef).size > 20000);
});

test('Cooking Academy computes skill progress and one-time daily mission rewards from saved activity', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS daily_mission_claims/);
  assert.match(server, /function getDailyMissions/);
  assert.match(server, /app\.post\('\/api\/points\/missions\/:id\/claim'/);
  assert.match(server, /mission\.completed/);
  assert.match(server, /mission\.claimed/);
  assert.match(server, /skills/);
  assert.match(app, /Daily cooking missions/);
  assert.match(app, /data-claim-mission/);
  assert.match(app, /Skill progress/);
});

test('Family backup v2 includes shared calendar and shopping data and is owner-only on restore', () => {
  assert.match(server, /app\.post\('\/api\/family\/backup\/restore'/);
  assert.match(server, /Only the family owner can restore shared family data/);
  assert.match(server, /family_meals/);
  assert.match(server, /family_shopping_items/);
  assert.match(app, /version:2,exportedAt/);
  assert.match(app, /meals:familyMeals,shopping:familyShopping/);
  assert.match(app, /\/api\/family\/backup\/restore/);
});

test('Personal and family planners accept saved custom meal titles as well as recipe selections', () => {
  assert.match(server, /recipe or custom meal name/);
  assert.match(server, /customTitle/);
  assert.match(app, /name="customTitle"/);
  assert.match(app, /todayCph\(\)/);
});

test('Recipes include a validated difficulty level across creation, edit, AI output and backups', () => {
  assert.match(server, /ensureColumn\('recipes','difficulty'/);
  assert.match(server, /ensureColumn\('recipes','difficulty',\"TEXT NOT NULL DEFAULT 'Medium'\"\)/);
  assert.match(server, /\['Easy','Medium','Advanced'\]/);
  assert.match(server, /difficulty \(Easy, Medium or Advanced\)/);
  assert.match(server, /image_path,difficulty/);
  assert.match(app, /id="recipeDifficulty"/);
  assert.match(app, /name="difficulty"/);
});

test('Administrator can download the JSON template for dated price imports', () => {
  assert.ok(fs.existsSync(path.join(root,'public','price-import-template.json')));
  assert.match(app, /price-import-template\.json/);
  assert.match(sw, /price-import-template\.json/);
});
