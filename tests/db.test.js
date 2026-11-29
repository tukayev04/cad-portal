const { test } = require('node:test');
const assert = require('node:assert');
const { openDb } = require('../src/db');
const { migrate } = require('../src/db/migrate');
const { seed } = require('../src/db/seed');

function freshDb() {
  const db = openDb(':memory:');
  migrate(db);
  seed(db, { demoPassword: 'test-pass-123' });
  return db;
}

const count = (db, table) => db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get();

test('повторные миграция и сиды ничего не дублируют', () => {
  const db = freshDb();
  assert.deepStrictEqual(migrate(db), []);
  assert.strictEqual(seed(db, { demoPassword: 'test-pass-123' }), false);
  assert.strictEqual(count(db, 'categories'), 5);
  assert.strictEqual(count(db, 'models'), 10);
  assert.strictEqual(count(db, 'users'), 1);
});

test('ограничения БД не дают испортить данные', () => {
  const db = freshDb();
  assert.throws(() => db.prepare('UPDATE users SET points = -1').run(), /CHECK/);
  assert.throws(() => db.prepare('UPDATE models SET category_id = 999').run(), /FOREIGN KEY/);
  assert.throws(() => db.prepare('DELETE FROM categories').run(), /FOREIGN KEY/);
});
