import { createContext, useContext } from 'react';
import type { Account } from '../api/tv2';

type Session = { account: Account | null; identifier: string | null; loading: boolean; error: unknown; reload: () => void;
  login: (identifier: string, password: string) => Promise<Account>; logout: () => Promise<void> };

export const SessionContext = createContext<{ session: Session; active: boolean } | null>(null);

export const tv2DemoLoginPath = '/tv2/demo-login';

export function useOptionalFoundationSession() {
  const context = useContext(SessionContext);
  return context?.active ? context.session : null;
}

export function useAccountSession() {
  return useContext(SessionContext)?.session ?? null;
}

export function useFoundationSession() {
  const session = useOptionalFoundationSession();
  if (!session) throw new Error('FoundationSession required');
  return session;
}
