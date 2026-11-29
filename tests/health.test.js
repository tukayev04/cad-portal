const { test } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { testApp } = require('./helpers');

test('GET /api/health отвечает status ok', async () => {
  const res = await request(testApp().app).get('/api/health');
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body, { status: 'ok' });
});
