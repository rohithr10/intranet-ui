import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, onSessionExpired } from './api';
import type { SessionUser } from '../types/api';

interface AuthState {
  user: SessionUser | null;
  /** True until the initial `/auth/me` settles, so routes do not flash. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<SessionUser>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Permission check used by both navigation and action buttons. */
  can: (...permissions: string[]) => boolean;
  canAny: (...permissions: string[]) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api.get<{ user: SessionUser }>('/auth/me');
      setUser(data.user);
    } catch (err) {
      // 401 here is the normal "not signed in" case, not a failure.
      if (!(err instanceof ApiError) || !err.isUnauthenticated) {
        // eslint-disable-next-line no-console
        console.warn('Could not restore session', err);
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Session persistence across a refresh: the httpOnly cookie is still there,
  // so asking the API who we are is all it takes.
  useEffect(() => {
    void load();
  }, [load]);

  // When the API says the session is gone, drop the user so protected routes
  // bounce to the login screen with a message instead of erroring repeatedly.
  useEffect(() => onSessionExpired(() => setUser(null)), []);

  const signIn = useCallback(async (email: string, password: string) => {
    const data = await api.post<{ user: SessionUser }>('/auth/login', { email, password }, { skipRefresh: true });
    setUser(data.user);
    return data.user;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthState>(() => {
    const held = new Set(user?.permissions ?? []);
    const isSuperAdmin = Boolean(user?.role.isSuperAdmin);
    return {
      user,
      loading,
      signIn,
      signOut,
      refresh: load,
      can: (...permissions) => isSuperAdmin || permissions.every((p) => held.has(p)),
      canAny: (...permissions) => isSuperAdmin || permissions.some((p) => held.has(p)),
    };
  }, [user, loading, signIn, signOut, load]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an AuthProvider');
  return context;
}
