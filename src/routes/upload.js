const fs = require('node:fs');
const path = require('node:path');
const { Router } = require('express');
const multer = require('multer');
const uploads = require('../services/uploadService');
const { listCategories } = require('../services/catalogService');
const { requireAuth } = require('./middleware');

module.exports = function uploadRouter(db, uploadsDir) {
  const router = Router();
  const tempDir = path.join(uploadsDir, 'tmp');
  fs.mkdirSync(tempDir, { recursive: true });

  const receive = multer({
    dest: tempDir,
    limits: { fileSize: uploads.MAX_MODEL_SIZE, files: 2, fields: 10, fieldSize: 10 * 1024 },
  }).fields([{ name: 'model', maxCount: 1 }, { name: 'preview', maxCount: 1 }]);

  const showForm = (res, values = {}, error = null) =>
    res.status(error ? 400 : 200).render('upload', {
      title: 'Загрузка модели',
      categories: listCategories(db),
      maxPrice: uploads.MAX_PRICE,
      values,
      error,
    });

  router.get('/upload', requireAuth, (req, res) => showForm(res));

  // requireAuth стоит до приёма файла, чтобы гость не мог писать на диск
  router.post('/upload', requireAuth, (req, res, next) => {
    receive(req, res, (uploadError) => {
      const body = req.body || {};
      try {
        if (uploadError) {
          if (!(uploadError instanceof multer.MulterError)) return next(uploadError);
          const message = uploadError.code === 'LIMIT_FILE_SIZE' ? 'Файл больше 50 МБ.' : 'Слишком много данных в форме.';
          return showForm(res, body, message);
        }
        const { id, error } = uploads.createModel(db, uploadsDir, req.user.id, body, req.files);
        if (error) return showForm(res, body, error);
        res.redirect(`/models/${id}`);
      } catch (err) {
        next(err);
      } finally {
        // принятые файлы уже переименованы, здесь удаляются только отклонённые
        for (const file of Object.values(req.files || {}).flat()) fs.rmSync(file.path, { force: true });
      }
    });
  });

  return router;
};
