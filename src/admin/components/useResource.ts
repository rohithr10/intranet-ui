import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../../lib/api';
import type { Paginated } from '../../types/api';

type Query = Record<string, string | number | boolean | undefined | null>;

interface ListState<T> {
  data: Paginated<T> | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Paginated list loader shared by the admin tables: aborts the previous request
 * when the query changes, so a fast typist cannot have an old response land
 * after a newer one.
 */
export function usePaginatedList<T>(path: string, query: Query, enabled = true): ListState<T> {
  const [data, setData] = useState<Paginated<T> | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const key = JSON.stringify(query);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    api
      .get<Paginated<T>>(path, JSON.parse(key) as Query, controller.signal)
      .then((payload) => {
        setData(payload);
        setError(null);
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return;
        setError(errorMessage(err));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [path, key, nonce, enabled]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, loading, error, reload };
}

interface SingleState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Single-shot loader for non-paginated endpoints (roles, permissions, stats). */
export function useResource<T>(path: string, enabled = true): SingleState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    api
      .get<T>(path, undefined, controller.signal)
      .then((payload) => {
        setData(payload);
        setError(null);
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return;
        setError(errorMessage(err));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [path, nonce, enabled]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, loading, error, reload };
}
