import { parseEnvironment } from '../config/env.js';
import { mailOrigin } from '../services/auth/links.js';

const env = process.env;
let configured;
try { configured = parseEnvironment({ ...env, NODE_ENV: 'production' }); }
catch (error) { console.error(error.message); }
const checks = {
  production: configured && env.NODE_ENV === 'production' && env.HOST === '0.0.0.0',
  database: env.MONGODB_URI?.startsWith('mongodb') && !/localhost|127\.0\.0\.1/.test(env.MONGODB_URI),
  email: mailOrigin() && configured?.CORS_ORIGINS.includes(mailOrigin()),
  monitoring: env.MONITOR_TOKEN?.length >= 32,
  proxy: configured?.TRUST_PROXY_HOPS != null,
};
for (const [field, value] of Object.entries(checks)) {
  console.log(field, value ? 'configured' : 'check settings');
  if (!value) process.exitCode = 1;
}
console.log('Groq', env.GROQ_API_KEY ? 'configured' : 'off');
console.log('Duffel', env.DUFFEL_ACCESS_TOKEN?.startsWith('duffel_live_') ? 'live token present' : 'test or off');
console.log('Transitous', env.TRANSITOUS_ENABLED === 'true' ? 'enabled' : 'off');
console.log('Presence checks only. Verify provider permissions and rotate exposed credentials before use.');
