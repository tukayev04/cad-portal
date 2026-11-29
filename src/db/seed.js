const { openDb } = require('./index');
const { migrate } = require('./migrate');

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

// Заполняет только пустую БД, повторный запуск ничего не дублирует
function seed(db) {
  if (db.prepare('SELECT 1 FROM users LIMIT 1').get()) return false;

  // транзакция: при ошибке не останется половины данных
  db.transaction(() => {
    // '!' не является bcrypt-хешем, поэтому войти под этим пользователем нельзя
    const userId = db
      .prepare('INSERT INTO users (email, username, password_hash) VALUES (?, ?, ?)')
      .run('demo@example.com', 'demo', '!').lastInsertRowid;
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
      // самих файлов пока нет, путь — заглушка
      addModel.run(userId, categoryIds[slug], title, format, price, `uploads/seed/${i + 1}.${format}`);
    });
  })();
  return true;
}

if (require.main === module) {
  const db = openDb();
  migrate(db);
  console.log(seed(db) ? 'Сиды добавлены' : 'В БД уже есть данные, сиды пропущены');
  db.close();
}

module.exports = { seed };
