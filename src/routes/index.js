const { Router } = require('express');
const catalog = require('../services/catalogService');

module.exports = function catalogRouter(db) {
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
    res.render('model', { title: model.title, model });
  });

  return router;
};
