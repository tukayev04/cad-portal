const { Router } = require('express');
const catalog = require('../services/catalogService');

module.exports = function catalogRouter(db, uploadsDir) {
  const router = Router();

  router.get('/', (req, res) => {
    const filters = catalog.parseFilters(req.query);
    const result = catalog.listModels(db, filters);

    // Ссылка на другую страницу с теми же фильтрами
    const pageUrl = (page) => {
      const params = new URLSearchParams();
      for (const key of ['q', 'category', 'format']) {
        if (filters[key]) params.set(key, filters[key]);
      }
      if (filters.free) params.set('free', '1');
      params.set('page', page);
      return `/?${params}`;
    };

    res.render('index', {
      title: 'Каталог',
      filters,
      ...result,
      pageUrl,
      categories: catalog.listCategories(db),
      formats: catalog.FORMATS,
    });
  });

  router.get('/models/:id', (req, res, next) => {
    const model = catalog.getModel(db, Number(req.params.id));
    if (!model) return next(); // дальше сработает страница 404
    res.render('model', { title: model.title, model, canView: catalog.canAccess(db, req.user, model) });
  });

  router.get('/models/:id/file', (req, res, next) => {
    const model = catalog.getModel(db, Number(req.params.id));
    if (!model) return next();
    if (!catalog.canAccess(db, req.user, model)) return res.sendStatus(403);
    res.type('application/octet-stream');
    res.sendFile(model.file_path, { root: uploadsDir }, (err) => {
      if (err && !res.headersSent) next(); // файла нет на диске
    });
  });

  return router;
};
