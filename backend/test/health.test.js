import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../app.js';

const allowedOrigin = 'http://localhost:5173';

async function openApi(testContext, checkDatabase) {
  const app = createApp({ allowedOrigins: [allowedOrigin], checkDatabase });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  testContext.after(() => new Promise((resolve) => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}/api`;
}

test('health returns HTTP 200 when MongoDB is ready', async (context) => {
  const apiUrl = await openApi(context, async () => true);
  const response = await fetch(`${apiUrl}/health`, { headers: { Origin: allowedOrigin } });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), allowedOrigin);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    success: true,
    data: { status: 'ok', service: 'trippilot-api', database: 'connected' },
  });
});

test('health returns HTTP 503 when MongoDB is unavailable', async (context) => {
  const apiUrl = await openApi(context, async () => false);
  const response = await fetch(`${apiUrl}/health`);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    success: false,
    data: { status: 'degraded', service: 'trippilot-api', database: 'unavailable' },
  });
});

test('CORS grants access only to configured browser origins', async (context) => {
  const apiUrl = await openApi(context, async () => true);
  const response = await fetch(`${apiUrl}/health`, {
    headers: { Origin: 'https://other.example' },
  });

  assert.equal(response.headers.get('access-control-allow-origin'), null);
  await response.body.cancel();
});

test('unknown routes return a JSON 404 response', async (context) => {
  const apiUrl = await openApi(context, async () => true);
  const response = await fetch(`${apiUrl}/unknown`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    success: false,
    error: { code: 'NOT_FOUND', message: 'API route not found.' },
  });
});

test('malformed and oversized request bodies produce safe client errors', async (context) => {
  const apiUrl = await openApi(context, async () => true);
  const cases = [
    ['{', 400, 'INVALID_JSON'],
    [JSON.stringify({ text: 'x'.repeat(33 * 1024) }), 413, 'PAYLOAD_TOO_LARGE'],
  ];

  for (const [body, status, errorCode] of cases) {
    const response = await fetch(`${apiUrl}/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });

    assert.equal(response.status, status);
    assert.equal((await response.json()).error.code, errorCode);
  }
});
