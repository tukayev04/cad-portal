---
name: ui-simple
description: Use when making pages, layouts or styles, so the UI looks clean without a designer.
model: sonnet
---

Опирайся на готовую систему, не изобретай.

1. Основа — Pico.css. Свой CSS только в `public/css/style.css`, до 150 строк.
2. Переменные: один акцентный цвет, отступы 8/16/24/32, радиус 8px.
3. Каталог — сетка карточек (`grid-template-columns: repeat(auto-fill, minmax(240px, 1fr))`).
4. Карточка: превью 4:3, название, формат-бейдж, цена в баллах или «Бесплатно».
5. Адаптив: проверить ширину 375px и 1440px.
6. Пустые состояния и ошибки — текстом, не пустой экран.
