const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const client = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
const engine = fs.readFileSync(path.join(root, 'public', 'kitchen3d.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');

test('Family collaboration uses additive SQLite tables and authenticated API routes', () => {
  for (const table of ['family_groups', 'family_group_members', 'family_group_state']) assert.match(server, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  for (const route of ["app.get('/api/family'", "app.put('/api/family'", "app.post('/api/family/join'", "app.post('/api/family/invite/rotate'", "app.delete('/api/family/members/:id'"]) assert.ok(server.includes(route));
  assert.match(server, /function ensureFamily\(/);
  assert.match(server, /function cleanFamilyState\(/);
  assert.doesNotMatch(server, /DROP TABLE/i);
});

test('Family page offers shared missions, goals, invite and backup controls', () => {
  for (const marker of ['familyJoinForm', 'familyTaskForm', 'familyGoalForm', 'copyFamilyCode', 'rotateFamilyCode', 'exportFamily', 'importFamily']) assert.ok(client.includes(marker));
  assert.match(client, /api\('\/api\/family'/);
  assert.match(client, /api\('\/api\/family\/join'/);
});

test('Virtual kitchen is a WebGL scene with seven lessons and movement controls', () => {
  assert.match(engine, /getContext\('webgl'/);
  for (const key of ['wash', 'prep', 'stove', 'fridge', 'plate']) assert.match(engine, new RegExp(`${key}: \\{`));
  for (const key of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE']) assert.ok(engine.includes(key));
  assert.match(client, /kitchenCanvas/);
  assert.match(client, /data-visit-station/);
});

test('All 3D material textures are included in the offline app shell', () => {
  const files = ['oak-floor.jpg', 'sage-cabinet.jpg', 'cream-quartz.jpg', 'sage-backsplash.jpg', 'brushed-steel.jpg', 'warm-plaster.jpg', 'maple-butcher-block.jpg', 'charcoal-stone.jpg', 'sage-linen.jpg', 'warm-ceramic.jpg'];
  for (const file of files) {
    const full = path.join(root, 'public', 'assets', 'textures', file);
    assert.ok(fs.statSync(full).size > 20000, `${file} should be a real texture asset`);
    assert.ok(worker.includes(`/assets/textures/${file}`), `${file} should be precached`);
  }
  assert.ok(html.includes('/kitchen3d.js'));
});
