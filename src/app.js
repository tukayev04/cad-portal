const path = require('node:path');
const express = require('express');
const indexRouter = require('./routes');
const healthRouter = require('./routes/health');

const root = path.join(__dirname, '..');
const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(root, 'views'));

app.use(express.static(path.join(root, 'public')));
// Pico.css отдаём прямо из пакета, без CDN и копирования
app.use('/vendor/pico', express.static(path.dirname(require.resolve('@picocss/pico/css/pico.min.css'))));

app.use('/', indexRouter);
app.use('/api/health', healthRouter);

module.exports = app;
