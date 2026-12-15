/**
 * Centralized HTTP client for the ENGRAM FastAPI backend.
 *
 * Every request goes through `apiRequest`, which adds the base URL, the development
 * key header, a timeout and consistent error handling (`ApiError`). The key is never
 * included in error messages.
 *
 * No React Native imports here (plain `fetch`), so this runs in Node for smoke tests.
 */

import { getApiSettings, isValidBaseUrl } from './settings';

export const DEV_KEY_HEADER = 'X-ENGRAM-Dev-Key';
export const DEFAULT_TIMEOUT_MS = 15_000;

/** Shown to users. Never mention keys, the backend or the Developer screen here. */
const MESSAGES = {
  unavailable: 'We cannot connect right now. Please try again later.',
  network: 'We cannot connect right now. Check your Wi-Fi connection and try again.',
  timeout: 'This is taking too long. Please try again.',
  // The server may have stored an append-only entry before the reply was lost.
  saveTimeout:
    'This is taking too long. Your entry may already be saved. Check the Diary Timeline before saving again.',
};

/** Shown only on the hidden Developer screen (see `developerMessage`). */
const DEV_HINTS = {
  noUrl: 'Server address not set. Enter it on the Developer screen.',
  noKey: 'Connection key not entered. Enter it on the Developer screen.',
  badKey: 'Connection key not accepted. Re-enter it on the Developer screen.',
  network:
    'Cannot reach the server. Check that the backend is running and that your phone and computer are on the same Wi-Fi.',
};

export type ApiErrorKind =
  | 'config' // no backend URL or no development key entered
  | 'network' // server unreachable (wrong IP, server stopped, different Wi-Fi)
  | 'timeout'
  | 'unauthorized' // wrong development key (401)
  | 'not_found' // 404: entry missing, or the development API is disabled
  | 'validation' // 422: the backend rejected the input
  | 'conflict' // 409: chain verification failed or concurrent append
  | 'server' // 5xx
  | 'unknown';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  /** Technical explanation for the Developer screen. Never show it to users. */
  readonly devHint?: string;

  constructor(kind: ApiErrorKind, message: string, status?: number, devHint?: string) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.devHint = devHint;
  }
}

/** A user-facing message for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Something went wrong. Please try again.';
}

/** Developer-facing text: the technical hint plus the error kind and HTTP status. */
export function developerMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return errorMessage(error);
  return `${error.devHint ?? error.message}\n[${error.kind}${error.status ? ` · HTTP ${error.status}` : ''}]`;
}

type RequestOptions = {
  method?: 'GET' | 'POST';
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  timeoutMs?: number;
  /** Set false for public endpoints such as /health. */
  requireDevKey?: boolean;
};

/** Turn FastAPI's `detail` (string, object or validation list) into readable text. */
export function describeDetail(detail: unknown): string | null {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const { loc, msg } = item as { loc?: unknown[]; msg?: string };
        const field = Array.isArray(loc) ? loc.filter((p) => p !== 'body').join('.') : '';
        return msg ? (field ? `${field}: ${msg}` : msg) : null;
      })
      .filter(Boolean);
    return parts.length ? parts.join('\n') : null;
  }
  if (detail && typeof detail === 'object' && typeof (detail as { message?: unknown }).message === 'string') {
    return (detail as { message: string }).message;
  }
  return null;
}

function errorForStatus(status: number, detail: string | null): ApiError {
  switch (status) {
    case 401:
      return new ApiError('unauthorized', MESSAGES.unavailable, status, DEV_HINTS.badKey);
    case 404:
      // The disabled dev API answers every route with FastAPI's generic "Not Found".
      return detail && detail !== 'Not Found'
        ? new ApiError('not_found', detail, status)
        : new ApiError(
            'not_found',
            'This feature is not available on the server right now.',
            status,
          );
    case 409:
      return new ApiError('conflict', detail ?? 'The entry could not be saved. Nothing was written.', status);
    case 422:
      return new ApiError('validation', detail ?? 'The backend rejected this input.', status);
    default:
      if (status >= 500) {
        return new ApiError('server', detail ?? 'The server had a problem. Please try again.', status);
      }
      return new ApiError('unknown', detail ?? `Request failed (HTTP ${status}).`, status);
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, timeoutMs = DEFAULT_TIMEOUT_MS, requireDevKey = true } = options;
  const { baseUrl, devKey } = getApiSettings();

  if (!baseUrl || !isValidBaseUrl(baseUrl)) {
    throw new ApiError('config', MESSAGES.unavailable, undefined, DEV_HINTS.noUrl);
  }
  if (requireDevKey && !devKey) {
    throw new ApiError('config', MESSAGES.unavailable, undefined, DEV_HINTS.noKey);
  }

  const params = Object.entries(query ?? {})
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  const url = `${baseUrl}${path}${params ? `?${params}` : ''}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (requireDevKey && devKey) headers[DEV_KEY_HEADER] = devKey;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError('timeout', method === 'POST' ? MESSAGES.saveTimeout : MESSAGES.timeout);
    }
    throw new ApiError('network', MESSAGES.network, undefined, DEV_HINTS.network);
  } finally {
    clearTimeout(timer);
  }

  let data: unknown = null;
  const text = await response.text().catch(() => '');
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const detail = data && typeof data === 'object' ? describeDetail((data as { detail?: unknown }).detail) : null;
    throw errorForStatus(response.status, detail);
  }
  if (data === null) {
    throw new ApiError('unknown', 'The server sent an unexpected response.', response.status);
  }
  return data as T;
}
