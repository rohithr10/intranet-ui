import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

type OptionMap = Record<string, unknown>;

interface OptionsApi {
  loading: boolean;
  text: (key: string, fallback: string) => string;
  number: (key: string, fallback: number) => number;
  boolean: (key: string, fallback: boolean) => boolean;
  json: <T>(key: string, fallback: T) => T;
  reload: () => void;
}

const OptionsContext = createContext<OptionsApi | null>(null);

/**
 * Application options, fetched once per page load.
 *
 * The portal reads its headline, page size, feature flags and footer from here,
 * so changing an option in the admin changes the rendered page — with the
 * original hardcoded strings surviving only as fallbacks for a cold database.
 */
export function OptionsProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<OptionMap>({});
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<{ options: OptionMap }>('/public/options')
      .then((data) => {
        if (!cancelled) setOptions(data.options ?? {});
      })
      .catch(() => {
        if (!cancelled) setOptions({});
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [nonce]);

  const value = useMemo<OptionsApi>(
    () => ({
      loading,
      text: (key, fallback) => {
        const value = options[key];
        return typeof value === 'string' && value.length > 0 ? value : fallback;
      },
      number: (key, fallback) => {
        const value = options[key];
        return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
      },
      boolean: (key, fallback) => {
        const value = options[key];
        return typeof value === 'boolean' ? value : fallback;
      },
      json: <T,>(key: string, fallback: T) => {
        const value = options[key];
        return value && typeof value === 'object' ? (value as T) : fallback;
      },
      reload: () => setNonce((n) => n + 1),
    }),
    [options, loading],
  );

  return <OptionsContext.Provider value={value}>{children}</OptionsContext.Provider>;
}

export function useOptions(): OptionsApi {
  const context = useContext(OptionsContext);
  if (!context) throw new Error('useOptions must be used inside an OptionsProvider');
  return context;
}
