const test = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('../data/prices.json');

const TODAY = '2026-12-04';

test('price snapshot covers the five requested supermarket chains', () => {
  assert.deepEqual(catalog.stores.map(s => s.id).sort(),
    ['365discount', 'fotex', 'lidl', 'netto', 'rema1000'].sort());
});

test('all structured offers have positive DKK prices and a valid date interval', () => {
  assert.equal(catalog.offers.length, 45);
  for (const offer of catalog.offers) {
    assert.ok(Number.isFinite(offer.price) && offer.price > 0, offer.id);
    assert.ok(offer.validFrom <= TODAY && offer.validUntil >= TODAY, offer.id);
    assert.ok(catalog.stores.some(s => s.id === offer.storeId), offer.id);
  }
});

test('Lidl is represented without guessed item prices', () => {
  const lidl = catalog.stores.find(s => s.id === 'lidl');
  assert.equal(lidl.status, 'flyer_only');
  assert.equal(catalog.offers.filter(o => o.storeId === 'lidl').length, 0);
  assert.match(lidl.localNote, /does not invent/i);
});

test('each chain has a source URL, flyer dates and local branch references', () => {
  for (const store of catalog.stores) {
    assert.match(store.sourceUrl, /^https:\/\//);
    assert.ok(store.validFrom <= TODAY && store.validUntil >= TODAY);
    assert.ok(Array.isArray(store.branches) && store.branches.length > 0);
  }
});

test('price snapshot is explicitly scoped to Aalborg and Nørresundby', () => {
  assert.equal(catalog.location, 'Aalborg and Nørresundby, Denmark');
  assert.equal(catalog.currency, 'DKK');
});
