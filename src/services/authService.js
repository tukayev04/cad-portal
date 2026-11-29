const bcrypt = require('bcrypt');

const ROUNDS = 10;
const START_POINTS = 100;
// Хеш-пустышка: вход с неизвестным email занимает столько же времени
const dummyHash = bcrypt.hashSync('dummy-password', ROUNDS);

function validate({ email, username, password }) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return 'Укажите корректный email.';
  if (username.length < 2 || username.length > 40) return 'Имя: от 2 до 40 символов.';
  if (password.length < 8) return 'Пароль: минимум 8 символов.';
  // bcrypt учитывает только первые 72 байта
  if (Buffer.byteLength(password) > 72) return 'Пароль слишком длинный.';
  return null;
}

// Возвращает { userId } или { error }
async function register(db, data) {
  const error = validate(data);
  if (error) return { error };

  const hash = await bcrypt.hash(data.password, ROUNDS);
  try {
    // пользователь и запись о стартовых баллах создаются вместе
    const userId = db.transaction(() => {
      const id = db
        .prepare('INSERT INTO users (email, username, password_hash, points) VALUES (?, ?, ?, ?)')
        .run(data.email, data.username, hash, START_POINTS).lastInsertRowid;
      db.prepare('INSERT INTO points_tx (user_id, amount, reason) VALUES (?, ?, ?)')
        .run(id, START_POINTS, 'signup');
      return Number(id);
    })();
    return { userId };
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') return { error: 'Этот email уже зарегистрирован.' };
    throw err;
  }
}

// Возвращает id пользователя или null
async function login(db, email, password) {
  const user = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email);
  const ok = await bcrypt.compare(password, user ? user.password_hash : dummyHash);
  return user && ok ? user.id : null;
}

module.exports = { register, login, ROUNDS };
