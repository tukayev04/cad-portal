const fs = require('node:fs');
const path = require('node:path');
const { openDb } = require('./index');

const migrationsDir = path.join(__dirname, '..', '..', 'db', 'migrations');

// Применяет новые .sql файлы по порядку имён и возвращает их список
function migrate(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id         INTEGER PRIMARY KEY,
    name       TEXT NOT NULL UNIQUE,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  const done = new Set(db.prepare('SELECT name FROM schema_migrations').pluck().all());
  const pending = fs.readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql') && !done.has(name))
    .sort();

  for (const name of pending) {
    const sql = fs.readFileSync(path.join(migrationsDir, name), 'utf8');
    // транзакция: миграция применяется целиком или никак
    db.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(name);
    })();
  }
  return pending;
}

if (require.main === module) {
  const db = openDb();
  const applied = migrate(db);
  console.log(applied.length ? `Применено: ${applied.join(', ')}` : 'Новых миграций нет');
  db.close();
}

module.exports = { migrate };
