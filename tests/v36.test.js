const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const server = read('server.js');
const app = read('public/app.js');
const kitchen = read('public/kitchen3d.js');
const sw = read('public/sw.js');

test('Food Plan 3.7.0 metadata is consistent', () => {
  assert.equal(JSON.parse(read('package.json')).version, '3.7.0');
  assert.match(read('public/index.html'), /Food Plan Universe 3\.7/);
  assert.match(server, /version:'3\.7\.0'/);
  assert.match(sw, /food-plan-shell-v3\.7\.0-universe-pack-1/);
});

test('Academy quizzes are server scored, persisted and reward XP only once', () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS academy_quiz_progress/);
  assert.match(server, /app\.get\('\/api\/academy\/quizzes'/);
  assert.match(server, /app\.post\('\/api\/academy\/quizzes\/:id\/attempt'/);
  assert.match(server, /score>=75/);
  assert.match(server, /passed&&!previous\.reward_claimed\?20:0/);
  assert.match(server, /academy_quiz_progress WHERE user_id=\?/);
  assert.match(app, /data-academy-quiz/);
  assert.match(app, /Cooking knowledge quizzes/);
  assert.match(server, /academyQuizzes:db\.prepare/);
});

test('Ingredient substitution guide includes allergy and cross-contact limitations', () => {
  assert.match(server, /app\.get\('\/api\/recipes\/substitutions'/);
  assert.match(server, /not allergy-safe guarantees/);
  assert.match(app, /id="substitutionForm"/);
  assert.match(app, /cross-contact warning/);
});

test('Recipe flyer offer matches are date-limited and disclose their limitations', () => {
  assert.match(server, /app\.get\('\/api\/recipes\/:id\/offers'/);
  assert.match(server, /valid_from<=\? AND valid_until>=\?/);
  assert.match(server, /not cost per serving or confirmation of branch stock/);
  assert.match(app, /data-recipe-offers/);
});

test('Nine new recipes have local photo files and appear in the PWA shell', () => {
  const recipes = ['chicken-rice-bowl','vegetable-quesadillas','apple-oat-muffins','broccoli-cheddar-soup','chickpea-couscous','tofu-vegetable-noodles','spinach-potato-frittata','berry-banana-oats','sweetcorn-fritters'];
  for (const name of recipes) {
    const relative = `/assets/recipes/seasonal/${name}.webp`;
    const file = path.join(root, 'public', relative);
    assert.ok(fs.existsSync(file), `missing recipe photo ${relative}`);
    assert.ok(fs.statSync(file).size > 10000, `recipe photo is unexpectedly small: ${relative}`);
    assert.ok(sw.includes(`'${relative}'`), `photo not in PWA shell: ${relative}`);
  }
  assert.equal((server.match(/image:'\/assets\/recipes\/seasonal\//g)||[]).length,9);
});

test('Six new 3D kitchen themes use 36 included 2048px texture files lazily', () => {
  const themes = ['marketGarden','chefAtelier','nordicStone','bistroEvening','mediterraneanKitchen','seasideVilla'];
  const materials = ['Floor','Cabinet','Island','Counter','Tile','Textile'];
  for (const theme of themes) assert.match(kitchen, new RegExp(`${theme}:\\{`));
  assert.match(app, /<option value="marketGarden">/);
  assert.match(app, /<option value="seasideVilla">/);
  assert.match(kitchen, /function ensureTexture\(key\)/);
  for (const prefix of ['market','atelier','nordic','bistro','med','seaside']) {
    for (const material of materials) {
      const name = prefix + material;
      const asset = path.join(root,'public','assets','textures','premium',`${name}.jpg`);
      assert.ok(fs.existsSync(asset), `missing texture ${name}`);
      assert.ok(fs.statSync(asset).size > 100000, `texture ${name} is unexpectedly small`);
      assert.ok(kitchen.includes(`${name}:'/assets/textures/premium/${name}.jpg'`), `${name} is not referenced by the scene`);
    }
  }
});

test('Railway configuration uses readiness checks and starts the Node service', () => {
  const railway = JSON.parse(read('railway.json'));
  assert.equal(railway.deploy.startCommand,'npm start');
  assert.equal(railway.deploy.healthcheckPath,'/api/ready');
  assert.match(server, /RAILWAY_VOLUME_MOUNT_PATH/);
  assert.match(server, /path\.join\(DATA_DIR,'backups'\)/);
  assert.match(server, /app\.get\('\/api\/ready'/);
  assert.match(server, /app\.listen\(PORT,'0\.0\.0\.0'/);
  assert.match(JSON.stringify(JSON.parse(read('package.json')).engines),/>=22\.5\.0/);
});

test('Gusio integration is documented as not active until a real server contract is supplied', () => {
  const handoff = read('COLLABORATOR-HANDOFF-3.6.md');
  assert.match(handoff, /No live Gusio collaboration is claimed/);
  assert.match(handoff, /Authorization Code \+ PKCE/);
  assert.match(read('INSTALL-3.6.0-RU.md'), /persistent Volume/);
});

test('Multiplayer is still excluded', () => {
  assert.doesNotMatch(server + app, /matchmaking|multiplayer room|online game room|public tournament|player voice chat/i);
});
