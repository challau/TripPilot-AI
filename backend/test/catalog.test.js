import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Destination } from '../models/Destination.js';
import { runAgent } from '../services/ai/agent.js';
import { executeTool } from '../services/ai/agentExecutor.js';
import { getGuide, searchDestinations } from '../services/tools/searchDestinations.js';
import { catalog } from '../services/travel/catalog.js';

test('built-in guides have unique routes, sensible budgets and valid map coordinates', async () => {
  assert.equal(new Set(catalog.map(guide => guide.slug)).size, catalog.length);
  for (const guide of catalog) {
    const { name, slug, coordinates, estimatedBudget, attractions, food } = guide;
    await new Destination(guide).validate();
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.equal((await getGuide(name)).slug, slug);
    assert.equal(coordinates.length, 2);
    assert.ok(Math.abs(coordinates[0]) <= 90 && Math.abs(coordinates[1]) <= 180, name);
    assert.equal(estimatedBudget.currency, 'INR');
    assert.ok(estimatedBudget.min > 0 && estimatedBudget.max > estimatedBudget.min, name);
    assert.ok(new Set(attractions).size >= 5 && new Set(food).size >= 3, name);
    assert.ok(guide.transportation && guide.accommodation && guide.bestTimeToVisit, name);
  }
});

test('guide search combines country, interest and daily budget before showing results', async () => {
  const results = await searchDestinations({ query: ' INDIA ', interest: 'family', maxDailyInr: 1800 });
  assert.ok(results.some(guide => guide.slug === 'mysuru'));
  assert.ok(results.every(guide => guide.country === 'India' && guide.interests.includes('Family') && guide.estimatedBudget.min <= 1800));
  assert.equal((await getGuide('amalfi-coast')).name, 'Amalfi Coast');
  assert.equal((await getGuide('New York')).slug, 'new-york');
});

test('the full catalogue fits the agent tool output and conversation storage limits', async () => {
  const payload = await executeTool({ function: { name: 'search_destinations', arguments: '{}' } });
  assert.equal(JSON.parse(payload).length, catalog.length);
  const reply = await runAgent({
    message: 'Find destinations under ₹100,000,000 for 2 people and 3 days',
    history: [],
    usePrivateProviders: false,
  });
  assert.ok(reply.content.length <= 4000);
  assert.match(reply.content, /Santorini/);
  assert.match(reply.content, /Manali/);
});
