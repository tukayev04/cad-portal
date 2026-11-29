// Кладёт текущего пользователя в req.user и в шаблоны
function loadUser(db) {
  const find = db.prepare('SELECT id, email, username, points FROM users WHERE id = ?');
  return (req, res, next) => {
    req.user = req.session.userId ? find.get(req.session.userId) : undefined;
    res.locals.user = req.user || null;
    next();
  };
}

function requireAuth(req, res, next) {
  if (req.user) return next();
  res.redirect('/login');
}

module.exports = { loadUser, requireAuth };
