const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DatabaseSync } = require('node:sqlite');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const server = read('server.js');
const app = read('public/app.js');
const kitchen = read('public/kitchen3d.js');
const sw = read('public/sw.js');

test('3.7.0 version is consistent across package, app shell and PWA cache', () => {
  assert.equal(JSON.parse(read('package.json')).version, '3.7.0');
  assert.match(read('public/index.html'), /Food Plan Universe 3\.7/);
  assert.match(sw, /food-plan-shell-v3\.7\.0-universe-pack-1/);
});

test('AI Chef keeps conversation history and uses private pantry, meals and allergen context', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS ai_messages/);
  assert.match(server, /app\.get\('\/api\/ai\/history'/);
  assert.match(server, /app\.delete\('\/api\/ai\/history'/);
  assert.match(server, /allergenExclusions/);
  assert.match(server, /upcoming meals|upcomingMeals/i);
  assert.match(app, /id="clearAIHistory"/);
});

test('AI weekly planner previews approved library recipes before applying saved meals', () => {
  assert.match(server, /app\.post\('\/api\/ai\/meal-plan'/);
  assert.match(server, /app\.post\('\/api\/ai\/meal-plan\/apply'/);
  assert.match(app, /id="aiMealPlanForm"/);
  assert.match(app, /id="aiMealPlanPreview"/);
  assert.match(app, /\/api\/ai\/meal-plan\/apply/);
});

test('Nutrition lookup attributes Open Food Facts and warns about community-submitted values', () => {
  assert.match(server, /app\.get\('\/api\/nutrition\/search'/);
  assert.match(server, /openfoodfacts/i);
  assert.match(app, /id="nutritionSearchForm"/);
  assert.match(app, /community-submitted/i);
});

test('Account verification and password reset have server endpoints and user-facing forms', () => {
  for (const route of ["/api/auth/forgot-password", "/api/auth/reset-password", "/api/auth/verify", "/api/auth/resend-verification", "/api/account/password", "/api/account"]) {
    assert.ok(server.includes(route), `missing account route ${route}`);
  }
  assert.match(app, /reset=TOKEN|resetPasswordForm|resetToken/i);
  assert.match(app, /changePasswordForm/);
  assert.match(app, /deleteAccountForm/);
  assert.match(app, /new URLSearchParams\(location\.search\)\.has\('reset'\)/);
});

test('Family lesson completion is gated by persistent per-step progress', () => {
  assert.match(server, /lessonProgress/);
  assert.match(server, /validLessons/);
  assert.match(app, /data-lesson-step/);
  assert.match(app, /lessonSteps/);
  assert.match(app, /Complete this lesson/);
});

test('Interactive kitchen actions change appliance and ingredient state', () => {
  for (const state of ['fridgeOpen', 'ovenOpen', 'cupboardOpen', 'stoveOn', 'tapOn', 'tomatoState', 'tomatoSlices', 'knifeSwingUntil']) assert.ok(kitchen.includes(state), `missing interactive 3D state ${state}`);
  for (const action of ['fridge', 'oven', 'cupboard', 'stove', 'wash', 'prep', 'plate']) assert.ok(kitchen.includes(`'${action}'`) || kitchen.includes(`key:'${action}'`), `missing station ${action}`);
  assert.match(kitchen, /Chopping animation completed in the simulation/);
  assert.match(kitchen, /Mixing animation completed in the simulation/);
});

test('Notifications are persisted for family members and can be marked read', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS user_notifications/);
  assert.match(server, /notifyFamilyMembers/);
  assert.match(server, /app\.put\('\/api\/notifications\/read-all'/);
  assert.match(app, /notifications/);
  assert.match(app, /document\.visibilityState==='visible'/);
});

test('Offline edit queue is limited to known first-party data endpoints and flushes on reconnection', () => {
  assert.match(app, /offlineQueueKey/);
  assert.match(app, /flushOfflineQueue/);
  assert.match(app, /while\(queue\.length&&navigator\.onLine\)/);
  assert.match(app, /items\.slice\(-100\)/);
  assert.match(app, /age>10080/);
  assert.match(app, /older than seven days/);
  assert.match(app, /addEventListener\('online'/);
  assert.match(app, /offline change|waiting to sync|pendingOfflineBadge/i);
});

test('Email and Gusio secrets are documented server-side only', () => {
  const env = read('.env.example');
  assert.match(env, /RESEND_API_KEY=/);
  assert.match(env, /MAIL_FROM=/);
  assert.match(env, /GUSIO_TOKEN_ENCRYPTION_KEY=/);
  assert.match(read('README.md'), /API keys|secret|\.env/i);
  assert.doesNotMatch(read('public/app.js'), /sk-[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{20,}/);
});

test('No multiplayer or public matchmaking is introduced in the 3.3 build', () => {
  assert.doesNotMatch(app + server, /matchmaking|public tournament|multiplayer room|voice chat between players/i);
});

test('Automatic SQLite backups use VACUUM INTO to produce a restorable snapshot', () => {
  assert.match(server, /VACUUM INTO/);
  assert.match(server, /BACKUP_INTERVAL_HOURS/);
  assert.match(server, /BACKUP_RETENTION_DAYS/);
  assert.match(server, /app\.get\('\/api\/admin\/backup-status'/);
  assert.match(server, /app\.post\('\/api\/admin\/backup-now'/);
  assert.match(server, /BACKUP_DIR=process\.env\.FOOD_PLAN_BACKUP_DIR\?path\.resolve\(process\.env\.FOOD_PLAN_BACKUP_DIR\):path\.join\(DATA_DIR,'backups'\)/);
  assert.match(read('.env.example'), /FOOD_PLAN_BACKUP_INTERVAL_HOURS=24/);
  assert.match(read('.gitignore'), /data\/backups\//);
  assert.match(app, /id=\"createServerBackup\"/);
  assert.match(app, /\/api\/admin\/backup-status/);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'food-plan-backup-test-'));
  const source=new DatabaseSync(path.join(dir,'source.sqlite'));
  const target=path.join(dir,'snapshot.sqlite');
  try { source.exec('CREATE TABLE sample(value TEXT); INSERT INTO sample VALUES (\'persisted\')'); source.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`); const copy=new DatabaseSync(target); try { assert.equal(copy.prepare('SELECT value FROM sample').get().value,'persisted'); } finally { copy.close(); } } finally { source.close(); fs.rmSync(dir,{recursive:true,force:true}); }
});

test('The expanded 3.3 recipe seed adds more practical meal choices', () => {
  for (const title of ['Greek chickpea salad','Mild three-bean chilli','Chicken and vegetable noodle soup','Tofu and vegetable rice stir-fry','Sweet potato and black bean bowls','Blueberry breakfast porridge','Vegetable quesadillas','Apple oat muffins','Cucumber and hummus pita','Baked vegetable frittata']) assert.ok(server.includes(title), `missing recipe ${title}`);
});

test('API backup routes are registered before the web-app catch-all route', () => {
  assert.ok(server.indexOf("app.get('/api/admin/backup-status'") < server.indexOf("app.get('*'"));
  assert.ok(server.indexOf("app.post('/api/admin/backup-now'") < server.indexOf("app.get('*'"));
});

test('Health endpoint reports new 3.4 AI, account, notification, backup and approval capability flags', () => {
  assert.match(server, /version:'3\.7\.0'/);
  for(const flag of ['ai-history','ai-meal-plan','family-notifications','account-recovery','automated-backup','ai-approved-actions','unit-price-comparison','expanded-recipe-library']) assert.ok(server.includes(`'${flag}'`), `missing health flag ${flag}`);
});
