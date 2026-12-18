import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createApp } from '../app.js';
import { snapshot, restore } from '../ops/backup.js';

test('account settings, one-time email links, session invalidation, recovery and erasure', async t => {
  const mongo = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
  let server;
  t.after(async () => {
    if (server) await new Promise(r => server.close(r));
    await mongoose.disconnect();
    await mongo.stop();
  });
  await mongoose.connect(mongo.getUri());
  const db = mongoose.connection.db;
  server = createApp({ allowedOrigins: [] }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const root = 'http://127.0.0.1:' + server.address().port;
  const email = randomUUID() + '@example.com', password = randomUUID();
  const mail = [];
  Object.assign(process.env, { PUBLIC_ORIGIN: 'https://example.com', RESEND_API_KEY: 'fixture', MAIL_FROM: 'demo@example.com', MONITOR_TOKEN: randomUUID() });
  const original = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://api.resend.com/emails') {
      const data = JSON.parse(options.body);
      assert.deepEqual(data.to, [email]);
      mail.push(data.text.match(/#[a-f0-9]{64}/)[0].slice(1));
      return Response.json({ id: 'fixture' });
    }
    if (!url.startsWith(root + '/')) throw new Error('No outbound requests');
    return original(url, options);
  });
  let cookie = '';
  async function call(method, path, status, data) {
    const r = await fetch(root + '/api/' + path, { method, headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    assert.equal(r.status, status, path + ' got ' + r.status);
    if (['auth/login','auth/register'].includes(path) && r.ok) cookie = r.headers.get('set-cookie').split(';')[0];
    if (status !== 204) return (await r.json()).data;
  }
  await call('POST', 'auth/register', 201, { name:'Test Traveller', email, password });
  const u = await call('PATCH', 'auth/profile', 200, { favourites: ['goa'], preferences: ['Vegetarian'] });
  assert.deepEqual(u.favourites,['goa']);
  await call('PATCH','auth/profile',400,{ emailVerified: true });
  await call('POST', 'auth/verification', 200, {});
  const token = mail.shift();
  await call('POST', 'auth/verify', 200, { token });
  await call('POST', 'auth/verify', 400, { token });
  assert.equal((await call('GET','auth/me',200)).emailVerified,true);
  await call('POST', 'auth/forgot', 200, { email: 'unknown@example.com' });
  await call('POST', 'auth/forgot', 200, { email });
  for (let i = 0; i < 40 && !mail.length; i++) await wait(20);
  assert.equal(mail.length, 1);
  const reset = { token: mail[0], password: randomUUID() };
  await call('POST', 'auth/reset', 200, reset);
  await call('POST', 'auth/reset', 400, reset);
  await call('GET','auth/me',401);
  await call('POST','auth/login',401,{ email, password });
  await call('POST','auth/login',200,{ email, password:reset.password });
  const trip = await call('POST','trips',201,{ origin:'Bengaluru',destination:'Goa', startDate:'2020-01-01',endDate:'2020-01-03',
    currency:'INR', travellers:2, budget:30000, travelStyle:'Relaxation' });
  await call('POST','itinerary/generate',201,{ tripId:trip._id });
  await call('POST','agent/chat',200,{ tripId:trip._id, message:'Show my expenses' });
  const key = randomBytes(32);
  const archive = await snapshot(db,key);
  const restored = mongoose.connection.getClient().db('recovery_test');
  assert.equal(archive.includes(Buffer.from(email)),false);
  await assert.rejects(restore(restored,randomBytes(32),archive));
  const counts = await restore(restored,key,archive);
  assert.equal(counts.trips,1);
  assert.equal(counts.itineraries,1);
  assert.equal(counts.chats,1);
  const recovered = await restored.collection('users').findOne({email});
  assert.equal(recovered._id.toString(),u.id);
  assert.deepEqual(recovered.preferences,['Vegetarian']);
  await assert.rejects(restore(restored,key,archive),/empty/);
  assert.equal((await fetch(root + '/api/ops')).status,404);
  const metrics = await fetch(root + '/api/ops',{ headers:{ Authorization:'Bearer ' + process.env.MONITOR_TOKEN } });
  assert.ok((await metrics.json()).requests >= 10);
  await call('DELETE','auth/account',403,{ password, confirmation:'DELETE' });
  await call('DELETE','auth/account',200,{ password:reset.password, confirmation:'DELETE' });
  await call('GET','auth/me',401);
  for (const name of ['users','trips','itineraries','chats']) assert.equal(await db.collection(name).countDocuments({}),0);
});
