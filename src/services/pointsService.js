const { canAccess } = require('./catalogService');

// Покупка модели: списание, начисление автору и история меняются только вместе
function buy(db, user, model) {
  const run = db.transaction(() => {
    if (canAccess(db, user, model)) return { ok: true }; // уже куплена, своя или бесплатная

    // условие в UPDATE не даёт уйти в минус
    const paid = db
      .prepare('UPDATE users SET points = points - ? WHERE id = ? AND points >= ?')
      .run(model.price, user.id, model.price);
    if (!paid.changes) return { error: 'Не хватает баллов.' };
    db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(model.price, model.user_id);

    const record = db.prepare('INSERT INTO points_tx (user_id, model_id, amount, reason) VALUES (?, ?, ?, ?)');
    record.run(user.id, model.id, -model.price, 'download');
    record.run(model.user_id, model.id, model.price, 'reward');
    addDownload(db, user.id, model);
    return { ok: true };
  });
  // immediate: блокировка берётся сразу, два запроса не купят одно и то же дважды
  return run.immediate();
}

// Одна запись на пару «пользователь и модель»
function addDownload(db, userId, model) {
  db.prepare(`INSERT INTO downloads (user_id, model_id, price)
    SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM downloads WHERE user_id = ? AND model_id = ?)`)
    .run(userId, model.id, model.price, userId, model.id);
}

function history(db, userId) {
  return db
    .prepare(`SELECT t.amount, t.reason, t.created_at, t.model_id, m.title
      FROM points_tx t LEFT JOIN models m ON m.id = t.model_id
      WHERE t.user_id = ? ORDER BY t.id DESC LIMIT 100`)
    .all(userId);
}

module.exports = { buy, addDownload, history };
