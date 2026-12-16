// API service tests against a local mock of the /dev/entries contract. Fictional data only.
// Run from mobile/: npm run test:api
import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, test } from 'node:test';

import { ApiError, apiRequest, developerMessage } from '../src/services/api/client.ts';
import * as diary from '../src/services/api/diary.ts';
import { cleanDevKey, clearDevKey, getApiSettings, isValidBaseUrl, setBaseUrl, setDevKey } from '../src/services/api/settings.ts';

const KEY = 'fictional-demo-key-0123456789';
const NOTICE = 'Development-only diary.';
const HASH = 'a'.repeat(64);
let entries = [];
let seen = [];
let disabled = false;
let conflict = false;
let baseUrl = '';

const server = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  seen.push({ path: req.url, key: req.headers['x-engram-dev-key'], body });
  const send = (code, value) => {
    res.writeHead(code, { 'content-type': 'application/json' });
    res.end(JSON.stringify(value));
  };
  const path = req.url;
  if (path === '/health') return send(200, { status: 'ok' });
  if (path === '/slow') return setTimeout(() => send(200, {}), 400);
  if (disabled || !path.startsWith('/dev/entries')) return send(404, { detail: 'Not Found' });
  if (req.headers['x-engram-dev-key'] !== KEY) return send(401, { detail: 'Invalid or missing development key' });
  if (req.method === 'POST') {
    if (conflict) return send(409, { detail: 'Hash chain verification failed' });
    const input = JSON.parse(body);
    if (!input.title) return send(422, { detail: [{ loc: ['body', 'title'], msg: 'String should have at least 1 character' }] });
    const now = '2026-12-12T10:00:00+00:00';
    const entry = { created_at: now, ...input, append_seq: entries.length + 1, appended_at: now, prev_hash: '0'.repeat(64), entry_hash: HASH };
    entries.push(entry);
    const suggestion =
      input.writing_mode === 'light_fix'
        ? { corrected: 'I saw the cat.', diff: '[-i-]{+I+} saw [-teh-]{+the+} cat.', has_changes: true, topics: [] }
        : null;
    return send(201, { notice: NOTICE, entry, suggestion });
  }
  if (path === '/dev/entries') return send(200, { notice: NOTICE, count: entries.length, entries });
  if (path === '/dev/entries/verify') {
    return send(200, { notice: NOTICE, valid: true, checked: entries.length, first_invalid_seq: null, reason: null, tip_seq: null, tip_hash: null, checkpoint_checked: false });
  }
  const match = /^\/dev\/entries\/(\d+)(\/suggestion)?$/.exec(path);
  const entry = match && entries[Number(match[1]) - 1];
  if (!entry) return send(404, { detail: 'Entry not found' });
  if (match[2]) {
    return send(200, { notice: NOTICE, append_seq: entry.append_seq, suggestion: { corrected: entry.content, diff: entry.content, has_changes: false, topics: [] } });
  }
  return send(200, { notice: NOTICE, entry });
});

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => {
  entries = [];
  seen = [];
  disabled = false;
  conflict = false;
  setBaseUrl(baseUrl);
  setDevKey(KEY);
});

async function rejects(promise, kind, pattern, devPattern) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ApiError, String(error));
    assert.equal(error.kind, kind);
    assert.match(error.message, pattern);
    assert.doesNotMatch(error.message, /\bkey\b|developer|backend/i, 'users must not see technical details');
    if (devPattern) assert.match(developerMessage(error), devPattern);
    assert.ok(!developerMessage(error).includes(KEY), 'the key must never appear in an error');
    return true;
  });
}
const save = (over = {}) => diary.createEntry({ title: 'A quiet day', content: 'i saw teh cat.', writing_mode: 'verbatim', ...over });

test('missing URL is a config error', async () => {
  setBaseUrl('');
  await rejects(diary.listEntries(), 'config', /cannot connect right now/, /Server address not set/);
});
test('missing key is a config error and sends no request', async () => {
  clearDevKey();
  await rejects(diary.listEntries(), 'config', /cannot connect right now/, /Connection key not entered/);
  assert.equal(seen.length, 0);
});
test('wrong key (401): simple message for users, clear hint for developers', async () => {
  setDevKey('wrong-key-wrong-key');
  await rejects(diary.listEntries(), 'unauthorized', /cannot connect right now/, /^Connection key not accepted\. Re-enter it on the Developer screen\.\n\[unauthorized · HTTP 401\]$/);
});
test('health check sends no key', async () => {
  assert.equal((await diary.checkHealth()).status, 'ok');
  assert.equal(seen[0].key, undefined);
});
test('empty timeline', async () => assert.deepEqual(await diary.listEntries(), []));
test('save sends the original text unmodified', async () => {
  const content = '  first line\n\nsecond  line  ';
  const { entry, suggestion } = await save({ content });
  assert.equal(entry.content, content);
  assert.equal(suggestion, null);
  assert.deepEqual(JSON.parse(seen[0].body), { title: 'A quiet day', content, writing_mode: 'verbatim' });
  assert.equal(seen[0].key, KEY);
});
test('Light Fix returns a suggestion and keeps the original', async () => {
  const created_at = '2026-11-27T12:00:00+08:00';
  const { entry, suggestion } = await save({ writing_mode: 'light_fix', created_at });
  assert.equal(entry.content, 'i saw teh cat.');
  assert.equal(entry.created_at, created_at);
  assert.equal(suggestion.corrected, 'I saw the cat.');
});
test('Review has no suggestion', async () => {
  const { entry, suggestion } = await save({ writing_mode: 'review' });
  assert.equal(entry.writing_mode, 'review');
  assert.equal(suggestion, null);
});
test('list, details, suggestion and verify', async () => {
  await save();
  await save({ title: 'Second' });
  assert.equal((await diary.listEntries()).length, 2);
  assert.equal((await diary.getEntry(2)).title, 'Second');
  assert.equal((await diary.getLightFixSuggestion(1)).has_changes, false);
  const result = await diary.verifyChain();
  assert.equal(result.valid, true);
  assert.equal(result.checked, 2);
});
test('422 names the invalid field', () => rejects(save({ title: '' }), 'validation', /^title: String should have/));
test('409 chain conflict', async () => {
  conflict = true;
  await rejects(save(), 'conflict', /Hash chain verification failed/);
});
test('404 for a missing entry', () => rejects(diary.getEntry(99), 'not_found', /^Entry not found$/));
test('404 when the dev API is disabled', async () => {
  disabled = true;
  await rejects(diary.listEntries(), 'not_found', /not available/);
});
test('GET timeout suggests trying again', () =>
  rejects(apiRequest('/slow', { timeoutMs: 50 }), 'timeout', /Please try again/));
test('POST timeout warns that the entry may already be saved', () =>
  rejects(apiRequest('/slow', { method: 'POST', body: {}, timeoutMs: 50 }), 'timeout', /may already be saved/));
test('unreachable server: Wi-Fi for users, backend hint for developers', async () => {
  setBaseUrl('http://127.0.0.1:1');
  await rejects(apiRequest('/health'), 'network', /Check your Wi-Fi/, /backend is running.*same Wi-Fi/);
});
test('settings helpers', () => {
  setBaseUrl(' http://192.168.1.20:8000/ ');
  assert.equal(getApiSettings().baseUrl, 'http://192.168.1.20:8000');
  assert.ok(!isValidBaseUrl('192.168.1.20:8000'));
  assert.equal(cleanDevKey(` ENGRAM_DEV_API_KEY="${KEY}"\n`), KEY);
});
test('parseDiff', () => {
  assert.deepEqual(diary.parseDiff('[-teh-]{+the+} cat'), [
    { op: 'delete', text: 'teh' },
    { op: 'insert', text: 'the' },
    { op: 'equal', text: ' cat' },
  ]);
});
test('date and preview helpers', () => {
  assert.equal(diary.dateInputToIso(''), undefined);
  assert.equal(diary.dateInputToIso('2026-02-30'), null);
  assert.match(diary.dateInputToIso('2026-11-27'), /^2026-11-27T12:00:00[+-]\d{2}:\d{2}$/);
  assert.equal(diary.formatTimestamp('bad'), 'bad');
  assert.equal(diary.entryPreview('a\n\nb'), 'a b');
});
