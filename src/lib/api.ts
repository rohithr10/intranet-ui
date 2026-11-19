import type { ApiEnvelope } from '../types/api';

const BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

/** A failed request, carrying everything a screen needs to explain itself. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
    readonly field?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isUnauthenticated(): boolean {
    return this.status === 401;
  }
  get isForbidden(): boolean {
    return this.status === 403;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: Method;
  body?: unknown;
  /** FormData for uploads; skips JSON encoding. */
  form?: FormData;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  /** Set for the login/refresh calls themselves, which must not recurse. */
  skipRefresh?: boolean;
}

/** Listeners notified when the session is gone, so the app can redirect once. */
const sessionListeners = new Set<() => void>();

export function onSessionExpired(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = `${BASE}/api${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Asks the API for a new access token. Concurrent callers share one request so
 * a burst of 401s (a dashboard loading six panels at once) does not fire six
 * refreshes.
 */
async function refreshSession(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    try {
      const response = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: csrfHeaders(),
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      // Cleared on the next tick so simultaneous callers all see this result.
      setTimeout(() => {
        refreshInFlight = null;
      }, 0);
    }
  })();
  return refreshInFlight;
}

function csrfHeaders(): Record<string, string> {
  const token = readCookie('csrf_token');
  return token ? { 'X-CSRF-Token': token } : {};
}

async function send<T>(path: string, options: RequestOptions, retrying = false): Promise<T> {
  const { method = 'GET', body, form, query, signal } = options;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') Object.assign(headers, csrfHeaders());
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      // The session lives in an httpOnly cookie, so every call must send it.
      credentials: 'include',
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.', 'NETWORK_ERROR');
  }

  if (response.status === 204) return undefined as T;

  let payload: ApiEnvelope<T> & { code?: string; field?: string; details?: unknown };
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    throw new ApiError(response.status, `Unexpected response from the server (${response.status})`);
  }

  if (!response.ok || payload.success === false) {
    const code = payload.code;

    // An expired access token is recoverable: refresh once, then replay.
    const recoverable =
      response.status === 401 &&
      !retrying &&
      !options.skipRefresh &&
      (code === 'TOKEN_EXPIRED' || code === 'UNAUTHENTICATED');

    if (recoverable && (await refreshSession())) {
      return send<T>(path, options, true);
    }

    if (response.status === 401) {
      for (const listener of sessionListeners) listener();
    }

    throw new ApiError(
      response.status,
      payload.message ?? `Request failed (${response.status})`,
      code,
      payload.field,
      payload.details,
    );
  }

  return payload.data;
}

export const api = {
  get: <T>(path: string, query?: RequestOptions['query'], signal?: AbortSignal) =>
    send<T>(path, { method: 'GET', query, signal }),
  post: <T>(path: string, body?: unknown, options: Partial<RequestOptions> = {}) =>
    send<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown) => send<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) => send<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string, query?: RequestOptions['query']) => send<T>(path, { method: 'DELETE', query }),
  upload: <T>(path: string, form: FormData) => send<T>(path, { method: 'POST', form }),
};

export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
