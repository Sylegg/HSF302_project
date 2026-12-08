import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { api, ApiError } from '../api/tv2';
import type { Account } from '../api/tv2';

type Session = { account: Account | null; loading: boolean; error: unknown; reload: () => void;
  login: (identifier: string, password: string) => Promise<Account>; logout: () => Promise<void> };

const SessionContext = createContext<Session | null>(null);

export function FoundationSession({ children }: {children: ReactNode}) {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);
  const reload = () => { setLoading(true); setRevision(value => value + 1); };

  useEffect(() => {
    const controller = new AbortController();
    api<Account>('/auth/me', 'GET', undefined, controller.signal)
      .then(value => { setAccount(value); setError(null); })
      .catch(cause => {
        if (controller.signal.aborted) return;
        setAccount(null);
        setError(cause instanceof ApiError && cause.status === 401 ? null : cause);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const expire = () => setAccount(null);
    window.addEventListener('foundation-session-expired', expire);
    return () => window.removeEventListener('foundation-session-expired', expire);
  }, []);

  async function login(identifier: string, password: string) {
    const authenticated = await api<Account>('/auth/login', 'POST', { identifier, password });
    setAccount(authenticated);
    setError(null);
    return authenticated;
  }

  async function logout() {
    await api<void>('/auth/logout', 'POST');
    setAccount(null);
    setError(null);
  }

  return <SessionContext.Provider value={{ account, loading, error, reload, login, logout }}>
    {children}
  </SessionContext.Provider>;
}

export function useFoundationSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('FoundationSession required');
  return session;
}
