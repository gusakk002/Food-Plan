const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const client = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');

test('Gemini AI Chef is configured server-side and supports Gemini generateContent', () => {
  assert.match(server, /GEMINI_API_KEY/);
  assert.match(server, /generativelanguage\.googleapis\.com\/v1beta\/models/);
  assert.match(server, /generateContent/);
  assert.match(server, /systemInstruction/);
  assert.match(server, /FOOD_PLAN_AI_PROVIDER/);
  assert.match(envExample, /^GEMINI_API_KEY=$/m);
  assert.doesNotMatch(client, /AIza[0-9A-Za-z_-]{20,}/);
});

test('AI Chef page includes setup instructions and useful prompt starters', () => {
  assert.match(client, /AI Chef/);
  assert.match(client, /GEMINI_API_KEY=/);
  assert.match(client, /aistudio\.google\.com\/apikey/);
  assert.match(client, /data-ai-prompt/);
  assert.match(sw, /food-plan-shell-v3\.7\.0/);
});
