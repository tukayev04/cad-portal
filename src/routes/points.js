const path = require('node:path');
const { Router } = require('express');
const catalog = require('../services/catalogService');
const points = require('../services/pointsService');
const { requireAuth } = require('./middleware');

module.exports = function pointsRouter(db, uploadsDir) {
  const router = Router();

  router.get('/points', requireAuth, (req, res) => {
    res.render('points', { title: 'Мои баллы', rows: points.history(db, req.user.id) });
  });

  router.post('/models/:id/buy', requireAuth, (req, res, next) => {
    const model = catalog.getModel(db, Number(req.params.id));
    if (!model) return next();
    const { error } = points.buy(db, req.user, model);
    if (error) return res.status(400).render('error', { title: 'Покупка не прошла', message: error });
    res.redirect(`/models/${model.id}`);
  });

  router.get('/models/:id/download', (req, res, next) => {
    const model = catalog.getModel(db, Number(req.params.id));
    if (!model) return next();
    if (!catalog.canAccess(db, req.user, model)) return res.redirect(`/models/${model.id}`);
    // своё скачивание в историю не пишем
    if (req.user && req.user.id !== model.user_id) points.addDownload(db, req.user.id, model);
    const name = `${model.title.replace(/[\\/:*?"<>|]/g, '_')}${path.extname(model.file_path)}`;
    res.download(model.file_path, name, { root: uploadsDir }, (err) => {
      if (err && !res.headersSent) next();
    });
  });

  return router;
};
