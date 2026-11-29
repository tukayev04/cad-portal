const { test } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { testApp } = require('./helpers');
const { seed } = require('../src/db/seed');
const { writeSampleFiles } = require('../src/db/sampleModels');

async function setup() {
  const ctx = testApp();
  seed(ctx.db, { demoPassword: 'test-pass-123' });
  writeSampleFiles(ctx.db, ctx.uploadsDir);
  const buyer = request.agent(ctx.app);
  await buyer.post('/register').type('form')
    .send({ email: 'buyer@example.com', username: 'buyer', password: 'test-pass-123' });
  const balance = (name) => ctx.db.prepare('SELECT points FROM users WHERE username = ?').pluck().get(name);
  const count = (table) => ctx.db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get();
  return { ...ctx, buyer, balance, count };
}

test('покупка списывает баллы один раз и начисляет автору', async () => {
  const { buyer, balance, count } = await setup();
  // модель 1 стоит 20 баллов; до покупки скачать нельзя
  assert.strictEqual((await buyer.get('/models/1/download')).status, 302);

  await buyer.post('/models/1/buy');
  await buyer.post('/models/1/buy');
  assert.strictEqual(balance('buyer'), 80);
  assert.strictEqual(balance('demo'), 120);
  assert.strictEqual(count('downloads'), 1);
  assert.strictEqual(count('points_tx'), 4); // два стартовых, покупка и начисление

  const file = await buyer.get('/models/1/download');
  assert.strictEqual(file.status, 200);
  assert.match(file.headers['content-disposition'], /attachment/);
  assert.match((await buyer.get('/points')).text, /Покупка/);
});

test('без баллов покупка не проходит и ничего не меняет', async () => {
  const { db, buyer, balance, count } = await setup();
  db.prepare("UPDATE users SET points = 10 WHERE username = 'buyer'").run();
  assert.strictEqual((await buyer.post('/models/1/buy')).status, 400);
  assert.strictEqual(balance('buyer'), 10);
  assert.strictEqual(balance('demo'), 100);
  assert.strictEqual(count('downloads'), 0);
});

test('если запись истории падает, баллы откатываются', async () => {
  const { db, buyer, balance } = await setup();
  db.exec("CREATE TRIGGER fail_reward BEFORE INSERT ON points_tx WHEN NEW.reason = 'reward' BEGIN SELECT RAISE(ABORT, 'test'); END");
  const original = console.error;
  console.error = () => {}; // ожидаемая ошибка не засоряет вывод
  try {
    assert.strictEqual((await buyer.post('/models/1/buy')).status, 500);
  } finally {
    console.error = original;
  }
  assert.strictEqual(balance('buyer'), 100);
  assert.strictEqual(balance('demo'), 100);
});

test('гость скачивает только бесплатное', async () => {
  const { app } = await setup();
  assert.strictEqual((await request(app).get('/models/3/download')).status, 200);
  assert.strictEqual((await request(app).get('/models/1/download')).status, 302);
  assert.strictEqual((await request(app).post('/models/1/buy')).headers.location, '/login');
});
