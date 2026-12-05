const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const client = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
const env = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');

test('v3 defaults to Gemini-first automatic provider fallback', () => {
  assert.match(server, /FOOD_PLAN_AI_PROVIDER\|\|'auto'/);
  assert.match(server, /return \[gemini,openai\]\.filter/);
  assert.match(server, /for\(const config of configs\)/);
  assert.match(server, /FOOD_PLAN_AI_TIMEOUT_MS/);
  assert.match(server, /AI Chef usage limit reached/);
  assert.match(env, /^FOOD_PLAN_AI_PROVIDER=auto$/m);
});

test('AI Chef replies in the user language and supports browser speech playback', () => {
  assert.match(server, /same language as the user/);
  assert.match(server, /when the user writes Russian, answer in Russian/);
  assert.match(client, /speechSynthesis\.speak/);
  assert.match(client, /speakAIAnswer/);
});

test('PWA shell identifies as version 3.6.0 and excludes multiplayer game systems', () => {
  assert.match(worker, /food-plan-shell-v3\.7\.0/);
  assert.doesNotMatch(client, /matchmaking|multiplayer room|online game room|public tournament|player voice chat/i);
  assert.doesNotMatch(server, /matchmaking|multiplayer room|online game room|public tournament|player voice chat/i);
});

test('Food Plan Universe adds account-persistent recipe favourites and AI Chef interaction modes', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
  assert.match(server, /CREATE TABLE IF NOT EXISTS recipe_favorites/);
  assert.match(server, /\/api\/recipes\/:id\/favorite/);
  assert.match(client, /data-favorite-recipe/);
  assert.match(client, /toggleFavorites/);
  assert.match(client, /SpeechRecognition\|\|window\.webkitSpeechRecognition/);
  assert.match(client, /chefMode/);
  assert.match(server, /holographic-overlay style/);
});
