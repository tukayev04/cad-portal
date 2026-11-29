---
name: db-schema
description: Use when creating or changing database tables, migrations, seeds or SQL queries.
---

Объясняй решения одной строкой рядом с кодом.

1. Новая миграция = новый файл `db/migrations/NNN_name.sql`, старые не править.
2. У каждой таблицы: `id INTEGER PRIMARY KEY`, `created_at TEXT DEFAULT CURRENT_TIMESTAMP`.
3. Внешние ключи с `ON DELETE` (CASCADE или RESTRICT — выбери и поясни).
4. Индексы на поля фильтров и поиска (category_id, format, title).
5. Деньги/баллы — INTEGER, операции через `db.transaction()`.
6. Только параметризованные запросы (`?`), никакой склейки строк.
7. После изменения: запусти миграцию на чистой БД и тест на сервис.
8. В конце выведи схему таблиц в виде короткой таблицы markdown.
