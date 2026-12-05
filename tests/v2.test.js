const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
const client = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');

test('v2 adds Points, budget, persistent shopping and AI endpoints', () => {
  for (const route of ['/api/points', '/api/points/daily', '/api/budget', '/api/budget/expenses', '/api/shopping/checks', '/api/ai/chat']) {
    assert.ok(server.includes(route), `missing ${route}`);
  }
});

test('Points rewards are server-side and Stars are calculated at 100 Points', () => {
  assert.match(server, /awardPoints\(req\.user\.id,25,'Created a recipe'\)/);
  assert.match(server, /awardPoints\(req\.user\.id,10,'Added a meal to the planner'\)/);
  assert.match(server, /stars:Math\.floor\(points\/100\)/);
});

test('AI key is read only by the server and not embedded in client source', () => {
  assert.match(server, /process\.env\.OPENAI_API_KEY/);
  assert.doesNotMatch(client, /process\\.env\\.OPENAI_API_KEY|Bearer\\s+sk-/);
});

test('existing user data tables are retained and migrations are additive', () => {
  for (const table of ['users', 'sessions', 'recipes', 'plans', 'gusio_connections']) {
    assert.match(server, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.doesNotMatch(server, /DROP TABLE/i);
});
