const { Router } = require('express');
const auth = require('../services/authService');

// Поля формы всегда строки, даже если прислали массив
const text = (value) => (typeof value === 'string' ? value.trim() : '');
const raw = (value) => (typeof value === 'string' ? value : '');

module.exports = function authRouter(db) {
  const router = Router();

  const showRegister = (res, values = {}, error = null) =>
    res.status(error ? 400 : 200).render('register', { title: 'Регистрация', values, error });
  const showLogin = (res, values = {}, error = null) =>
    res.status(error ? 400 : 200).render('login', { title: 'Вход', values, error });

  router.get('/register', (req, res) => showRegister(res));
  router.get('/login', (req, res) => showLogin(res));

  router.post('/register', async (req, res) => {
    const body = req.body || {};
    const data = { email: text(body.email), username: text(body.username), password: raw(body.password) };
    const { userId, error } = await auth.register(db, data);
    if (error) return showRegister(res, data, error);
    req.session.userId = userId;
    res.redirect('/');
  });

  router.post('/login', async (req, res) => {
    const body = req.body || {};
    const email = text(body.email);
    const userId = await auth.login(db, email, raw(body.password));
    if (!userId) return showLogin(res, { email }, 'Неверный email или пароль.');
    req.session.userId = userId;
    res.redirect('/');
  });

  router.post('/logout', (req, res) => {
    req.session = null;
    res.redirect('/');
  });

  return router;
};
