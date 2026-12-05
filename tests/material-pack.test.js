const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const textureDir = path.join(root, 'public', 'assets', 'textures');
const scene = fs.readFileSync(path.join(root, 'public', 'kitchen3d.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
const catalog = JSON.parse(fs.readFileSync(path.join(textureDir, 'catalog.json'), 'utf8'));

test('all kitchen material catalog files exist and are non-empty', () => {
  assert.equal(catalog.materials.length, 14);
  for (const material of catalog.materials) {
    const file = path.join(textureDir, material.file);
    assert.ok(fs.existsSync(file), `${material.file} should exist`);
    assert.ok(fs.statSync(file).size > 10_000, `${material.file} should contain a usable texture`);
  }
});

test('the 3D kitchen maps every added material and uses the added finishes', () => {
  for (const material of catalog.materials) {
    const key = material.file.replace(/\.jpg$/, '');
    assert.ok(scene.includes(`/assets/textures/${material.file}`), `${material.file} should be mapped in the 3D scene`);
  }
  for (const key of ['marble', 'terrazzo', 'copper', 'subway', 'naturalLinen', 'granite', 'sageCeramic', 'concrete', 'ash', 'jute', 'stoneware', 'deepSage', 'limestone', 'walnut']) {
    assert.match(scene, new RegExp(`['"]${key}['"]`), `${key} should be used by a kitchen object`);
  }
});

test('the PWA uses a fresh cache and dynamically caches requested material textures', () => {
  assert.match(sw, /food-plan-shell-v3\.7\.0-universe-pack-1/, 'cache version should change when the material pack changes');
  assert.match(sw, /caches\.open\(CACHE_NAME\)\.then\(cache => cache\.put\(request, copy\)\)/, 'successfully requested textures should be cached after lazy loading');
  assert.match(scene, /function ensureTexture\(key\)/, '3D materials should load on demand');
});
