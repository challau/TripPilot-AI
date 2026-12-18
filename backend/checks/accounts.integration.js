import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createApp } from '../app.js';

async function register(base) {
  const response = await fetch(base + '/auth/register', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test traveller', email: randomUUID() + '@example.com', password: randomUUID() }),
  });
  assert.equal(response.status, 201);
  const session = response.headers.get('set-cookie');
  assert.match(session, /HttpOnly/i);
  return async function request(method, path, status, data) {
    const result = await fetch(base + path, {
      method, headers: { cookie: session.split(';')[0], 'content-type': 'application/json' },
      body: JSON.stringify(data),
    });
    assert.equal(result.status, status, method + ' ' + path + ' returned ' + result.status);
    if (status !== 204) return (await result.json()).data;
  };
}

test('only the owner can change a saved trip, itinerary or conversation', async t => {
  // This process never reads the application .env or connects to Atlas.
  for (const key of ['GOOGLE_PLACES_KEY', 'AMADEUS_CLIENT_ID', 'AMADEUS_CLIENT_SECRET', 'LLM_API_KEY', 'OPENAI_API_KEY']) {
    delete process.env[key];
  }
  const mongo = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
  let server;
  t.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
    await mongo.stop();
  });
  await mongoose.connect(mongo.getUri());
  server = createApp({ allowedOrigins: [] }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const [owner, other] = await Promise.all([register(base), register(base)]);
  const trip = await owner('POST', '/trips', 201, {
    origin: 'Bengaluru', destination: 'Goa', startDate: '2020-12-23', endDate: '2020-12-25',
    travellers: 2, currency: 'INR', budget: 25000, travelStyle: 'Relaxation',
  });
  const tripId = trip._id;
  const plan = await owner('POST', '/itinerary/generate', 201, { tripId });
  const question = { message: 'Explain tides', tripId, preferDevice: true };
  assert.equal((await owner('POST', '/agent/chat', 200, question)).kind, 'device-request');
  assert.deepEqual(await owner('GET', '/agent/conversations', 200), []);
  const chat = await owner('POST', '/agent/chat', 200, { ...question, deviceAnswer: 'Local test answer' });
  assert.equal(chat.messages[1].source, 'On-device AI');
  const followUp = { message: 'Explain gravity', conversationId: chat._id, preferDevice: true };
  const { revision } = await owner('POST', '/agent/chat', 200, followUp);
  const completion = { ...followUp, deviceAnswer: 'Second answer', expectedRevision: revision };
  await owner('POST', '/agent/chat', 200, completion);
  await owner('POST', '/agent/chat', 409, completion);

  const tripPath = '/trips/' + tripId;
  const chatPath = '/agent/conversations/' + chat._id;
  await other('GET', tripPath, 404);
  await other('GET', '/itinerary/' + tripId, 404);
  await other('PUT', '/itinerary/' + plan._id, 404, { overview: 'Changed', days: plan.days, travelTips: [] });
  await other('GET', chatPath, 404);
  await other('POST', '/agent/chat', 404, followUp);
  await other('PUT', tripPath, 404, { budget: 100 });
  await other('DELETE', tripPath, 404);
  await other('DELETE', chatPath, 404);
  assert.equal((await owner('GET', tripPath, 200)).budget, 25000);
  assert.equal((await owner('GET', '/itinerary/' + tripId, 200)).overview, plan.overview);
  assert.equal((await owner('GET', chatPath, 200)).messages.length, 4);
  await owner('DELETE', chatPath, 204);
  await owner('DELETE', tripPath, 204);
});
