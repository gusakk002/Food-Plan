const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const server = read('server.js');
const app = read('public/app.js');
const sw = read('public/sw.js');

test('Food Plan 3.7.0 version metadata is consistent', () => {
  assert.equal(JSON.parse(read('package.json')).version, '3.7.0');
  assert.match(read('public/index.html'), /Food Plan Universe 3\.7/);
  assert.match(server, /version:'3\.7\.0'/);
  assert.match(sw, /food-plan-shell-v3\.7\.0-universe-pack-1/);
});

test('Receipt uploads are private, typed, size-limited and owner-scoped', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS receipts/);
  assert.match(server, /app\.post\('\/api\/receipts'/);
  assert.match(server, /3\*1024\*1024/);
  assert.match(server, /validReceiptFile/);
  assert.match(server, /app\.get\('\/api\/receipts\/:id\/file'/);
  assert.match(server, /WHERE id=\? AND user_id=\?/);
  assert.match(app, /id=\"receiptForm\"/);
  assert.match(app, /data-delete-receipt/);
});

test('Receipt metadata is backed up while binary attachments are excluded', () => {
  assert.match(server, /receipts:db\.prepare/);
  assert.match(server, /receiptAttachmentsRestored:false/);
  assert.match(read('RELEASE-NOTES-3.7.0-EN.md'), /Portable JSON backups retain receipt metadata/);
});

test('25 fictional sample receipts are shipped and marked as demo data', () => {
  const payload = JSON.parse(read('public/sample-receipts.json'));
  assert.equal(payload.count, 25);
  assert.equal(payload.receipts.length, 25);
  assert.ok(payload.receipts.every(row => row.isFictionalDemo === true));
  assert.match(sw, /sample-receipts\.json/);
});

test('Basket estimator reports coverage and clearly scoped dated offer limitations', () => {
  assert.match(server, /app\.get\('\/api\/shopping\/best-store'/);
  assert.match(server, /validFrom<=today&&o.validUntil>=today/);
  assert.match(server, /does not calculate quantities/);
  assert.match(app, /compareShoppingBasket/);
});

test('Admin overview is admin-gated and Gusio diagnostics never return secret values', () => {
  assert.match(server, /app\.get\('\/api\/admin\/overview'/);
  assert.match(server, /if\(!isAdminEmail\(req\.user\.email\)\)/);
  assert.match(server, /app\.get\('\/api\/gusio\/diagnostics'/);
  assert.match(server, /GUSIO_CLIENT_SECRET:!!process\.env\.GUSIO_CLIENT_SECRET/);
  assert.match(app, /id=\"adminOverview\"/);
  assert.match(app, /id=\"gusioDiagnostics\"/);
});

test('Primary shell labels have English, Russian, Ukrainian and Danish variants', () => {
  assert.match(app, /UI_SHELL/);
  for (const language of ['en','ru','uk','da']) assert.match(app, new RegExp(language+':\{'));
  assert.match(app, /function uiText\(key\)/);
});

test('Receipt backup restore re-links expenses and removes replaced private files after commit', () => {
  assert.match(server, /oldReceiptFiles=db\.prepare/);
  assert.match(server, /SELECT id FROM expenses WHERE user_id=\? AND title=\? AND amount=\? AND spent_on=\? AND store=\?/);
  assert.match(server, /linkedExpense\?\.id\|\|null/);
  assert.match(server, /db\.exec\('COMMIT'\);for\(const file of oldReceiptFiles\)/);
});
