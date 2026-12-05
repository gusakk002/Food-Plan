const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const root = path.join(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');

test('SQLite schema and core 3.1 data paths accept family lists, dated prices and one-time missions', () => {
  const schema = server.match(/db\.exec\(`([\s\S]*?)`\);/);
  assert.ok(schema, 'initial SQLite schema exists');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(schema[1]);
    const ensureColumn = (table, column, definition) => {
      const columns = db.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name);
      if (!columns.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    };
    for (const [column, definition] of [
      ['allergens_json', "TEXT NOT NULL DEFAULT '[]'"],
      ['dietary_tags_json', "TEXT NOT NULL DEFAULT '[]'"],
      ['nutrition_json', "TEXT NOT NULL DEFAULT '{}'"],
      ['image_path', "TEXT NOT NULL DEFAULT ''"],
      ['difficulty', "TEXT NOT NULL DEFAULT 'Medium'"]
    ]) ensureColumn('recipes', column, definition);

    const user = db.prepare("INSERT INTO users(email,name,password_hash,password_salt,created_at) VALUES(?,?,?,?,?)")
      .run('family@example.test', 'Family', 'hash', 'salt', new Date().toISOString());
    const userId = Number(user.lastInsertRowid);
    const group = db.prepare('INSERT INTO family_groups(name,owner_user_id,invite_code,created_at) VALUES(?,?,?,?)')
      .run('Home', userId, '0123456789', new Date().toISOString());
    const groupId = Number(group.lastInsertRowid);
    db.prepare('INSERT INTO family_group_members(group_id,user_id,role,joined_at) VALUES(?,?,?,?)')
      .run(groupId, userId, 'Owner', new Date().toISOString());

    const recipe = db.prepare(`INSERT INTO recipes(user_id,title,description,ingredients,instructions,servings,minutes,category,source,created_at,allergens_json,dietary_tags_json,nutrition_json,image_path,difficulty)
      VALUES(?,?,?,?,?,?,?,?,'custom',?,?,?,?,?,?)`).run(userId, 'Test soup', 'Soup', JSON.stringify([{ name: 'Carrot', qty: '2' }]), 'Cook safely', 2, 20, 'Lunch', new Date().toISOString(), '[]', '["Vegan"]', '{}', '', 'Advanced');
    const recipeId = Number(recipe.lastInsertRowid);
    assert.equal(db.prepare('SELECT difficulty FROM recipes WHERE id=?').get(recipeId).difficulty, 'Advanced');
    db.prepare('INSERT INTO family_meals(group_id,user_id,meal_date,meal_type,recipe_id,custom_title,created_at) VALUES(?,?,?,?,?,?,?)')
      .run(groupId, userId, '2026-12-04', 'Lunch', recipeId, '', new Date().toISOString());
    const restored = db.prepare("INSERT INTO recipes(user_id,title,description,ingredients,instructions,servings,minutes,category,source,created_at,allergens_json,dietary_tags_json,nutrition_json,image_path,difficulty) VALUES(?,?,?,?,?,?,?,?,'custom',?,?,?,?,?,?)")
      .run(userId, 'Restored soup', 'Backup', JSON.stringify([{name:'Carrot',qty:'1'}]), 'Stir and simmer', 2, 15, 'Lunch', new Date().toISOString(), '[]', '[]', '{}', '', 'Easy');
    assert.equal(db.prepare('SELECT difficulty FROM recipes WHERE id=?').get(Number(restored.lastInsertRowid)).difficulty, 'Easy');

    const familyItem = db.prepare('INSERT INTO family_shopping_items(group_id,added_by,name,quantity,category,checked,source,created_at,updated_at) VALUES(?,?,?,?,?,0,?,?,?)')
      .run(groupId, userId, 'Carrot', '2', 'Fruit & vegetables', 'plan', new Date().toISOString(), new Date().toISOString());
    const itemId = Number(familyItem.lastInsertRowid);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM family_shopping_items WHERE group_id=?').get(groupId).n, 1);
    db.prepare('UPDATE family_shopping_items SET checked=1,checked_by=?,updated_at=? WHERE id=? AND group_id=?')
      .run(userId, new Date().toISOString(), itemId, groupId);
    assert.equal(db.prepare('SELECT checked FROM family_shopping_items WHERE id=?').get(itemId).checked, 1);

    const offerInsert = db.prepare(`INSERT INTO price_imports(store_id,product_key,display,product,price,unit,category,details,valid_from,valid_until,source_name,source_url,checked_at,imported_by,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(store_id,product_key,valid_from,valid_until,source_url) DO UPDATE SET price=excluded.price,checked_at=excluded.checked_at`);
    const offer = ['netto', 'milk-1l', 'Milk 1 L', 'Milk', 12.5, '1 L', 'Dairy', '', '2026-12-01', '2026-12-10', 'Test flyer', 'https://example.test/flyer', '2026-12-04', userId, new Date().toISOString()];
    offerInsert.run(...offer);
    offerInsert.run(...offer.slice(0, 4), 11.5, ...offer.slice(5));
    assert.equal(db.prepare('SELECT price FROM price_imports WHERE store_id=? AND product_key=?').get('netto', 'milk-1l').price, 11.5);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM price_imports WHERE valid_from<=? AND valid_until>=?').get('2026-12-04', '2026-12-04').n, 1);

    const claimSql = 'INSERT OR IGNORE INTO daily_mission_claims(user_id,mission_date,mission_key,claimed_at) VALUES(?,?,?,?)';
    const first = db.prepare(claimSql).run(userId, '2026-12-04', 'recipe-one', new Date().toISOString());
    const second = db.prepare(claimSql).run(userId, '2026-12-04', 'recipe-one', new Date().toISOString());
    assert.equal(first.changes, 1);
    assert.equal(second.changes, 0);

    db.prepare('DELETE FROM family_shopping_items WHERE id=? AND group_id=?').run(itemId, groupId);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM family_shopping_items WHERE group_id=?').get(groupId).n, 0);
  } finally {
    db.close();
  }
});
