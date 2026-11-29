// Приложение с чистой БД в памяти для тестов
const { createApp } = require('../src/app');
const { openDb } = require('../src/db');
const { migrate } = require('../src/db/migrate');

function testApp(options = {}) {
  const db = openDb(':memory:');
  migrate(db);
  return { db, app: createApp(db, { sessionSecret: 'test-secret', ...options }) };
}

module.exports = { testApp };
