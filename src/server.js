const path = require('node:path');
const { createApp } = require('./app');
const { openDb } = require('./db');
const { migrate } = require('./db/migrate');
const { getSessionSecret } = require('./services/secrets');

const port = process.env.PORT || 3000;
const uploadsDir = path.resolve(process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads'));
const db = openDb();
migrate(db);

createApp(db, { sessionSecret: getSessionSecret(), uploadsDir }).listen(port, () => {
  console.log(`http://localhost:${port}`);
});
