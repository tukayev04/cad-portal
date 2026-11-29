const { test } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { testApp } = require('./helpers');
const { seed } = require('../src/db/seed');
const catalog = require('../src/services/catalogService');

function setup() {
  const ctx = testApp();
  seed(ctx.db, { demoPassword: 'test-pass-123' });
  return ctx;
}
const find = (db, query) => catalog.listModels(db, catalog.parseFilters(query));

test('фильтры, поиск без учёта регистра и пагинация', () => {
  const { db } = setup();
  assert.strictEqual(find(db, {}).total, 10);
  assert.strictEqual(find(db, {}).items.length, 8);
  assert.strictEqual(find(db, { page: '2' }).items.length, 2);
  assert.strictEqual(find(db, { page: '99' }).page, 2);
  assert.strictEqual(find(db, { category: 'gears' }).total, 2);
  assert.strictEqual(find(db, { format: 'obj' }).total, 2);
  assert.strictEqual(find(db, { free: '1' }).total, 3);
  assert.strictEqual(find(db, { q: 'ШЕСТЕРНЯ' }).total, 1);
  assert.strictEqual(find(db, { q: '%' }).total, 0);
  assert.strictEqual(find(db, { q: ['a'], format: 'exe' }).total, 10);
});

test('страницы каталога и модели открываются', async () => {
  const { app } = setup();
  assert.match((await request(app).get('/?category=decor')).text, /Ваза спиральная/);
  assert.match((await request(app).get('/models/1')).text, /Прямозубая шестерня/);
  assert.strictEqual((await request(app).get('/models/999')).status, 404);
});
