---
name: cad-viewer
description: Use when building or fixing the in-browser 3D viewer for STL, OBJ or STEP files.
---

1. Один модуль `public/js/viewer.js`, экспорт `initViewer(container, fileUrl, format)`.
2. STL — STLLoader, OBJ — OBJLoader, STEP — occt-import-js (wasm, грузить лениво).
3. OrbitControls, авто-центрирование и масштаб по bounding box.
4. Кнопки: сброс вида, каркас (wireframe), фон светлый/тёмный.
5. Индикатор загрузки и понятная ошибка, если файл не читается.
6. Освобождай память (dispose геометрий/материалов) при уходе со страницы.
7. Проверь на одном маленьком файле каждого формата из `tests/fixtures`.
