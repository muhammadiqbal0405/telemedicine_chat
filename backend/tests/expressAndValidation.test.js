const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createRestApp } = require('../apiServer');

test('Express REST App enforces auth on protected endpoints and exposes Swagger JSON', async () => {
  const app = createRestApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Swagger JSON should be accessible
    const swaggerRes = await fetch(`${baseUrl}/api-docs.json`);
    assert.equal(swaggerRes.status, 200);
    const swaggerJson = await swaggerRes.json();
    assert.equal(swaggerJson.openapi, '3.0.3');

    // 2. Protected routes must reject unauthenticated requests with 401
    const usersRes = await fetch(`${baseUrl}/api/v1/users`);
    assert.equal(usersRes.status, 401);

    const syncRes = await fetch(`${baseUrl}/api/v1/conversations/00000000-0000-4000-8000-000000000001/messages/sync?after_sequence=0`);
    assert.equal(syncRes.status, 401);

    // 3. Invalid login body fails Zod validation with 400
    const badLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '' }),
    });
    assert.equal(badLoginRes.status, 400);

    // 4. Unknown endpoint returns 404 JSON
    const notFoundRes = await fetch(`${baseUrl}/api/v1/non-existent-route`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
