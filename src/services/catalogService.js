const PAGE_SIZE = 8;
const FORMATS = ['stl', 'obj', 'step'];

const text = (value) => (typeof value === 'string' ? value.trim() : '');

// Разбирает параметры адреса, всё лишнее отбрасывает
function parseFilters(query) {
  const page = Number.parseInt(text(query.page), 10);
  return {
    q: text(query.q).slice(0, 100),
    category: text(query.category),
    format: FORMATS.includes(query.format) ? query.format : '',
    free: query.free === '1',
    page: page > 0 ? page : 1,
  };
}

// Строит WHERE только из фиксированных кусков, значения идут через параметры
function buildWhere({ q, category, format, free }) {
  const parts = [];
  const params = [];
  if (q) {
    // символы % и _ из запроса ищем буквально
    parts.push("lower_text(m.title) LIKE ? ESCAPE '\\'");
    params.push(`%${q.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`);
  }
  if (category) {
    parts.push('c.slug = ?');
    params.push(category);
  }
  if (format) {
    parts.push('m.format = ?');
    params.push(format);
  }
  if (free) parts.push('m.price = 0');
  return { where: parts.length ? `WHERE ${parts.join(' AND ')}` : '', params };
}

function listModels(db, filters) {
  const { where, params } = buildWhere(filters);
  const from = `FROM models m JOIN categories c ON c.id = m.category_id ${where}`;
  const total = db.prepare(`SELECT COUNT(*) ${from}`).pluck().get(...params);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  const items = db
    .prepare(`SELECT m.id, m.title, m.format, m.price, m.preview_path, c.name AS category
      ${from} ORDER BY m.id DESC LIMIT ? OFFSET ?`)
    .all(...params, PAGE_SIZE, (page - 1) * PAGE_SIZE);
  return { items, total, page, pages };
}

function getModel(db, id) {
  return db
    .prepare(`SELECT m.*, c.name AS category, u.username AS author
      FROM models m
      JOIN categories c ON c.id = m.category_id
      JOIN users u ON u.id = m.user_id
      WHERE m.id = ?`)
    .get(id);
}

function listCategories(db) {
  return db.prepare('SELECT id, name, slug FROM categories ORDER BY name').all();
}

// Файл (а значит и 3D-просмотр) открыт для бесплатных моделей, автора и купивших
function canAccess(db, user, model) {
  if (model.price === 0) return true;
  if (!user) return false;
  if (user.id === model.user_id) return true;
  return Boolean(db.prepare('SELECT 1 FROM downloads WHERE user_id = ? AND model_id = ?').get(user.id, model.id));
}

module.exports = { parseFilters, listModels, getModel, listCategories, canAccess, FORMATS, PAGE_SIZE };
