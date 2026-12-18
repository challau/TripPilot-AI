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
  for (const key of ['GOOGLE_PLACES_KEY', 'DUFFEL_ACCESS_TOKEN', 'LLM_API_KEY', 'OPENAI_API_KEY', 'GROQ_API_KEY', 'OLLAMA_ENABLED']) {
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
  const fields = { origin: 'Bengaluru', destination: 'Goa', startDate: trip.startDate, endDate: trip.endDate,
    travellers: 2, currency: 'INR', budget: 25000, travelStyle: 'Relaxation', notes: 'Vegetarian' };
  const preview = { fields, previewId: randomUUID() };
  const saved = await owner('POST', '/trips/import', 200, preview);
  assert.deepEqual(await owner('POST', '/trips/import', 200, preview), saved);
  assert.equal((await owner('GET', '/trips', 200)).length, 2);
  assert.equal((await owner('GET', '/itinerary/' + saved.tripId, 200)).days.length, 3);
  assert.equal((await owner('GET', '/trips/' + saved.tripId, 200)).notes, fields.notes);
  await other('GET', '/trips/' + saved.tripId, 404);
  await owner('POST', '/trips/import', 400, { ...preview, fields: { ...fields, userId: trip.userId } });
  const expenses = tripPath + '/expenses';
  const expense = { amountMinor: 13505, currency: 'INR', date: fields.startDate, description: 'Lunch', category: 'food', requestId: randomUUID() };
  await other('POST', expenses, 404, expense);
  await owner('POST', expenses, 400, { ...expense, amountMinor: 0.5 });
  await owner('POST', expenses, 409, { ...expense, currency: 'USD' });
  await Promise.all([owner('POST', expenses, 201, expense), owner('POST', expenses, 201, expense)]);
  const ledger = await owner('GET', expenses, 200);
  assert.equal(ledger.expenses.length, 1);
  assert.equal(ledger.byCategory.food, 13505);
  assert.equal(ledger.remainingMinor, 2486495);
  const balance = await owner('POST', '/agent/chat', 200, { message: 'What have I spent?', tripId });
  assert.match(balance.messages[1].content, /135\.05/);
  assert.match(balance.messages[1].content, /24,864\.95/);
  assert.equal(ledger.estimatedMinor, plan.estimatedExpenses.total * 100);
  await owner('POST', expenses, 409, { ...expense, amountMinor: 500 });
  await owner('PUT', tripPath, 409, { currency: 'JPY' });
  const row = expenses + '/' + ledger.expenses[0]._id;
  await other('GET', expenses, 404);
  await other('PATCH', row, 404, { currency: 'INR', amountMinor: 100 });
  await other('DELETE', row, 404);
  await owner('PATCH', row, 200, { currency: 'INR', amountMinor: 2600000 });
  assert.equal((await owner('GET', tripPath + '/budget', 200)).remainingMinor, -100000);
  assert.equal((await owner('GET', tripPath, 200)).expenses, undefined);
  await owner('DELETE', row, 204);
  assert.equal((await owner('GET', expenses, 200)).actualMinor, 0);
  await owner('PUT', '/trips/' + saved.tripId, 200, { currency: 'JPY', expectedRevision: 0 });
  const yen = await owner('POST', '/trips/' + saved.tripId + '/expenses', 201, { ...expense, currency: 'JPY' });
  assert.equal(yen.remainingMinor, 11495);
  await owner('DELETE', '/trips/' + saved.tripId, 204);
  await owner('GET', '/trips/' + saved.tripId + '/expenses', 404);
  await owner('POST', '/trips/import', 409, preview);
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
  const edit = { expectedVersion: plan.editVersion, overview: plan.overview, days: plan.days, travelTips: plan.travelTips };
  const stale = structuredClone(edit);
  edit.days[1].activities[0].title = 'My special walk';
  edit.days[1].activities[0].detail = 'Meet outside the gallery';
  const savedEdit = await owner('PUT', '/itinerary/' + plan._id, 200, edit);
  assert.ok(savedEdit.editVersion > edit.expectedVersion);
  await owner('PUT', '/itinerary/' + plan._id, 409, stale);
  await owner('PUT', tripPath, 200, { budget: 26000, expectedRevision: 0 });
  await owner('PUT', tripPath, 409, { budget: 30000, expectedRevision: 0 });
  const rebuilt = await owner('POST', '/itinerary/generate', 201, { tripId });
  assert.equal(rebuilt.days[1].activities[0].title, 'My special walk');
  assert.equal(rebuilt.days[1].activities[0].detail, 'Meet outside the gallery');
  assert.equal(rebuilt.estimatedExpenses.budget, 26000);
  await owner('PUT', tripPath, 200, { startDate:'2035-12-23', endDate:'2035-12-25', expectedRevision: 1 });
  const moved = await owner('POST', '/itinerary/generate', 201, { tripId });
  assert.equal(moved.days[1].activities[0].title,'My special walk');
  const change = await owner('POST','/agent/chat',200,{ message:'Replan remaining activities for rain', tripId });
  const proposal = change.messages.at(-1);
  assert.equal(proposal.proposal.type, 'replan');
  const action = '/agent/conversations/' + change._id + '/replan';
  await other('POST', action, 404, { messageId:proposal._id });
  await owner('POST', action, 200, { messageId:proposal._id });
  await owner('POST', action, 409, { messageId:proposal._id });
  assert.equal((await owner('GET', '/itinerary/' + tripId, 200)).days[1].activities[0].title,'My special walk');
  await owner('PUT', tripPath, 200, { endDate:'2035-12-23', expectedRevision: 2 });
  const shortened = await owner('POST', '/itinerary/generate', 201, { tripId });
  assert.ok(shortened.preserved.some(item=>item.title==='My special walk'));
  await owner('DELETE', chatPath, 204);
  await owner('DELETE', tripPath, 204);
});
