const path = require('node:path');
const express = require('express');
const cookieSession = require('cookie-session');
const catalogRouter = require('./routes');
const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const uploadRouter = require('./routes/upload');
const pointsRouter = require('./routes/points');
const { loadUser } = require('./routes/middleware');

const root = path.join(__dirname, '..');

function createApp(db, { sessionSecret, uploadsDir = path.join(root, 'uploads') }) {
  uploadsDir = path.resolve(uploadsDir); // sendFile нужен абсолютный путь
  const app = express();
  const production = process.env.NODE_ENV === 'production';
  if (production) app.set('trust proxy', 1); // за прокси хостинга, иначе secure-cookie не выдаётся

  app.set('view engine', 'ejs');
  app.set('views', path.join(root, 'views'));

  app.use(express.static(path.join(root, 'public')));
  // Pico.css отдаём прямо из пакета, без CDN и копирования
  app.use('/vendor/pico', express.static(path.dirname(require.resolve('@picocss/pico/css/pico.min.css'))));
  // библиотеки 3D тоже из пакетов
  app.use('/vendor/three', express.static(path.join(path.dirname(require.resolve('three')), '..')));
  app.use('/vendor/occt', express.static(path.dirname(require.resolve('occt-import-js'))));
  app.use('/api/health', healthRouter);
  // открыты только превью; сами модели отдаются через проверку прав
  app.use('/previews', express.static(path.join(uploadsDir, 'previews')));

  app.use(express.urlencoded({ extended: false }));
  app.use(cookieSession({
    name: 'session',
    secret: sessionSecret,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: 'lax', // чужой сайт не отправит наши POST-формы с этой cookie
    secure: production,
  }));
  app.use(loadUser(db));

  app.use('/', catalogRouter(db, uploadsDir));
  app.use('/', authRouter(db));
  app.use('/', uploadRouter(db, uploadsDir));
  app.use('/', pointsRouter(db, uploadsDir));

  app.use((req, res) => {
    res.status(404).render('error', { title: 'Не найдено', message: 'Такой страницы нет.' });
  });
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).render('error', { title: 'Ошибка', message: 'Что-то пошло не так. Попробуйте ещё раз.' });
  });

  return app;
}

module.exports = { createApp };
