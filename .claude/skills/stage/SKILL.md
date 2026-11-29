---
name: stage
description: Run one project stage from PROMPT.md by number — plan briefly, implement, test, report.
argument-hint: [номер этапа]
disable-model-invocation: true
---

Выполни этап $ARGUMENTS из PROMPT.md.

1. Прочитай только этот этап в PROMPT.md. CLAUDE.md уже в контексте — не перечитывай.
2. Найди затронутые файлы через поиск (Grep/Glob), не открывая весь проект.
3. Выведи план: до 7 пунктов, каждый — файл + что меняется. Сразу выполняй, не жди
   подтверждения (кроме удаления данных).
4. Используй профильный скилл, если этап про БД (db-schema), UI (ui-simple) или 3D (cad-viewer).
5. Запусти тесты только затронутого модуля. Красные — чини, пока не станут зелёными.
6. Сделай git commit с сообщением `stage $ARGUMENTS: <кратко>`.
7. Заверши по формату short-report.
