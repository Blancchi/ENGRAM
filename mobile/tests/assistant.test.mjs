// AI assistant API tests against a local mock. Never contacts Groq. Fictional data only.
// Run from mobile/: npm run test:api
import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, test } from 'node:test';

import { ASK_TIMEOUT_MS, askAssistant, MAX_QUESTION_LENGTH } from '../src/services/api/assistant.ts';
import { ApiError, developerMessage } from '../src/services/api/client.ts';
import { clearDevKey, setBaseUrl, setDevKey } from '../src/services/api/settings.ts';

const KEY = 'fictional-demo-key-0123456789';
const QUESTION = 'How do I cook the family adobo?';
const ANSWERED = {
  notice: 'Development-only AI demo.',
  status: 'answered',
  answer: 'Brown the chicken first. (Mar 9, 2024)',
  sources: [{ id: 'E-03', title: 'Cooking the family adobo', created_at: '2024-03-09T18:05:00+08:00', excerpt: 'Brown the chicken first.' }],
};
let reply;
let delayMs = 0;
let seen = [];
let baseUrl = '';

const server = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  seen.push({ method: req.method, path: req.url, key: req.headers['x-engram-dev-key'], body });
  const { status, body: value } = reply;
  setTimeout(() => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(value));
  }, delayMs);
});

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => {
  reply = { status: 200, body: ANSWERED };
  delayMs = 0;
  seen = [];
  setBaseUrl(baseUrl);
  setDevKey(KEY);
});

async function rejects(promise, kind, pattern) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ApiError, String(error));
    assert.equal(error.kind, kind);
    assert.match(error.message, pattern);
    assert.doesNotMatch(error.message, /\bkey\b|developer|backend|groq|saved/i);
    assert.ok(!developerMessage(error).includes(KEY), 'the key must never appear in an error');
    return true;
  });
}

test('sends one trimmed question with the development key', async () => {
  await askAssistant(`  ${QUESTION}\n`);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].path, '/dev/assistant/ask');
  assert.equal(seen[0].key, KEY);
  assert.deepEqual(JSON.parse(seen[0].body), { question: QUESTION });
});
test('answered: returns the status, answer and sources', async () => {
  const { notice, ...expected } = ANSWERED;
  assert.ok(notice);
  assert.deepEqual(await askAssistant(QUESTION), expected);
});
test('insufficient evidence: keeps the status, with no sources and no error', async () => {
  const body = { status: 'insufficient_evidence', answer: "I couldn't find that in these memories.", sources: [] };
  reply = { status: 200, body: { notice: 'Demo.', ...body } };
  assert.deepEqual(await askAssistant('What is my passport number?'), body);
});

const ERRORS = [
  [422, 'validation', 'invalid_question', 'Please enter a question of 1 to 500 characters.'],
  [429, 'unknown', 'ai_rate_limited', 'The AI assistant is busy. Please wait a moment and try again.'],
  [502, 'server', 'ai_failed', 'The AI assistant could not answer. Please try again.'],
  [503, 'server', 'ai_not_configured', 'The AI assistant is not available right now.'],
  [504, 'server', 'ai_timeout', 'The AI assistant took too long to answer. Please try again.'],
];
for (const [status, kind, code, message] of ERRORS) {
  test(`${status} ${code}: shows the backend's safe message and does not retry`, async () => {
    reply = { status, body: { detail: { code, message } } };
    await rejects(askAssistant(QUESTION), kind, new RegExp(`^${message.replaceAll('.', '\\.')}$`));
    assert.equal(seen.length, 1);
  });
}

test('wrong key (401)', async () => {
  reply = { status: 401, body: { detail: 'Invalid or missing development key' } };
  await rejects(askAssistant(QUESTION), 'unauthorized', /cannot connect right now/);
});
test('404: the server has no assistant or it is disabled', async () => {
  reply = { status: 404, body: { detail: 'Not Found' } };
  await rejects(askAssistant(QUESTION), 'not_found', /not available/);
});
test('missing key sends no request', async () => {
  clearDevKey();
  await rejects(askAssistant(QUESTION), 'config', /cannot connect right now/);
  assert.equal(seen.length, 0);
});
test('timeout: chat message, not the diary "may already be saved" one', async () => {
  delayMs = 400;
  await rejects(askAssistant(QUESTION, 50), 'timeout', /assistant is taking too long/);
});
test('limits match the backend', () => {
  assert.equal(MAX_QUESTION_LENGTH, 500);
  assert.equal(ASK_TIMEOUT_MS, 30_000);
});
