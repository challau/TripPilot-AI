import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createApp } from '../app.js';
import { runAgent } from '../services/ai/agent.js';
import { executeTool } from '../services/ai/agentExecutor.js';
import { calculateBudget, estimateBudget } from '../services/tools/calculateBudget.js';
import { getGuide } from '../services/tools/searchDestinations.js';
import { affordableDestinations } from '../services/tools/affordableDestinations.js';
import { summarizeReadings } from '../services/travel/metForecast.js';

test('fallback weather groups only numeric readings on requested days and never infers rain', () => {
  const sample = (time, air_temperature) => ({ time, data: { instant: { details: { air_temperature } } } });
  const days = summarizeReadings([
    sample('2027-01-01T12:00:00Z', 20), sample('2027-01-02T00:00:00Z', 0),
    sample('2027-01-02T06:00:00Z', -2), sample('2027-01-02T12:00:00Z', null),
    sample('2027-01-03T00:00:00Z', 5),
  ], '2027-01-02', '2027-01-02');
  assert.deepEqual(days, [{ date: '2027-01-02', low: -2, high: 0, rain: null }]);
});

const trip = {
  origin: 'Bengaluru', destination: 'Goa', startDate: '2040-04-01', endDate: '2040-04-03',
  travellers: 2, currency: 'INR', budget: 25000, travelStyle: 'Relaxation',
};
const ask = (message, context = {}) => runAgent({ message, history: [], ...context, usePrivateProviders: false });

test('full trip and standalone group estimates agree, including odd room counts and zero nights', async () => {
  const guide = await getGuide(trip.destination);
  const estimate = await calculateBudget(trip, guide);
  assert.equal(estimate.days, 3);
  assert.equal(estimate.total, 16509);
  assert.equal(estimate.difference, trip.budget - estimate.total);
  assert.deepEqual(estimate, await estimateBudget({ ...trip, days: 3 }, guide));
  const solo = await estimateBudget({ ...trip, days: 1, travellers: 1 });
  assert.equal(solo.destinationSpecific, false);
  assert.equal(solo.accommodation, 0);
  const three = await estimateBudget({ ...trip, days: 3, travellers: 3 }, guide);
  assert.equal(three.accommodation, 2 * estimate.accommodation);
});

test('comparisons include only affordable guide estimates sorted by group total', async () => {
  const { items } = await affordableDestinations({ ...trip, days: 3 });
  assert.ok(items.some(item => item.name === 'Goa'));
  assert.ok(items.every(({ estimate }, index) => estimate.destinationSpecific && estimate.total <= trip.budget &&
    (!index || items[index - 1].estimate.total <= estimate.total)));
});

test('assistant handles suggested prompts, retains draft fields and quotes the correct estimate', async () => {
  const result = await ask('Plan a Goa trip from Bengaluru for 3 travellers with ₹25,000');
  const followUp = await ask('4 days', { history: [{ role: 'assistant', ...result }] });
  assert.deepEqual(followUp.proposal.fields, { origin: 'Bengaluru', destination: 'Goa', budget: '25000', currency: 'INR', travellers: '3', days: '4' });
  assert.match((await ask('What should I see in Kyoto?')).content, /Fushimi Inari/);
  assert.match((await ask('What would 4 days in Goa cost for 3 people in INR?')).content, /34,808/);
  assert.match((await ask('What is the budget?', { trip })).content, /16,509/);
});

test('activity proposals use the requested day and never silently change the wrong one', async () => {
  const context = { trip, itinerary: { days: [{}, {}, {}] } };
  const response = await ask('Replace the walk on day two with an afternoon at the market.', context);
  assert.equal(response.proposal.day, 2);
  assert.equal(response.proposal.slot, 'afternoon');
  assert.equal((await ask('Replace day 8 morning with a walk', context)).proposal, undefined);
  assert.equal((await ask('Replace afternoon with a walk', context)).proposal, undefined);
});

test('unrecognised tools and invalid arguments cannot execute', async () => {
  for (const name of ['constructor', 'estimate_trip_cost']) {
    const bad = await executeTool({ function: { name, arguments: '{"days":-2}' } });
    assert.equal(JSON.parse(bad).available, false);
  }
});

test('public planning stays usable during an outage and rejects any private record identifiers', async t => {
  const server = createApp({ allowedOrigins: [], checkDatabase: async () => false }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/api';
  const post = (path, data) => fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  assert.equal((await fetch(url + '/live')).status, 200);
  assert.equal((await fetch(url + '/health')).status, 503);
  assert.equal((await fetch(url + '/trips')).status, 503);
  assert.equal((await fetch(url + '/destinations/goa')).status, 200);
  assert.equal((await fetch(url + '/travel/nearby?lat=&lon=1')).status, 400);
  assert.equal((await post('/travel/ask', { message: 'hi', tripId: 'a'.repeat(24) })).status, 400);
  const general = await post('/travel/ask', { message: 'How do tides work?', preferDevice: true });
  assert.equal((await general.json()).data.kind, 'device-request');
  const continuation = await post('/travel/ask', {
    message: '4 days', preferDevice: true,
    history: [{ role: 'user', content: 'Plan a trip to Lisbon' }, { role: 'assistant', content: 'Review draft' }],
  });
  assert.deepEqual((await continuation.json()).data.proposal.fields, { destination: 'Lisbon', days: '4' });
  const preview = (await (await post('/travel/preview', trip)).json()).data;
  assert.equal(preview.days.length, 3);
  assert.equal(preview.estimatedExpenses.total, 16509);
  assert.equal(preview.providers.flights, null);
  assert.equal((await post('/travel/preview', { ...trip, travellers: 1000 })).status, 400);
});
