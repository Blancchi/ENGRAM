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

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

/** A user-facing message for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Something went wrong. Please try again.';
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
      return new ApiError('unauthorized', 'The server refused the request. Please try again later.', status);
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
    throw new ApiError('config', 'The app is not connected to the server yet.');
  }
  if (requireDevKey && !devKey) {
    throw new ApiError('config', 'The app is not connected to the server yet.');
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
      throw new ApiError('timeout', 'The server took too long to respond. Please try again.');
    }
    throw new ApiError(
      'network',
      'Cannot reach the server. Check your internet connection and try again.',
    );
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
