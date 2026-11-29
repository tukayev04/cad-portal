CREATE TABLE users (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE, -- NOCASE: A@x.ru и a@x.ru это один адрес
  username      TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  points        INTEGER NOT NULL DEFAULT 100 CHECK (points >= 0), -- баланс не уходит в минус
  created_at    TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categories (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  slug       TEXT NOT NULL UNIQUE, -- для фильтра в адресе: ?category=gears
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE models (
  id           INTEGER PRIMARY KEY,
  -- RESTRICT: автора и категорию с моделями нельзя случайно удалить
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  category_id  INTEGER NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  title        TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  format       TEXT NOT NULL CHECK (format IN ('stl', 'obj', 'step')),
  price        INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0), -- в баллах, 0 = бесплатно
  file_path    TEXT NOT NULL,
  preview_path TEXT, -- превью может не быть
  created_at   TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE downloads (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,   -- история уходит вместе с пользователем
  model_id   INTEGER NOT NULL REFERENCES models (id) ON DELETE RESTRICT, -- скачанную модель не удалить: потеряется история
  price      INTEGER NOT NULL CHECK (price >= 0), -- цена на момент скачивания
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE points_tx (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,  -- история принадлежит пользователю
  model_id   INTEGER REFERENCES models (id) ON DELETE RESTRICT,         -- пусто для стартовых баллов
  amount     INTEGER NOT NULL CHECK (amount <> 0), -- плюс = начисление, минус = списание
  reason     TEXT NOT NULL CHECK (reason IN ('signup', 'download', 'reward')),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Индексы под фильтры и поиск каталога
CREATE INDEX idx_models_category ON models (category_id);
CREATE INDEX idx_models_format ON models (format);
CREATE INDEX idx_models_title ON models (title); -- помогает сортировке, но не поиску LIKE '%...%'
-- Индексы под внешние ключи: история пользователя и проверки при удалении
CREATE INDEX idx_models_user ON models (user_id);
CREATE INDEX idx_downloads_user ON downloads (user_id);
CREATE INDEX idx_downloads_model ON downloads (model_id);
CREATE INDEX idx_points_tx_user ON points_tx (user_id);
CREATE INDEX idx_points_tx_model ON points_tx (model_id);
