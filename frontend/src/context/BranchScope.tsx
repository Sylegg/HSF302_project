import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import type { Branch, BranchOption } from '../api/tv2';
import { useList } from '../pages/tv2/Shared';
import { useAccountSession } from './foundationSessionContext';

type Scope = {
  catalog: ReturnType<typeof useList<Branch>>;
  branchOptions: BranchOption[];
  branchId: string;
  branchInactive: boolean;
  nameOf: (id: string) => string;
  chooseBranch: (id: string) => void;
};
const BranchContext = createContext<Scope | null>(null);

export function BranchScope({ children }: { children: ReactNode }) {
  const account = useAccountSession()?.account;
  const adminId = account?.role === 'admin' ? account.accountId : undefined;
  const staffBranchId = account?.role === 'staff' ? account.staffBranchId : undefined;
  const catalog = useList<Branch>(adminId ? '/admin/branches' : null);
  const [chosen, setChosen] = useState<{ accountId: string; branchId: string }>();
  const { pathname } = useLocation();
  const publicCatalog = useList<BranchOption>(staffBranchId || /^\/orders(?:\/|$)/.test(pathname) ? '/branches' : null);
  const [params, setParams] = useSearchParams();
  const requested = /^\/(admin|ops)\//.test(pathname) ? params.get('branchId') : null;
  const storageKey = adminId ? `courtline:branch:${adminId}` : null;
  const storedBranch = useMemo(() => {
    if (!storageKey) return null;
    try { return window.sessionStorage.getItem(storageKey); } catch { return null; }
  }, [storageKey]);
  const remembered = chosen?.accountId === adminId ? chosen?.branchId ?? storedBranch : storedBranch;
  const choices = catalog.data ?? [];
  const branch = requested
    ? choices.find(row => row.branchId === requested)
    : choices.find(row => row.branchId === remembered) ?? choices.find(row => row.operatingStatus === 'active') ?? choices[0];
  const branchId = adminId ? branch?.branchId ?? '' : staffBranchId ?? '';
  const validRequest = requested && requested === branch?.branchId ? requested : null;

  useEffect(() => {
    if (adminId && validRequest) setChosen({ accountId: adminId, branchId: validRequest });
  }, [adminId, validRequest]);

  useEffect(() => {
    if (!storageKey || !chosen || chosen.accountId !== adminId) return;
    try { window.sessionStorage.setItem(storageKey, chosen.branchId); } catch { /* Current tab state is available. */ }
  }, [storageKey, chosen, adminId]);

  function chooseBranch(id: string) {
    if (!adminId || !choices.some(row => row.branchId === id)) return;
    setChosen({ accountId: adminId, branchId: id });
    if (requested && requested !== id) {
      const next = new URLSearchParams(params);
      next.delete('branchId');
      if (pathname === '/ops/bookings' || pathname === '/ops/maintenance') {
        for (const key of ['detailBookingId', 'detailSeriesId', 'bookingId', 'walkIn', 'courtId', 'startTime', 'endTime']) {
          next.delete(key);
        }
      }
      setParams(next, { replace: true });
    }
  }

  function nameOf(id: string) {
    const options = adminId ? catalog.data : publicCatalog.data;
    return options?.find(branch => branch.branchId === id)?.name ?? `Chi nhánh #${id}`;
  }

  const branchInactive = !!adminId && branch?.operatingStatus === 'inactive';
  return <BranchContext.Provider value={{
    catalog, branchOptions: publicCatalog.data ?? [], branchId, branchInactive, nameOf, chooseBranch,
  }}>
    {children}
  </BranchContext.Provider>;
}

export function useBranchScope() {
  const scope = useContext(BranchContext);
  if (!scope) throw new Error('BranchScope required');
  return scope;
}
