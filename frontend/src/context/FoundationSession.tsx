import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { api, ApiError } from '../api/tv2';
import type { Account } from '../api/tv2';
import { SessionContext, tv2DemoLoginPath } from './foundationSessionContext';

const demoIdentityKey = 'pickleball:demo-login-identity:v1';
type DemoIdentity = { accountId: string; identifier: string };

function readDemoIdentity(): DemoIdentity | null {
  if (!import.meta.env.DEV) return null;
  try {
    const raw = window.sessionStorage.getItem(demoIdentityKey);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || !('accountId' in value) || !('identifier' in value)) return null;
    return typeof value.accountId === 'string' && typeof value.identifier === 'string'
      ? { accountId: value.accountId, identifier: value.identifier }
      : null;
  } catch {
    return null;
  }
}

function rememberDemoIdentity(identity: DemoIdentity | null) {
  if (!import.meta.env.DEV) return;
  try {
    if (identity) window.sessionStorage.setItem(demoIdentityKey, JSON.stringify(identity));
    else window.sessionStorage.removeItem(demoIdentityKey);
  } catch {
    // The current session still works when browser storage is disabled.
  }
}

const sessionPaths = new Set([
  '/admin/profile', '/ops/bookings/recurring-preview',
  '/availability', '/admin/branches', '/admin/courts', '/admin/court-types',
  '/admin/prices', '/admin/services', '/ops/maintenance', '/ops/schedule',
  '/admin/accounts', '/admin/tournaments', '/ops/tournaments', '/tournaments',
  '/admin/reports', '/ops/reports', '/ops/dashboard', '/admin/coaches', '/admin/coach-payroll', '/ops/coaches',
  '/demo/admin/tournaments', '/demo/ops/tournaments',
  '/bookings', '/bookings/new', '/recurring/new', '/ops/bookings',
]);

export function FoundationSession({ children }: {children: ReactNode}) {
  const pathname = useLocation().pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const active = /^\/coach(?:\/|$)/.test(pathname) || sessionPaths.has(pathname)
    || /^\/(?:ops\/)?orders(?:\/|$)/.test(pathname)
    || /^\/(?:bookings|recurring)(?:\/|$)/.test(pathname)
    || /^\/tournaments\/[^/]+$/.test(pathname)
    || (import.meta.env.DEV && pathname === tv2DemoLoginPath);
  const observeSession = true;
  const [account, setAccount] = useState<Account | null>(null);
  const [demoIdentity, setDemoIdentity] = useState(readDemoIdentity);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);
  const reload = () => { setLoading(true); setRevision(value => value + 1); };

  useEffect(() => {
    if (!observeSession) {
      setAccount(null);
      setError(null);
      setLoading(true);
      return;
    }
    const controller = new AbortController();
    api<Account>('/auth/me', 'GET', undefined, controller.signal)
      .then(value => {
        if (controller.signal.aborted) return;
        setAccount(value);
        setError(null);
      })
      .catch(cause => {
        if (controller.signal.aborted) return;
        setAccount(null);
        setError(cause instanceof ApiError && cause.status === 401 ? null : cause);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [observeSession, revision]);

  useEffect(() => {
    if (!observeSession) return;
    const expire = () => setAccount(null);
    window.addEventListener('foundation-session-expired', expire);
    return () => window.removeEventListener('foundation-session-expired', expire);
  }, [observeSession]);

  async function login(identifier: string, password: string) {
    const authenticated = await api<Account>('/auth/login', 'POST', { identifier, password });
    const identity = { accountId: authenticated.accountId, identifier };
    rememberDemoIdentity(identity);
    setDemoIdentity(identity);
    setAccount(authenticated);
    setError(null);
    return authenticated;
  }

  async function logout() {
    await api<void>('/auth/logout', 'POST');
    rememberDemoIdentity(null);
    setDemoIdentity(null);
    setAccount(null);
    setError(null);
  }

  const identifier = demoIdentity && demoIdentity.accountId === account?.accountId ? demoIdentity.identifier : null;
  const session = { account, identifier, loading, error, reload, login, logout };
  return <SessionContext.Provider value={{ session, active }}>
    {children}
  </SessionContext.Provider>;
}
