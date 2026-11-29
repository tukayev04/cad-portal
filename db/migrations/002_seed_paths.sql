-- Пути файлов теперь задаются внутри папки uploads, без самого префикса 'uploads/'
UPDATE models SET file_path = substr(file_path, length('uploads/') + 1)
WHERE file_path LIKE 'uploads/seed/%';
