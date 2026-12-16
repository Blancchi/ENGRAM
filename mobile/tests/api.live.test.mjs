// API service tests against a REAL running backend. Fictional data only.
// Entries are append-only, so this permanently adds 3 entries: use a throwaway database.
//
// Set ENGRAM_TEST_URL and ENGRAM_TEST_DEV_KEY in the terminal (never commit the key), then
// run from mobile/: npm run test:api:live
// Without both variables every test is skipped.
import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';

import { ApiError } from '../src/services/api/client.ts';
import * as diary from '../src/services/api/diary.ts';
import { clearDevKey, setBaseUrl, setDevKey } from '../src/services/api/settings.ts';

const { ENGRAM_TEST_URL: URL = '', ENGRAM_TEST_DEV_KEY: KEY = '' } = process.env;
const options = { skip: URL && KEY ? false : 'set ENGRAM_TEST_URL and ENGRAM_TEST_DEV_KEY' };
const ORIGINAL = 'i recieved a letter from my freind today.it made me smile';
let initial = 0;
let lightSeq = 0;

before(async () => {
  if (options.skip) return;
  setBaseUrl(URL);
  setDevKey(KEY);
  initial = (await diary.listEntries()).length;
});
beforeEach(() => setDevKey(KEY));

const rejects = (promise, kind) =>
  assert.rejects(promise, (error) => error instanceof ApiError && error.kind === kind && !error.message.includes(KEY));
const save = (over) => diary.createEntry({ title: 'Fictional', content: 'A fictional entry.', writing_mode: 'verbatim', ...over });

test('health', options, async () => assert.equal((await diary.checkHealth()).status, 'ok'));
test('missing key is refused before any request', options, async () => {
  clearDevKey();
  await rejects(diary.listEntries(), 'config');
});
test('wrong key is unauthorized', options, async () => {
  setDevKey('wrong-key-but-long-enough');
  await rejects(diary.listEntries(), 'unauthorized');
});
test('Verbatim stores the text exactly', options, async () => {
  const content = "Fictional entry.\n\nWe planted  two mango trees at Lola Rosa's farm.  ";
  const { entry, suggestion } = await save({ content });
  assert.equal(entry.content, content);
  assert.equal(suggestion, null);
});
test('Light Fix suggests and keeps the original', options, async () => {
  const created_at = diary.dateInputToIso('2026-11-27');
  const { entry, suggestion } = await save({ content: ORIGINAL, writing_mode: 'light_fix', created_at });
  lightSeq = entry.append_seq;
  assert.equal(entry.content, ORIGINAL);
  assert.equal(entry.created_at, created_at);
  assert.ok(suggestion.has_changes);
});
test('Review stores the entry without a suggestion', options, async () => {
  const { entry, suggestion } = await save({ writing_mode: 'review' });
  assert.equal(entry.writing_mode, 'review');
  assert.equal(suggestion, null);
});
test('timeline contains the 3 new entries', options, async () =>
  assert.equal((await diary.listEntries()).length, initial + 3));
test('details and suggestion: the original is unchanged', options, async () => {
  const suggestion = await diary.getLightFixSuggestion(lightSeq);
  const parts = diary.parseDiff(suggestion.diff);
  const join = (dropped) => parts.filter((p) => p.op !== dropped).map((p) => p.text).join('');
  assert.equal(join('insert'), ORIGINAL);
  assert.equal(join('delete'), suggestion.corrected);
  assert.equal((await diary.getEntry(lightSeq)).content, ORIGINAL);
});
test('hash chain verifies', options, async () => {
  const result = await diary.verifyChain();
  assert.equal(result.valid, true);
  assert.equal(result.checked, initial + 3);
});
test('missing entry is not found', options, () => rejects(diary.getEntry(999999), 'not_found'));
test('blank title is rejected', options, () => rejects(save({ title: '' }), 'validation'));
test('whitespace-only content is rejected', options, () => rejects(save({ content: '   ' }), 'validation'));
test('created_at without an offset is rejected', options, () => rejects(save({ created_at: '2026-11-27' }), 'validation'));
