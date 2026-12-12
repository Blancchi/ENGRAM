/**
 * Development diary endpoints (backend Kaneo Task 2.05, `/dev/entries`).
 *
 * PROVISIONAL CONTRACT: these types mirror the backend branch
 * `feat/2.05-hash-chain` (app/diary/schemas.py). Update them when the final
 * endpoint documentation arrives.
 *
 * Fictional data only. Entries are append-only: there is no update or delete.
 */

import { apiRequest } from './client';

/* ---------- writing modes ---------- */

export type WritingMode = 'verbatim' | 'light_fix' | 'review';

export const WRITING_MODES: readonly { value: WritingMode; label: string; description: string }[] = [
  { value: 'verbatim', label: 'Verbatim', description: 'Saved exactly as you wrote it. No changes.' },
  {
    value: 'light_fix',
    label: 'Light Fix',
    description: 'Saved exactly as you wrote it. Suggested spelling and punctuation fixes are shown separately.',
  },
  {
    value: 'review',
    label: 'Review',
    description: 'Saved exactly as you wrote it and marked for review.',
  },
];

export function writingModeLabel(mode: string): string {
  return WRITING_MODES.find((m) => m.value === mode)?.label ?? mode;
}

/* ---------- API types (mirror backend schemas) ---------- */

export type DiaryEntry = {
  append_seq: number;
  /** ISO 8601 with UTC offset; when the user says it was written. */
  created_at: string;
  /** ISO 8601 with UTC offset; when the server stored it. */
  appended_at: string;
  title: string;
  /** The original text, exactly as saved. Never modified. */
  content: string;
  writing_mode: WritingMode | string;
  prev_hash: string;
  entry_hash: string;
};

/** A Light Fix suggestion. Never stored; never replaces the original. */
export type LightFixSuggestion = {
  corrected: string;
  /** Inline diff: `[-removed-]` and `{+added+}`. */
  diff: string;
  has_changes: boolean;
  topics: string[];
};

export type NewEntry = {
  title: string;
  content: string;
  writing_mode: WritingMode;
  /** Optional ISO 8601 with UTC offset. Omit to let the server use "now". */
  created_at?: string;
};

export type ChainVerification = {
  valid: boolean;
  checked: number;
  first_invalid_seq: number | null;
  reason: string | null;
  tip_seq: number | null;
  tip_hash: string | null;
  checkpoint_checked: boolean;
};

type WithNotice = { notice: string };

/* ---------- endpoints ---------- */

export async function checkHealth(): Promise<{ status: string }> {
  return apiRequest('/health', { requireDevKey: false, timeoutMs: 8_000 });
}

/** POST /dev/entries */
export async function createEntry(
  entry: NewEntry,
): Promise<{ entry: DiaryEntry; suggestion: LightFixSuggestion | null }> {
  const body: NewEntry = { title: entry.title, content: entry.content, writing_mode: entry.writing_mode };
  if (entry.created_at) body.created_at = entry.created_at;
  const res = await apiRequest<WithNotice & { entry: DiaryEntry; suggestion: LightFixSuggestion | null }>(
    '/dev/entries',
    { method: 'POST', body },
  );
  return { entry: res.entry, suggestion: res.suggestion };
}

/** GET /dev/entries (chain order: oldest first). */
export async function listEntries(): Promise<DiaryEntry[]> {
  const res = await apiRequest<WithNotice & { count: number; entries: DiaryEntry[] }>('/dev/entries');
  return res.entries;
}

/** GET /dev/entries/{append_seq} */
export async function getEntry(appendSeq: number): Promise<DiaryEntry> {
  const res = await apiRequest<WithNotice & { entry: DiaryEntry }>(`/dev/entries/${appendSeq}`);
  return res.entry;
}

/** GET /dev/entries/{append_seq}/suggestion */
export async function getLightFixSuggestion(appendSeq: number): Promise<LightFixSuggestion> {
  const res = await apiRequest<WithNotice & { append_seq: number; suggestion: LightFixSuggestion }>(
    `/dev/entries/${appendSeq}/suggestion`,
  );
  return res.suggestion;
}

/** GET /dev/entries/verify. The hash chain is tamper evidence, not encryption. */
export async function verifyChain(): Promise<ChainVerification> {
  const res = await apiRequest<WithNotice & ChainVerification>('/dev/entries/verify');
  return {
    valid: res.valid,
    checked: res.checked,
    first_invalid_seq: res.first_invalid_seq,
    reason: res.reason,
    tip_seq: res.tip_seq,
    tip_hash: res.tip_hash,
    checkpoint_checked: res.checkpoint_checked,
  };
}

/* ---------- pure helpers ---------- */

export type DiffPart = { op: 'equal' | 'delete' | 'insert'; text: string };

/** Split the backend's inline diff (`[-old-]{+new+}`) into styled parts. */
export function parseDiff(diff: string): DiffPart[] {
  const parts: DiffPart[] = [];
  const pattern = /\[-([\s\S]*?)-\]|\{\+([\s\S]*?)\+\}/g;
  let last = 0;
  for (let match = pattern.exec(diff); match; match = pattern.exec(diff)) {
    if (match.index > last) parts.push({ op: 'equal', text: diff.slice(last, match.index) });
    if (match[1] !== undefined) parts.push({ op: 'delete', text: match[1] });
    else parts.push({ op: 'insert', text: match[2] });
    last = pattern.lastIndex;
  }
  if (last < diff.length) parts.push({ op: 'equal', text: diff.slice(last) });
  return parts;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO 8601 with the device's UTC offset, e.g. 2026-11-27T12:00:00+08:00. */
export function toIsoWithOffset(date: Date): string {
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

/**
 * Parse the editor's optional date field (YYYY-MM-DD).
 * Returns undefined when empty (server uses "now"), null when invalid,
 * otherwise an ISO timestamp at local noon of that day.
 */
export function dateInputToIso(input: string): string | undefined | null {
  const value = input.trim();
  if (!value) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day, 12, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return toIsoWithOffset(date);
}

/** One-line preview of an entry's text for cards and lists. */
export function entryPreview(content: string, max = 120): string {
  const flat = content.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}…` : flat;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Nov 22, 2026 · 7:01 PM" in device local time; falls back to the raw string. */
export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const hours = date.getHours() % 12 || 12;
  const ampm = date.getHours() < 12 ? 'AM' : 'PM';
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()} · ${hours}:${pad(date.getMinutes())} ${ampm}`;
}
