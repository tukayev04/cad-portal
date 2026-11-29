const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');
const { testApp } = require('./helpers');
const { seed } = require('../src/db/seed');

const stl = Buffer.from('solid a\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid a\n');
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

async function setup() {
  const ctx = testApp();
  seed(ctx.db, { demoPassword: 'test-pass-123' });
  const agent = request.agent(ctx.app);
  await agent.post('/login').type('form').send({ email: 'demo@example.com', password: 'test-pass-123' });
  return { ...ctx, agent };
}

const upload = (agent, file, name) => agent.post('/upload')
  .field('title', 'Тестовая деталь').field('category_id', '1').field('price', '5')
  .attach('model', file, name);

const listed = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir) : []);

test('загрузка модели с превью', async () => {
  const { db, agent, uploadsDir } = await setup();
  const res = await upload(agent, stl, 'part.STL').attach('preview', png, 'p.png');
  assert.strictEqual(res.status, 302);

  const model = db.prepare('SELECT * FROM models ORDER BY id DESC').get();
  assert.strictEqual(model.format, 'stl');
  assert.strictEqual(model.price, 5);
  assert.ok(fs.existsSync(path.join(uploadsDir, model.file_path)));
  assert.strictEqual((await agent.get(`/previews/${path.basename(model.preview_path)}`)).status, 200);
  // сам файл модели напрямую не открывается
  assert.strictEqual((await agent.get(`/previews/../${model.file_path}`)).status, 404);
});

test('неподходящие файлы отклоняются и не остаются на диске', async () => {
  const { db, agent, uploadsDir } = await setup();
  assert.strictEqual((await upload(agent, Buffer.from('это не модель'), 'a.stl')).status, 400);
  assert.strictEqual((await upload(agent, stl, 'a.exe')).status, 400);
  assert.strictEqual((await upload(agent, stl, 'a.step')).status, 400);
  assert.strictEqual((await upload(agent, stl, 'a.stl').attach('preview', stl, 'p.png')).status, 400);
  assert.strictEqual(db.prepare('SELECT COUNT(*) FROM models').pluck().get(), 10);
  assert.deepStrictEqual(listed(path.join(uploadsDir, 'tmp')), []);
  assert.deepStrictEqual(listed(path.join(uploadsDir, 'files')), []);
});

test('гость не может загружать', async () => {
  const { app } = testApp();
  assert.strictEqual((await request(app).get('/upload')).headers.location, '/login');
});
