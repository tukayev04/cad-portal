const { test } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { testApp } = require('./helpers');

const form = { email: 'user@example.com', username: 'Тестер', password: 'test-pass-123' };
const post = (agent, url, data) => agent.post(url).type('form').send(data);

test('регистрация, выход и повторный вход', async () => {
  const { db, app } = testApp();
  const agent = request.agent(app);

  assert.strictEqual((await post(agent, '/register', form)).status, 302);
  assert.match((await agent.get('/')).text, /Тестер · 100 б\./);

  const user = db.prepare('SELECT password_hash FROM users').get();
  assert.match(user.password_hash, /^\$2[aby]\$/);
  assert.strictEqual(db.prepare('SELECT amount FROM points_tx').pluck().get(), 100);

  await post(agent, '/logout');
  assert.doesNotMatch((await agent.get('/')).text, /Тестер/);

  assert.strictEqual((await post(agent, '/login', { ...form, email: 'USER@example.com' })).status, 302);
  assert.match((await agent.get('/')).text, /Тестер/);
});

test('неверные данные не дают войти или зарегистрироваться', async () => {
  const { db, app } = testApp();
  const agent = request.agent(app);
  await post(agent, '/register', form);

  assert.strictEqual((await post(agent, '/register', form)).status, 400);
  assert.strictEqual((await post(agent, '/register', { ...form, email: 'b@example.com', password: '123' })).status, 400);
  assert.strictEqual((await post(agent, '/login', { ...form, password: 'wrong-pass' })).status, 400);
  assert.strictEqual((await post(agent, '/login', {})).status, 400);
  assert.strictEqual(db.prepare('SELECT COUNT(*) FROM users').pluck().get(), 1);
});
