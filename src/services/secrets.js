const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const secretFile = path.join(__dirname, '..', '..', 'data', 'session-secret');

// Ключ подписи cookie: из окружения, иначе создаётся один раз и хранится локально
function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (!fs.existsSync(secretFile)) {
    fs.mkdirSync(path.dirname(secretFile), { recursive: true });
    fs.writeFileSync(secretFile, crypto.randomBytes(32).toString('hex'));
  }
  return fs.readFileSync(secretFile, 'utf8').trim();
}

module.exports = { getSessionSecret };
