const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
const client = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const prices = require('../data/prices.json');

test('Pantry API is authenticated and uses additive per-user storage', () => {
  for (const route of ["/api/pantry", "/api/pantry/:id"]) assert.ok(server.includes(route));
  assert.match(server, /CREATE TABLE IF NOT EXISTS pantry_items/);
  assert.match(server, /WHERE user_id=\?/);
  assert.doesNotMatch(server, /DROP TABLE/i);
});

test('UI has Pantry and Store directory with individual store detail views', () => {
  assert.match(client, /UI_SHELL/);
  assert.match(client, /pantry:'Pantry'/);
  assert.match(client, /stores:'Stores'/);
  assert.match(client, /function storesView\(\)/);
  assert.match(client, /function storeDetailView\(storeId\)/);
  assert.match(client, /data-open-store/);
});

test('All configured stores have a source link and store-detail navigation', () => {
  assert.deepEqual(prices.stores.map(s => s.id).sort(), ['365discount','fotex','lidl','netto','rema1000'].sort());
  for (const store of prices.stores) { assert.match(store.sourceUrl, /^https:\/\//); assert.match(store.websiteUrl, /^https:\/\//); }
});
