---
name: db-schema
description: Use when creating or changing database tables, migrations, seeds or SQL queries.
---

Проектируй самую простую схему, которая решает задачу.
Каждое неочевидное решение (тип поля, индекс, `ON DELETE`, транзакция) поясняй
комментарием в одну строку рядом с кодом: что сделано и зачем.

1. Новая миграция = новый файл `db/migrations/NNN_name.sql`, старые не править.
2. У каждой таблицы: `id INTEGER PRIMARY KEY`, `created_at TEXT DEFAULT CURRENT_TIMESTAMP`.
3. Внешние ключи с `ON DELETE` (CASCADE или RESTRICT — выбери и поясни).
4. Индексы на поля фильтров и поиска (category_id, format, title).
5. Деньги/баллы — INTEGER, операции через `db.transaction()`.
6. Только параметризованные запросы (`?`), никакой склейки строк.
7. После изменения: запусти миграцию на чистой БД и тест на сервис.
8. В конце выведи схему таблиц в виде короткой таблицы markdown.
