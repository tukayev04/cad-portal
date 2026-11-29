// Приложение с чистой БД в памяти и временной папкой загрузок
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');
const { openDb } = require('../src/db');
const { migrate } = require('../src/db/migrate');

function testApp() {
  const db = openDb(':memory:');
  migrate(db);
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-test-'));
  process.on('exit', () => fs.rmSync(uploadsDir, { recursive: true, force: true }));
  return { db, uploadsDir, app: createApp(db, { sessionSecret: 'test-secret', uploadsDir }) };
}

module.exports = { testApp };
