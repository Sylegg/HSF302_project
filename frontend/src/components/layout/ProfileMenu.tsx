import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, ChevronDown, LayoutDashboard, LogOut, Receipt, Ticket, UserCircle2 } from 'lucide-react';
import { apiMessage } from '../../api/tv2';
import { useApp } from '../../context/AppContext';
import { useAccountSession } from '../../context/foundationSessionContext';
import { formatNumber } from '../../utils/format';
import { useJson } from '../../pages/tv2/Shared';

const ROLE_LABEL = { Coach: 'Huấn luyện viên', Admin: 'Quản trị viên', Staff: 'Nhân viên', Customer: 'Khách hàng' } as const;

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

/** Sign out of both the mock role state and (when present) the backend session. */
export function useSignOut() {
  const { logout, addToast } = useApp();
  const accountSession = useAccountSession();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  const signOut = async () => {
    if (pending) return;
    setPending(true);
    try {
      if (accountSession?.account) await accountSession.logout();
    } catch (error) {
      addToast(apiMessage(error), 'warning');
    } finally {
      logout();
      setPending(false);
      addToast('Đã đăng xuất', 'info');
      navigate('/login', { replace: true });
    }
  };
  return { signOut, pending };
}

export const ProfileMenu: React.FC = () => {
  const { role: appRole, currentUser, branches, staffAssignedBranchId } = useApp();
  const role = useAccountSession()?.account?.role === 'admin' ? 'Admin' : appRole;
  const { signOut, pending } = useSignOut();
  const liveCustomer = useAccountSession()?.account?.role === 'customer';
  const loyalty = useJson<{ pointsBalance: number }>(liveCustomer ? '/loyalty' : null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (role === 'Guest' || !currentUser) return null;

  const isOps = role === 'Admin' || role === 'Staff';
  const branchName = branches.find((b) => b.id === staffAssignedBranchId)?.name;
  const initials = initialsOf(currentUser.name);
  const pointsText = loyalty.data
    ? formatNumber(loyalty.data.pointsBalance)
    : liveCustomer ? null : formatNumber(currentUser.loyaltyPoints);

  const itemClass =
    'flex items-center gap-2.5 w-full px-3 py-2 rounded-control text-sm text-ink hover:bg-surface-muted transition-colors duration-150 text-left';

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border border-line bg-surface hover:bg-surface-muted transition-colors duration-150 cursor-pointer"
      >
        <span className="w-8 h-8 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center">
          {initials}
        </span>
        <span className="hidden sm:block text-left leading-tight">
          <span className="block text-xs font-semibold text-ink max-w-[140px] truncate">{currentUser.name}</span>
          <span className="block text-[11px] text-ink-secondary">{ROLE_LABEL[role]}</span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-ink-secondary transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-72 z-50 rounded-card border border-line bg-surface shadow-elevated overflow-hidden"
        >
          <div className="p-4 bg-[#073B2A] text-white flex items-center gap-3">
            <span className="w-12 h-12 rounded-full bg-lime-ball text-ink text-base font-bold flex items-center justify-center shrink-0">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold truncate">{currentUser.name}</p>
              <p className="text-xs text-white/75 truncate">{currentUser.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="inline-block px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold">
                  {ROLE_LABEL[role]}
                  {role === 'Staff' && branchName ? ` · ${branchName}` : ''}
                </span>
                {!isOps && (
                  <Link
                    to="/loyalty"
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold transition-colors duration-150 num-tabular"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-lime-ball shrink-0" aria-hidden="true" />
                    <span>{pointsText ? `${pointsText} điểm` : 'Điểm thưởng'}</span>
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="p-1.5" onClick={() => setOpen(false)}>
            <Link to={role === 'Admin' ? '/admin/profile' : role === 'Coach' ? '/coach/profile' : '/profile'} role="menuitem" className={itemClass}>
              <UserCircle2 className="w-4 h-4 text-ink-secondary" aria-hidden="true" /> Hồ sơ cá nhân
            </Link>
            {role==='Coach' ? <Link to="/coach" role="menuitem" className={itemClass}>Lịch huấn luyện</Link> : isOps ? (
              <Link to="/ops/dashboard" role="menuitem" className={itemClass}>
                <LayoutDashboard className="w-4 h-4 text-ink-secondary" aria-hidden="true" /> Bảng điều khiển
              </Link>
            ) : (
              <>
                <Link to="/bookings" role="menuitem" className={itemClass}>
                  <CalendarCheck className="w-4 h-4 text-ink-secondary" aria-hidden="true" /> Lịch đặt của tôi
                </Link>
                <Link to="/orders" role="menuitem" className={itemClass}>
                  <Receipt className="w-4 h-4 text-ink-secondary" aria-hidden="true" /> Order & Biên lai
                </Link>
                <Link to="/loyalty" role="menuitem" className={itemClass}>
                  <Ticket className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
                  <span className="flex-1">Điểm thưởng & Voucher</span>
                  <span className="px-2 py-0.5 rounded-full bg-brand-soft text-brand text-xs font-semibold num-tabular">
                    {pointsText ?? '—'} điểm
                  </span>
                </Link>
              </>
            )}
          </div>

          <div className="p-1.5 border-t border-line">
            <button
              type="button"
              role="menuitem"
              disabled={pending}
              onClick={() => void signOut()}
              className={`${itemClass} text-state-danger font-semibold hover:bg-state-danger-bg disabled:opacity-50`}
            >
              <LogOut className="w-4 h-4" aria-hidden="true" /> Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
