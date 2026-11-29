const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const MAX_MODEL_SIZE = 50 * 1024 * 1024;
const MAX_PREVIEW_SIZE = 5 * 1024 * 1024;
const MAX_PRICE = 1000;
const EXTENSIONS = { '.stl': 'stl', '.obj': 'obj', '.step': 'step', '.stp': 'step' };

const text = (value) => (typeof value === 'string' ? value.trim() : '');

// Проверяет содержимое, а не только расширение
function isModelContent(buffer, format) {
  const head = buffer.subarray(0, 4096).toString('latin1');
  if (format === 'step') return head.trimStart().startsWith('ISO-10303-21');
  if (format === 'obj') {
    return !head.includes('\0') && /^v\s+-?[\d.]/m.test(buffer.toString('latin1'));
  }
  // бинарный STL: 80 байт заголовка, число треугольников, по 50 байт на каждый
  if (buffer.length >= 134 && 84 + buffer.readUInt32LE(80) * 50 === buffer.length) return true;
  return head.trimStart().startsWith('solid') && buffer.includes('facet');
}

// Тип картинки по первым байтам
function imageExtension(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return '.jpg';
  if (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') return '.webp';
  return null;
}

function validateFields(db, body) {
  const data = {
    title: text(body.title),
    description: text(body.description),
    categoryId: Number(text(body.category_id)),
    price: text(body.price) === '' ? 0 : Number(text(body.price)),
  };
  if (data.title.length < 3 || data.title.length > 100) return { error: 'Название: от 3 до 100 символов.' };
  if (data.description.length > 2000) return { error: 'Описание: не длиннее 2000 символов.' };
  if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(data.categoryId)) return { error: 'Выберите категорию.' };
  if (!Number.isInteger(data.price) || data.price < 0 || data.price > MAX_PRICE) {
    return { error: `Цена: целое число от 0 до ${MAX_PRICE}.` };
  }
  return { data };
}

// Переносит временный файл в папку под случайным именем и возвращает путь внутри uploads
function store(uploadsDir, folder, tempPath, extension) {
  const relative = `${folder}/${crypto.randomUUID()}${extension}`;
  fs.mkdirSync(path.join(uploadsDir, folder), { recursive: true });
  fs.renameSync(tempPath, path.join(uploadsDir, relative));
  return relative;
}

// Возвращает { id } или { error }; временные файлы удаляет вызывающий код
function createModel(db, uploadsDir, userId, body, files = {}) {
  const { data, error } = validateFields(db, body);
  if (error) return { error };

  const model = files.model?.[0];
  if (!model) return { error: 'Приложите файл модели.' };
  const format = EXTENSIONS[path.extname(model.originalname).toLowerCase()];
  if (!format || !isModelContent(fs.readFileSync(model.path), format)) {
    return { error: 'Нужен настоящий файл STL, OBJ или STEP.' };
  }

  const preview = files.preview?.[0];
  let previewExtension = null;
  if (preview) {
    previewExtension = preview.size <= MAX_PREVIEW_SIZE && imageExtension(fs.readFileSync(preview.path));
    if (!previewExtension) return { error: 'Превью: PNG, JPG или WEBP до 5 МБ.' };
  }

  const filePath = store(uploadsDir, 'files', model.path, `.${format}`);
  const previewPath = preview ? store(uploadsDir, 'previews', preview.path, previewExtension) : null;
  const id = db
    .prepare(`INSERT INTO models
      (user_id, category_id, title, description, format, price, file_path, preview_path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(userId, data.categoryId, data.title, data.description, format, data.price, filePath, previewPath)
    .lastInsertRowid;
  return { id: Number(id) };
}

module.exports = { createModel, isModelContent, imageExtension, MAX_MODEL_SIZE, MAX_PRICE };
