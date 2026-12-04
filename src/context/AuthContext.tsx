import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { fetchMe, login as loginRequest, register as registerRequest } from '../services/auth';
import { isOnline } from '../services/network';
import { loadQueue } from '../services/queue';
import {
  clearSession,
  loadSession,
  saveSession,
  setActiveUser,
  setToken,
  setUnauthorizedHandler,
  type AuthUser,
} from '../services/session';
import { processQueue, pullTasks } from '../services/sync';

type LogoutResult = { status: 'confirm'; pending: number } | { status: 'done' };

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  notice: string | null;
  clearNotice: () => void;
  login: (email: string, password: string) => Promise<string | null>;
  register: (nombre: string, email: string, password: string) => Promise<string | null>;
  logout: (force?: boolean) => Promise<LogoutResult>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const EXPIRED = 'Tu sesión expiró. Inicia sesión nuevamente.';

export function AuthProvider({ children, initialUser }: { children: ReactNode; initialUser?: AuthUser }) {
  const [user, setUser] = useState<AuthUser | null>(initialUser ?? null);
  const [loading, setLoading] = useState(initialUser === undefined);
  const [notice, setNotice] = useState<string | null>(null);

  const enter = useCallback(async (token: string, next: AuthUser) => {
    await saveSession(token, next);
    if (isOnline()) {
      await pullTasks();
      await processQueue();
    }
    setUser(next);
    setNotice(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearSession().then(() => {
        setUser(null);
        setNotice(EXPIRED);
      });
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (initialUser) {
      setActiveUser(initialUser.id);
      setToken('test');
      return;
    }
    let cancelled = false;
    loadSession()
      .then(async (saved) => {
        if (cancelled || !saved) return;
        const me = await fetchMe(saved.token);
        if (cancelled) return;
        if (me === 'unauthorized') {
          await clearSession();
          return;
        }
        const next = me === 'offline' ? saved.user : me;
        if (me === 'offline') {
          setToken(saved.token);
          setActiveUser(next.id);
        } else {
          await saveSession(saved.token, next);
          if (isOnline()) {
            await pullTasks();
            await processQueue();
          }
        }
        if (!cancelled) setUser(next);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await loginRequest(email, password);
      if (!result.ok) return result.error;
      await enter(result.token, result.user);
      return null;
    },
    [enter],
  );

  const register = useCallback(
    async (nombre: string, email: string, password: string) => {
      const result = await registerRequest(nombre, email, password);
      if (!result.ok) return result.error;
      await enter(result.token, result.user);
      return null;
    },
    [enter],
  );

  const logout = useCallback(
    async (force = false) => {
      const pending = user ? (await loadQueue()).length : 0;
      if (!force && pending > 0 && !isOnline()) return { status: 'confirm' as const, pending };
      if (!force && pending > 0 && isOnline()) await processQueue();
      await clearSession();
      setUser(null);
      return { status: 'done' as const };
    },
    [user],
  );

  const clearNotice = useCallback(() => setNotice(null), []);

  const value = useMemo(
    () => ({ user, loading, notice, clearNotice, login, register, logout }),
    [user, loading, notice, clearNotice, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
}
