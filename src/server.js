const { createApp } = require('./app');
const { openDb } = require('./db');
const { migrate } = require('./db/migrate');
const { getSessionSecret } = require('./services/secrets');

const port = process.env.PORT || 3000;
const db = openDb();
migrate(db);

createApp(db, { sessionSecret: getSessionSecret(), uploadsDir: process.env.UPLOADS_DIR }).listen(port, () => {
  console.log(`http://localhost:${port}`);
});
