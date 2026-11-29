const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');
const occtimportjs = require('occt-import-js');
const { testApp } = require('./helpers');
const { seed } = require('../src/db/seed');
const { writeSampleFiles } = require('../src/db/sampleModels');
const { isModelContent } = require('../src/services/uploadService');

const fixture = (name) => fs.readFileSync(path.join(__dirname, 'fixtures', name));

function setup() {
  const ctx = testApp();
  seed(ctx.db, { demoPassword: 'test-pass-123' });
  writeSampleFiles(ctx.db, ctx.uploadsDir);
  return ctx;
}

test('все демо-файлы проходят проверку, а STEP читается', async () => {
  const { db, uploadsDir } = setup();
  const occt = await occtimportjs();
  const files = db.prepare('SELECT file_path, format FROM models').all()
    .map((m) => [m.format, fs.readFileSync(path.join(uploadsDir, m.file_path))])
    .concat(['stl', 'obj', 'step'].map((f) => [f, fixture(`cube.${f}`)]));
  for (const [format, data] of files) {
    assert.ok(isModelContent(data, format), format);
    if (format !== 'step') continue;
    const result = occt.ReadStepFile(new Uint8Array(data), null);
    assert.ok(result.success);
    assert.ok(result.meshes[0].index.array.length >= 36);
  }
});

test('файл открыт для бесплатной модели и закрыт для платной', async () => {
  const { app } = setup();
  assert.strictEqual((await request(app).get('/models/3/file')).status, 200);
  assert.strictEqual((await request(app).get('/models/1/file')).status, 403);
  assert.match((await request(app).get('/models/3')).text, /id="viewer"/);
  assert.doesNotMatch((await request(app).get('/models/1')).text, /id="viewer"/);

  const author = request.agent(app);
  await author.post('/login').type('form').send({ email: 'demo@example.com', password: 'test-pass-123' });
  assert.strictEqual((await author.get('/models/1/file')).status, 200);
});

test('библиотеки просмотрщика отдаются сервером', async () => {
  const { app } = setup();
  const urls = [
    '/vendor/three/build/three.module.js',
    '/vendor/three/examples/jsm/loaders/STLLoader.js',
    '/vendor/occt/occt-import-js.wasm',
  ];
  for (const url of urls) assert.strictEqual((await request(app).get(url)).status, 200, url);
});
