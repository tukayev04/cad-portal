const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const defaultFile = path.join(__dirname, '..', '..', 'data', 'app.db');

function openDb(file = process.env.DB_FILE || defaultFile) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('foreign_keys = ON'); // явно включаем проверку связей
  // встроенный lower() не понимает кириллицу, поиск по названию идёт через эту функцию
  db.function('lower_text', { deterministic: true }, (s) => String(s).toLowerCase());
  return db;
}

module.exports = { openDb };
