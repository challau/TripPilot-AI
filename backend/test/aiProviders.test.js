import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { runAgent } from '../services/ai/agent.js';
import { localAvailable } from '../services/ai/localModel.js';
import { guestChatInput } from '../validators/chatValidator.js';

const ask = (options = {}) => runAgent({ message: 'What should I pack for a beach holiday?', history: [], ...options });
const groqResponse = message => Response.json({ choices: [{ message: { role: 'assistant', ...message } }] });
const localResponse = content => Response.json({ done: true, message: { role: 'assistant', content } });

beforeEach(() => {
  // Node's test runner isolates environment and fetch mocks by file.
  for (const key of ['OPENAI_API_KEY','LLM_API_KEY','GROQ_API_KEY','LLM_BASE_URL','OLLAMA_ENABLED']) delete process.env[key];
});

test('local general answers use loopback only and limit conversation and trip data', async t => {
  process.env.OLLAMA_ENABLED = 'true';
  process.env.GROQ_API_KEY = 'test-secret';
  const requests = [];
  t.mock.method(globalThis,'fetch',async (url, options) => {
    requests.push({ url, options });
    if (url.endsWith('/tags')) return Response.json({ models: [{ name: 'qwen3:1.7b' }] });
    return localResponse('Pack a hat.');
  });
  assert.equal(await localAvailable(), true);
  const history = Array.from({ length: 8 }, (_,i) => ({ role: i%2 ? 'assistant' : 'user', content: 'Turn ' + i }));
  const reply = await ask({ history, trip: { destination: 'Goa', notes: 'private note' } });
  assert.deepEqual(reply,{ source: 'Qwen3 · Local AI', content: 'Pack a hat.' });
  assert.equal(requests[1].url,'http://127.0.0.1:11434/api/chat');
  assert.equal(requests[1].options.headers.Authorization,undefined);
  assert.doesNotMatch(requests[1].options.body,/private note|Turn 3|test-secret/);
  assert.match(requests[1].options.body,/Goa/);
  assert.equal(JSON.parse(requests[1].options.body).think,false);
  assert.equal((await ask({ usePrivateProviders: false, useGroq: true })).source, 'Qwen3 · Local AI');
  assert.equal(guestChatInput.safeParse({ message: 'hello', useGroq: true }).success,false);
});

test('Groq requires opt-in, confines credentials and can call a validated travel tool', async t => {
  process.env.GROQ_API_KEY = 'fake-groq-secret';
  process.env.LLM_BASE_URL = 'https://irrelevant.example';
  const requests = [];
  t.mock.method(globalThis,'fetch',async (url, options) => {
    requests.push({ url, options });
    if (requests.length === 1) return groqResponse({ tool_calls: [{
      id: 'call-1', type: 'function', function: { name: 'search_destinations', arguments: '{"query":"Goa"}' },
    }] });
    return groqResponse({ tool_calls: [{
      id: 'call-2', type: 'function', function: { name: 'send_reply', arguments: '{"reply":"Goa is in India."}' },
    }] });
  });
  assert.equal((await ask()).source,'Planning mode');
  assert.equal(requests.length,0);
  const result = await ask({ useGroq:true, trip:{ destination:'Goa', notes:'private note' } });
  assert.equal(result.source,'Groq · GPT-OSS 20B');
  assert.equal(result.content, 'Goa is in India.');
  assert.equal(requests.length,2);
  for (const { url, options } of requests) {
    assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(options.headers.Authorization,'Bearer fake-groq-secret');
    assert.doesNotMatch(options.body,/fake-groq-secret|private note/);
    assert.equal(options.redirect, 'error');
  }
  const body = JSON.parse(requests.at(-1).options.body);
  assert.equal(body.model,'openai/gpt-oss-20b');
  assert.equal(body.tool_choice, 'required');
  assert.equal(body.response_format, undefined);
  assert.equal(body.tools.filter(tool => tool.function.name === 'send_reply').length, 1);
  assert.equal(body.messages.at(-1).tool_call_id,'call-1');
  assert.equal(JSON.parse(body.messages.at(-1).content)[0].country,'India');
});

test('invalid replies and quota failures fall back without initiating unapproved writes', async t => {
  process.env.OLLAMA_ENABLED = 'true';
  process.env.GROQ_API_KEY = 'fake';
  let cloud = () => new Response('',{ status:429 });
  let local = () => localResponse('Bring a hat.');
  const mock = t.mock.method(globalThis,'fetch',async url => url.includes('api.groq.com') ? cloud() : local());
  assert.equal((await ask({ useGroq:true })).source,'Qwen3 · Local AI');
  cloud = () => groqResponse({content:'bad format'});
  local = () => localResponse('');
  assert.equal((await ask({ useGroq:true })).source,'Planning mode');
  local = () => { throw new Error('offline'); };
  assert.equal(await localAvailable(), false);
  const before = mock.mock.callCount();
  const result = await ask({ message: 'Plan a trip to Goa for 3 days', useGroq:true });
  assert.equal(result.proposal.type,'tripDraft');
  assert.equal(mock.mock.callCount(),before);
});

test('Groq cannot override a saved trip balance or a user-approved edit', async t => {
  process.env.GROQ_API_KEY = 'fake';
  const mock = t.mock.method(globalThis,'fetch',async () => { throw new Error('Unexpected request'); });
  const trip = { destination:'Goa', spent:12, remaining:88, currency:'INR' };
  const balance = await ask({ message:'How much have I spent?', trip, useGroq:true });
  assert.match(balance.content,/12\.00/);
  const edit = await ask({ message:'Replace day 1 afternoon with a walk', trip, itinerary:{ days:[{}] }, useGroq:true });
  assert.equal(edit.proposal.type,'activity');
  assert.equal(mock.mock.callCount(),0);
});
