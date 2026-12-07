import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEnvironment } from '../config/env.js';

test('environment configuration has local defaults', () => {
  assert.deepEqual(parseEnvironment({}), {
    HOST: '127.0.0.1',
    PORT: 4000,
    MONGODB_URI: 'mongodb://127.0.0.1:27017/trippilot_ai',
    CORS_ORIGINS: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  });
});

test('invalid environment values are reported without echoing their contents', () => {
  assert.throws(() => parseEnvironment({
    PORT: '0',
    MONGODB_URI: 'invalid://user:secret@example.com/db',
    CORS_ORIGINS: 'https://example.com/path',
  }), { message: 'Invalid environment variables: PORT, MONGODB_URI, CORS_ORIGINS' });
});
