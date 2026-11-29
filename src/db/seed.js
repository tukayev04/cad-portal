const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const bcrypt = require('bcrypt');
const { openDb } = require('./index');
const { migrate } = require('./migrate');
const { writeSampleFiles } = require('./sampleModels');

const categories = [
  ['Шестерни и передачи', 'gears'],
  ['Крепёж', 'fasteners'],
  ['Корпуса', 'enclosures'],
  ['Инструменты', 'tools'],
  ['Декор', 'decor'],
];

// название, категория, формат, цена в баллах
const models = [
  ['Прямозубая шестерня M2', 'gears', 'step', 20],
  ['Червячная пара', 'gears', 'stl', 30],
  ['Болт M8', 'fasteners', 'step', 0],
  ['Гайка-барашек', 'fasteners', 'stl', 0],
  ['Корпус для Raspberry Pi', 'enclosures', 'stl', 25],
  ['Коробка для датчика', 'enclosures', 'obj', 10],
  ['Держатель паяльника', 'tools', 'stl', 15],
  ['Струбцина', 'tools', 'step', 40],
  ['Ваза спиральная', 'decor', 'obj', 5],
  ['Подставка для телефона', 'decor', 'stl', 0],
];

const passwordsFile = path.join(__dirname, '..', '..', 'local-passwords.txt');

// Пароль демо-аккаунта: из DEMO_PASSWORD, иначе случайный и записывается в локальный файл
function demoHash(password) {
  let value = password;
  if (!value) {
    value = crypto.randomBytes(9).toString('base64url');
    fs.writeFileSync(passwordsFile,`Демо-аккаунт: demo@example.com
Пароль: ${value}
`);
  }
  return bcrypt.hashSync(value, 10);
}

// Заполняет только пустую БД, повторный запуск ничего не дублирует
function seed(db, { demoPassword = process.env.DEMO_PASSWORD } = {}) {
  // демо-пользователь из ранней версии сидов был без пароля
  const old = db.prepare("SELECT id FROM users WHERE email = 'demo@example.com' AND password_hash = '!'").get();
  if (old) db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(demoHash(demoPassword), old.id);
  if (db.prepare('SELECT 1 FROM users LIMIT 1').get()) return false;

  // транзакция: при ошибке не останется половины данных
  db.transaction(() => {
    const userId = db
      .prepare('INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)')
      .run('demo@example.com', 'demo', demoHash(demoPassword)).lastInsertRowid;
    db.prepare('INSERT INTO points_tx (user_id, amount, reason) VALUES (?, ?, ?)')
      .run(userId, 100, 'signup');

    const addCategory = db.prepare('INSERT INTO categories (name, slug) VALUES (?, ?)');
    const categoryIds = {};
    for (const [name, slug] of categories) {
      categoryIds[slug] = addCategory.run(name, slug).lastInsertRowid;
    }

    const addModel = db.prepare(`INSERT INTO models
      (user_id, category_id, title, format, price, file_path)
      VALUES (?, ?, ?, ?, ?, ?)`);
    models.forEach(([title, slug, format, price], i) => {
      // путь внутри папки uploads; сам файл создаёт writeSampleFiles
      addModel.run(userId, categoryIds[slug], title, format, price, `seed/${i + 1}.${format}`);
    });
  })();
  return true;
}

if (require.main === module) {
  const db = openDb();
  migrate(db);
  console.log(seed(db) ? 'Сиды добавлены' : 'В БД уже есть данные, сиды пропущены');
  writeSampleFiles(db, path.resolve(process.env.UPLOADS_DIR || path.join(__dirname, '..', '..', 'uploads')));
  db.close();
}

module.exports = { seed };
