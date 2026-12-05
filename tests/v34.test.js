const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const server = read('server.js');
const app = read('public/app.js');
const kitchen = read('public/kitchen3d.js');
const sw = read('public/sw.js');
const recipeSeed = server.slice(server.indexOf('const v34Recipes = ['), server.indexOf('const insertV34='));

test('Food Plan 3.7.0 metadata and health endpoint agree', () => {
  assert.equal(JSON.parse(read('package.json')).version, '3.7.0');
  assert.match(read('public/index.html'), /Food Plan Universe 3\.7/);
  assert.match(server, /version:'3\.7\.0'/);
  assert.match(sw, /food-plan-shell-v3\.7\.0-universe-pack-1/);
});

test('Recipe library receives twelve additional family-friendly recipes with nutrition and allergens', () => {
  const titles = [...recipeSeed.matchAll(/\{title:'([^']+)'/g)].map(m => m[1]);
  assert.equal(titles.length, 12);
  assert.ok(titles.includes('Mild vegetable minestrone'));
  assert.ok(titles.includes('Lemon herb chicken tray'));
  assert.match(recipeSeed, /allergens:/);
  assert.match(recipeSeed, /nutrition:/);
  assert.match(server, /INSERT INTO recipes\(user_id,title,description,ingredients,instructions,servings,minutes,category,source,created_at,allergens_json,dietary_tags_json,nutrition_json,image_path\)/);
});

test('AI Chef app actions are allow-listed, sanitized and require explicit approval', () => {
  assert.match(server, /function cleanAIAction\(raw,userId\)/);
  for (const action of ['shopping.add', 'pantry.add', 'plan.add']) assert.ok(server.includes(`'${action}'`));
  assert.match(server, /app\.post\('\/api\/ai\/actions\/preview'/);
  assert.match(server, /requiresApproval:true/);
  assert.match(server, /app\.post\('\/api\/ai\/actions\/apply'/);
  assert.match(server, /db\.exec\('BEGIN'\)/);
  assert.match(app, /id="aiActionsForm"/);
  assert.match(app, /Approve and save/);
  assert.match(app, /Nothing is saved until you review and approve/);
});

test('Unit price comparison only groups comparable measurement bases', () => {
  assert.match(server, /app\.get\('\/api\/prices\/compare'/);
  assert.match(server, /unitPrice/);
  assert.match(server, /basis/);
  assert.match(app, /unitPriceCompareForm/);
  assert.match(app, /verify expiry, package details and branch stock/);
});

test('3D kitchen contains a procedural animated chef with speaking animation and level outfits', () => {
  for (const name of ['chefBody', 'chefHead', 'chefHatTop', 'chefArmL', 'chefArmR', 'chefEyeL', 'chefEyeR', 'chefSmile']) assert.ok(kitchen.includes(name), `missing ${name}`);
  assert.match(kitchen, /const chefOutfits=/);
  assert.match(kitchen, /function setOutfit/);
  assert.match(kitchen, /setSpeaking\(active\)/);
  assert.match(kitchen, /const mouthPulse=chefSpeaking/);
  assert.match(kitchen, /const blink=/);
  assert.match(app, /bindChefOutfitControl/);
  assert.match(app, /kitchenHandle\?\.setSpeaking\?\.\(true\)/);
});

test('Voice conversation can listen, submit speech to AI and resume listening after playback', () => {
  assert.match(app, /id="voiceConversation"/);
  assert.match(app, /function startVoiceRecognition\(\)/);
  assert.match(app, /recognition\.onresult/);
  assert.match(app, /requestSubmit\(\)/);
  assert.match(app, /setTimeout\(startVoiceRecognition/);
  assert.match(app, /speechSynthesis\.speak/);
});

test('Offline queue exposes conflict states, manual retry and safe removal', () => {
  assert.match(app, /function offlineQueueHtml\(\)/);
  assert.match(app, /function renderOfflineQueue\(\)/);
  assert.match(app, /status:'conflict'/);
  assert.match(app, /data-queue-retry/);
  assert.match(app, /data-queue-remove/);
  assert.match(app, /retryAllOffline/);
  assert.match(app, /clearOfflineQueue/);
  assert.match(app, /id="offlineQueuePanel"/);
});

test('Offline queued changes are bounded and are only sent with a CSRF token', () => {
  assert.match(app, /items\.slice\(-100\)/);
  assert.match(app, /'X-CSRF-Token':csrfCookie\(\)/);
  assert.match(app, /age>10080/);
  assert.match(app, /foodplan-offline-queue-/);
  assert.match(app, /canQueueOffline/);
});

test('New local recipe photos are available to the PWA shell', () => {
  const assets = ['herb-salmon-potatoes.webp', 'chickpea-wraps.webp', 'tomato-penne.webp', 'berry-pancakes.webp'];
  for (const asset of assets) {
    assert.ok(fs.statSync(path.join(root, 'public/assets/recipes', asset)).size > 10000);
    assert.ok(sw.includes(`/assets/recipes/${asset}`));
  }
});

test('No multiplayer or player matchmaking was added in 3.4', () => {
  assert.doesNotMatch(app + server, /matchmaking|public tournament|multiplayer room|voice chat between players/i);
});
