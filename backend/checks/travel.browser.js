// Run against the local production build, with isolated accounts and no Atlas configuration.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createApp } from '../app.js';
import { seedCatalog } from '../services/tools/searchDestinations.js';

for (const key of ['DUFFEL_ACCESS_TOKEN','GOOGLE_ROUTES_KEY','GOOGLE_PLACES_KEY','LLM_API_KEY','OPENAI_API_KEY','MONGODB_URI','GROQ_API_KEY']) delete process.env[key];
const localAI = process.env.QA_LOCAL_AI === 'true';
process.env.OLLAMA_ENABLED = String(localAI);
const mongo = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
const originalFetch = globalThis.fetch;
let server, browser, page;
try {
  await mongoose.connect(mongo.getUri());
  await seedCatalog();
  const allowedOrigins = [];
  server = createApp({ allowedOrigins, staticDirectory: fileURLToPath(new URL('../../frontend/dist', import.meta.url)) }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  allowedOrigins.push(base);
  const desktop = { width: 1360, height: 880 };
  const phone = { width: 390, height: 844 };
  browser = await chromium.launch({ channel: 'chrome' });
  page = await browser.newPage({ viewport: desktop });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const fill = async (name, value) => {
    const input = page.locator('body [name="' + name + '"]').first();
    await input.fill(value);
    await input.press('Tab');
  };
  const capture = async name => {
    await page.evaluate(() => globalThis.document.fonts.ready);
    await page.waitForTimeout(200);
    if (process.env.QA_SCREENSHOTS) await page.screenshot({ path: resolve(process.env.QA_SCREENSHOTS, name + '.png') });
    assert.ok(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth), name + ' overflow');
  };
  const btn = name => page.getByRole('button', { name, exact: true }).first().click();
  const date = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  const email = randomUUID() + '@example.com', password = 'Aa7-' + randomUUID();
  async function auth(register) {
    if (register) await fill('name','Asha Rao');
    await fill('email',email);
    await fill('password',password);
    await page.locator('.auth-form-panel button[type=submit]').click();
  }
  await page.goto(base + '/');
  await page.waitForSelector('.postcard');
  await page.setViewportSize(phone);
  await capture('home-mobile');
  if (localAI) {
    await page.click('.pilot-launch');
    await page.locator('.pilot-model summary').filter({ hasText: 'Qwen3 · Local AI' }).waitFor();
    await page.fill('.pilot-panel input', 'Give me three things to pack for a rainy day in Goa. Keep it brief.');
    await page.press('.pilot-panel input','Enter');
    await page.waitForSelector('.pilot-assistant p', { timeout: 32000 });
    const reply = await page.locator('.pilot-assistant').innerText();
    console.log('Guest model answer',reply.slice(0,450));
    assert.match(reply, /Qwen3 · Local AI/);
    await capture('local-assistant-mobile');
    await btn('Minimize assistant');
  }
  await page.getByRole('combobox', { name: 'Destination' }).fill('Goa');
  await page.locator('.place-options [role=option]').first().click();
  await fill('startDate',date(40));
  await fill('endDate',date(42));
  await btn('Plan my trip');
  await fill('origin','Bengaluru');
  await fill('budget','25000');
  await fill('notes','Vegetarian meals');
  await btn('Preview itinerary');
  await page.waitForSelector('.day-card');
  await capture('guest');
  await page.getByRole('link',{ name: 'Sign up and save trip' }).click();
  await page.reload();
  await page.waitForSelector('.preview-check');
  await capture('signup');
  await auth(true);
  await page.waitForSelector('.ledger-summary');
  const saved = page.url();
  assert.equal(await page.locator('.day-card').count(), 3);
  assert.equal(await mongoose.connection.db.collection('trips').countDocuments({}), 1);
  console.log('PASS signed up from guest preview after reload');
  await btn('Add expense');
  await fill('description','Lunch at the beach');
  await fill('amount','235.09');
  await btn('Save expense');
  await page.waitForSelector('.expense-row');
  await page.locator('.ledger').scrollIntoViewIfNeeded();
  await capture('expenses-mobile');
  await page.locator('.expense-row').getByText('Edit').click();
  await fill('amount','25000.05');
  await btn('Save expense');
  await page.getByText('Over budget',{exact:true}).waitFor();
  await page.setViewportSize(desktop);
  await page.reload();
  await page.waitForSelector('.expense-row');
  assert.match(await page.locator('.ledger-summary').innerText(), /₹0.05/);
  await capture('expense-summary');
  // No real key or cloud traffic. Check the opt-in and the saved source label.
  let cloudCalls = 0;
  globalThis.fetch = async (url, options) => {
    if (!String(url).startsWith('https://api.groq.com/')) return originalFetch(url, options);
    cloudCalls++;
    return Response.json({ choices: [{ message: { role: 'assistant', content: '{"reply":"Bring a sun hat."}' } }] });
  };
  process.env.GROQ_API_KEY = 'test-fixture';
  await page.getByRole('link',{ name: 'Ask assistant' }).click();
  await page.click('.chat-model summary');
  const toggle = page.getByRole('checkbox', { name: /Use Groq/ });
  assert.equal(await toggle.isChecked(),false);
  await toggle.check();
  await page.fill('#chat-message','What should I pack for the beach?');
  await page.press('#chat-message','Enter');
  await page.locator('.chat-message.assistant').getByText('Groq · GPT-OSS 20B').waitFor();
  assert.equal(cloudCalls,1);
  await btn('New conversation');
  assert.equal(await toggle.isChecked(),false);
  delete process.env.GROQ_API_KEY;
  globalThis.fetch = originalFetch;
  await page.goto(saved);
  await page.waitForSelector('.expense-row');
  console.log('PASS opt-in and reset for Groq with simulated response');
  if (localAI) {
    await page.getByRole('link',{ name: 'Ask assistant' }).click();
    await page.fill('#chat-message','Which destination am I visiting? Suggest two things to pack for it.');
    await page.press('#chat-message','Enter');
    await page.waitForSelector('.chat-message.assistant', { timeout: 32000 });
    const reply = await page.locator('.chat-message.assistant').last().innerText();
    console.log('Signed-in model answer',reply.slice(0,450));
    assert.match(reply,/Qwen3 · Local AI/);
    assert.match(reply,/Goa/i);
    await capture('local-assistant');
    await page.fill('#chat-message','How much have I spent?');
    await page.press('#chat-message','Enter');
    await page.locator('.chat-message.assistant').getByText('Actual expenses').waitFor();
    assert.match(await page.locator('.chat-message.assistant').last().innerText(), /25,000\.05/);
    console.log('PASS local Qwen guest and account routing, saved-trip context and actual spending');
  }
  await btn('Sign out');
  await page.waitForURL(base + '/');
  await page.goto(base + '/login');
  assert.equal(await page.locator('.preview-check').count(),0);
  await auth(false);
  await page.waitForSelector('.trip-card');
  await page.goto(saved);
  await page.waitForSelector('.expense-row');
  await btn('Remove');
  await btn('Confirm removal');
  await page.locator('.expense-row').waitFor({state:'detached'});
  assert.match(await page.locator('.ledger-summary').innerText(), /₹0.00/);
  console.log('PASS actual expenses add, edit, overspend, login, remove');
  await page.click('.trip-search summary');
  for (const tab of ['Flights','Hotels']) {
    await btn(tab);
    await btn('Search ' + tab.toLowerCase());
    await page.waitForSelector('.travel-results');
    assert.match(await page.locator('.travel-results').innerText(), /currently unavailable/);
    console.log('PASS', tab, 'missing credentials and external search link',await page.locator('.travel-results a').count());
  }
  // Exercise the full search UI without contacting a paid service.
  globalThis.fetch = async (url, options) => {
    if (!String(url).startsWith('https://api.duffel.com/')) return originalFetch(url,options);
    const { data } = JSON.parse(options.body);
    if (data.slices) return Response.json({ data: { live_mode: false, offers: [{
      owner: { name: 'Fixture airline' }, total_amount: '5100.40', total_currency: 'INR', expires_at: date(1) + 'T00:00:00Z',
      slices: data.slices.map(s => ({ segments: [{ origin: { iata_code: s.origin }, destination: { iata_code: s.destination },
        departing_at: s.departure_date + 'T09:30:00', arriving_at: s.departure_date + 'T10:35:00' }] })),
    }] } });
    return Response.json({ data: { results: [{ accommodation: { name: 'Fixture hotel' },
      cheapest_rate_total_amount: '4020.30', cheapest_rate_currency: 'INR' }] } });
  };
  process.env.DUFFEL_ACCESS_TOKEN = 'duffel_test_browser_fixture';
  for (const tab of ['Flights','Hotels']) {
    await btn(tab);
    await btn('Search ' + tab.toLowerCase());
    await page.waitForSelector('.travel-option');
    assert.match(await page.locator('.travel-results').innerText(), /Test data only/);
    await btn('Compare');
    console.log('PASS',tab,'fixture offers shown as test data');
  }
  assert.match(await page.locator('.comparison-tray').innerText(), /9,120\.70/);
  await btn('Clear comparison');
  console.log('PASS comparison subtotal and clear');
  delete process.env.DUFFEL_ACCESS_TOKEN;
  globalThis.fetch = originalFetch;
  for (const keep of [true, false]) {
    await btn('Sign out');
    await page.waitForURL(base + '/');
    await page.goto(base + '/plan');
    await fill('origin', 'Mumbai');
    await fill('destination', 'Jaipur');
    await fill('startDate', date(50));
    await fill('endDate', date(51));
    await fill('budget', '20000');
    await btn('Preview itinerary');
    await page.getByRole('link', { name: 'Log in and save' }).click();
    await page.waitForSelector('.preview-check');
    if (!keep) await page.locator('.preview-check input').uncheck();
    await auth(false);
    await page.waitForSelector(keep ? '.ledger-summary' : '.trip-card');
    assert.equal(await mongoose.connection.db.collection('trips').countDocuments({}), 2);
    if (keep) assert.equal(await page.locator('.day-card').count(), 2);
    assert.equal(await page.evaluate(() => globalThis.sessionStorage.getItem('trippilot.guest-preview')), null);
  }
  console.log('PASS existing-account guest import, opt-out and preview cleanup');
  if (process.env.QA_PUBLIC_SCHEDULES === 'true') {
    await page.goto(base + '/');
    for (const [tab, origin, destination] of [['Trains','Berlin','Hamburg'],['Buses','London','Paddington']]) {
      await btn(tab);
      await fill('origin',origin);
      await fill('destination',destination);
      await fill('startDate',date(2));
      await fill('time','10:00');
      await btn('Search ' + tab.toLowerCase());
      await page.waitForSelector('.travel-results', { timeout: 22000 });
      console.log(tab, (await page.locator('.travel-results').innerText()).slice(0,220));
      assert.ok(await page.locator('.travel-option').count());
      await page.locator('.quick-tabs').evaluate(el => el.scrollIntoView());
      await capture(tab);
      await page.setViewportSize(phone);
      await page.locator('.quick-tabs').evaluate(el => el.scrollIntoView());
      await capture(tab + '-mobile');
    }
  }
  assert.deepEqual(errors,[]);
} catch (error) {
  if (page) console.error((await page.locator('main').innerText()).slice(-700));
  throw error;
} finally {
  globalThis.fetch = originalFetch;
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  await mongo.stop();
}
