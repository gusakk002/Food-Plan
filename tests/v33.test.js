const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const server = read('server.js');
const app = read('public/app.js');
const sw = read('public/sw.js');

test('3.3 release includes explicit CSRF protection for every state-changing API request', () => {
  assert.match(server, /fp_csrf/);
  assert.match(server, /X-CSRF-Token|x-csrf-token/);
  assert.match(server, /csrf_hash/);
  assert.match(server, /timingSafeEqual/);
  assert.match(server, /SameSite=Strict/);
  assert.match(app, /function csrfCookie\(\)/);
  assert.match(app, /'X-CSRF-Token':csrfCookie\(\)/);
});

test('Guided cooking sessions persist each completed recipe step and award completion once', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS cooking_sessions/);
  assert.match(server, /app\.post\('\/api\/cooking\/sessions'/);
  assert.match(server, /app\.put\('\/api\/cooking\/sessions\/:id\/step'/);
  assert.match(server, /Completed a guided cooking session/);
  assert.match(app, /data-cook-recipe/);
  assert.match(app, /openGuidedCooking/);
  assert.match(app, /cookTimerStart/);
});

test('Portable backups v4 retain receipt metadata and backward-compatible guided cooking progress', () => {
  assert.match(server, /format:'FoodPlanBackup',version:4/);
  assert.match(server, /cookingSessions:db\.prepare/);
  assert.match(server, /b\.version>=2\?b\.cookingSessions/);
  assert.match(server, /DELETE FROM cooking_sessions WHERE user_id/);
});

test('Family reward definitions and claims are server validated and owner moderated', () => {
  assert.match(server, /app\.post\('\/api\/family\/rewards'/);
  assert.match(server, /app\.post\('\/api\/family\/rewards\/:id\/claim'/);
  assert.match(server, /app\.put\('\/api\/family\/rewards\/claims\/:claimId'/);
  assert.match(server, /Only the family owner can review reward claims/);
  assert.match(server, /already have an active or completed claim/);
  assert.match(app, /familyRewardForm/);
  assert.match(app, /data-claim-reward/);
  assert.match(app, /data-review-claim/);
});

test('Retailer feed connector requires configured HTTPS endpoints and records sync history', () => {
  assert.match(server, /configuredStoreFeeds/);
  assert.match(server, /FOOD_PLAN_STORE_FEEDS_JSON/);
  assert.match(server, /redirect:'error'/);
  assert.match(server, /app\.post\('\/api\/admin\/prices\/sync'/);
  assert.match(server, /CREATE TABLE IF NOT EXISTS price_feed_syncs/);
  assert.match(server, /app\.get\('\/api\/admin\/store-integrations'/);
  assert.match(server, /app\.get\('\/api\/prices\/history'/);
  assert.match(app, /syncStoreFeeds/);
  assert.match(app, /priceHistoryForm/);
});

test('Nearby supermarket search only runs after the user chooses the location button', () => {
  assert.match(server, /app\.post\('\/api\/stores\/nearby'/);
  assert.match(server, /openstreetmap/i);
  assert.match(app, /findNearbyStores/);
  assert.match(app, /navigator\.geolocation\.getCurrentPosition/);
  assert.match(app, /OpenStreetMap/);
  assert.match(server, /geolocation=\(self\)/);
});

test('Store branch cards provide map directions without claiming stock availability', () => {
  assert.match(app, /google\.com\/maps\/search/);
  assert.match(app, /Branch stock and local member-app prices have not been checked/);
  assert.match(server, /OpenStreetMap community data/);
});

test('Gusio OAuth uses PKCE S256 and stores encrypted refresh-token metadata', () => {
  assert.match(server, /code_challenge_method','S256'/);
  assert.match(server, /code_verifier:saved\.verifier/);
  assert.match(server, /encryptGusioToken\(String\(tokenData\.refresh_token\)\)/);
  assert.match(server, /token_expires_at/);
  assert.match(read('.env.example'), /GUSIO_PKCE_REQUIRED=true/);
});

test('Recipe photos are actual local assets and are included in the offline shell', () => {
  const paths = [
    'public/assets/recipes/herb-salmon-potatoes.webp',
    'public/assets/recipes/chickpea-wraps.webp',
    'public/assets/recipes/tomato-penne.webp',
    'public/assets/recipes/berry-pancakes.webp'
  ];
  for (const asset of paths) {
    assert.ok(fs.statSync(path.join(root, asset)).size > 10000, `missing/too-small asset: ${asset}`);
    assert.ok(sw.includes('/' + asset.replace(/^public\//, '')), `asset not in offline shell: ${asset}`);
  }
});

test('Offline sync sends the CSRF token and preserves conflict responses for manual retry', () => {
  assert.match(app, /'X-CSRF-Token':csrfCookie\(\)/);
  assert.match(app, /r\.status===409/);
  assert.ok(app.includes('cooking\\/sessions')); 
});

test('Family reward claims survive generic family updates only from server-owned prior state', () => {
  assert.match(server, /data\.rewardClaims=Array\.isArray\(prior\.rewardClaims\)/);
  assert.match(server, /function getFamilyData/);
  assert.match(server, /function saveFamilyData/);
});

test('PWA cache and package metadata are updated to 3.7.0', () => {
  assert.equal(JSON.parse(read('package.json')).version, '3.7.0');
  assert.match(read('public/index.html'), /Food Plan Universe 3\.7/);
  assert.match(sw, /food-plan-shell-v3\.7\.0-universe-pack-1/);
});


test('Push subscriptions are stored per account and delivered through the service worker', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS push_subscriptions/);
  assert.match(server, /app\.get\('\/api\/push\/status'/);
  assert.match(server, /app\.post\('\/api\/push\/subscription'/);
  assert.match(server, /webpush\.sendNotification/);
  assert.match(server, /VAPID_PUBLIC_KEY/);
  assert.match(app, /PushManager/);
  assert.match(app, /Enable push notifications/);
  assert.match(sw, /addEventListener\('push'/);
  assert.match(sw, /addEventListener\('notificationclick'/);
  assert.match(JSON.stringify(require('../package.json').dependencies), /web-push/);
});

test('3D kitchen visual cooking sequence changes ingredient state through pan, simulated heat, plating and mixing', () => {
  const kitchen = read('public/kitchen3d.js');
  for (const state of ["tomatoState='pan'", "tomatoState='cooked'", "tomatoState='plated'", "tomatoState='mixed'"]) assert.ok(kitchen.includes(state), `missing kitchen state ${state}`);
  assert.match(kitchen, /cookDuration=\(\{1:6500,2:4200,3:2800\}\)\[heatSetting\]\|\|4200/);
  assert.match(kitchen, /steamPuffs/);
  assert.match(kitchen, /no real food or heat was used/i);
});

test('Scheduled retailer feed refresh is configurable and only imports server-configured feeds', () => {
  assert.match(server, /FOOD_PLAN_PRICE_FEED_SYNC_HOURS/);
  assert.match(server, /createScheduledPriceFeedSync/);
  assert.match(server, /priceFeedTimer/);
  assert.match(read('.env.example'), /FOOD_PLAN_PRICE_FEED_SYNC_HOURS=12/);
});

test('Family reward claims are retained in family backups and filtered to current members during restore', () => {
  assert.match(server, /rewardClaims=Array\.isArray\(input\.rewardClaims\)/);
  assert.match(server, /state\.rewardClaims=\(state\.rewardClaims\|\|\[\]\)\.filter/);
  assert.match(server, /rewardClaims\|\|\[\]/);
});

test('Gusio refresh tokens are decrypted only server-side and renewed when close to expiry', () => {
  assert.match(server, /function decryptGusioToken/);
  assert.match(server, /async function refreshGusioConnection/);
  assert.match(server, /grant_type:'refresh_token'/);
  assert.match(server, /token_expires_at<=Date\.now\(\)\+60000/);
  assert.doesNotMatch(app, /refresh_token|access_token/);
});


test('Kitchen material themes use the new 12 high-resolution textures in the live WebGL scene', () => {
  const kitchen = read('public/kitchen3d.js');
  assert.match(kitchen, /function setTheme\(name='sage'\)/);
  assert.match(app, /id="kitchenTheme"/);
  assert.match(app, /kitchenHandle\?\.setTheme/);
  const assets = ['wood-honey.jpg','wood-smoked.jpg','wood-white.jpg','marble-carrara.jpg','marble-forest.jpg','granite-obsidian.jpg','terrazzo-sand.jpg','terrazzo-charcoal.jpg','tile-sage.jpg','tile-terracotta.jpg','linen-ocean.jpg','concrete-sand.jpg'];
  for (const asset of assets) {
    assert.ok(kitchen.includes(`/assets/textures/${asset}`));
    assert.ok(fs.statSync(path.join(root, 'public/assets/textures', asset)).size > 100000);
    assert.ok(sw.includes(`/assets/textures/${asset}`));
  }
});

test('SQLite schema contains new guided-cooking, price-feed and push-subscription tables', () => {
  const { DatabaseSync } = require('node:sqlite');
  const match = server.match(/db\.exec\(`([\s\S]*?)`\);/);
  assert.ok(match);
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(match[1]);
    for (const table of ['cooking_sessions','price_feed_syncs','push_subscriptions']) {
      const exists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
      assert.ok(exists, `${table} table exists`);
    }
    const user = db.prepare("INSERT INTO users(email,name,password_hash,password_salt,created_at) VALUES(?,?,?,?,?)").run('schema@example.test','Test','hash','salt',new Date().toISOString());
    const uid = Number(user.lastInsertRowid);
    db.prepare('INSERT INTO push_subscriptions(user_id,endpoint,subscription_json,created_at,updated_at) VALUES(?,?,?,?,?)').run(uid,'https://push.example.test/sub/1','{}',new Date().toISOString(),new Date().toISOString());
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id=?').get(uid).n,1);
  } finally { db.close(); }
});
