/**
 * In-memory connection settings for the ENGRAM backend.
 *
 * DEVELOPMENT ONLY. The development API key is set at runtime with setDevKey() and
 * kept in this module's memory only: it is never hard-coded, never read
 * from EXPO_PUBLIC_* variables, never persisted to storage and never logged. It is
 * gone when the app process restarts.
 *
 * This file has no React Native imports so it can be type-checked and exercised in
 * plain Node.
 */

export type ApiSettings = {
  /** Backend base URL, e.g. http://192.168.1.20:8000 (no trailing slash). */
  baseUrl: string;
  /** Development key sent as X-ENGRAM-Dev-Key, or null when not entered. */
  devKey: string | null;
};

let settings: ApiSettings = { baseUrl: '', devKey: null };
const listeners = new Set<() => void>();

function update(next: Partial<ApiSettings>) {
  settings = { ...settings, ...next };
  listeners.forEach((listener) => listener());
}

/** Trim whitespace and trailing slashes: "http://host:8000/ " -> "http://host:8000". */
export function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function isValidBaseUrl(url: string): boolean {
  return /^https?:\/\/[^\s/]+(:\d+)?(\/\S*)?$/i.test(normalizeBaseUrl(url));
}

export function getApiSettings(): ApiSettings {
  return settings;
}

export function setBaseUrl(url: string) {
  update({ baseUrl: normalizeBaseUrl(url) });
}

/**
 * Clean a pasted key: strips whitespace (incl. line breaks), surrounding quotes and an
 * accidental "ENGRAM_DEV_API_KEY=" prefix copied from backend/.env.
 */
export function cleanDevKey(raw: string): string {
  return raw
    .trim()
    .replace(/^ENGRAM_DEV_API_KEY\s*=\s*/i, '')
    .replace(/^["']|["']$/g, '')
    .replace(/\s+/g, '');
}

export function setDevKey(key: string) {
  const cleaned = cleanDevKey(key);
  update({ devKey: cleaned ? cleaned : null });
}

export function clearDevKey() {
  update({ devKey: null });
}

/** For useSyncExternalStore. */
export function subscribeApiSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
