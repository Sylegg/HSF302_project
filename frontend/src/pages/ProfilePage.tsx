import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CalendarCheck, LayoutDashboard, LogOut, Mail, MapPin, Phone, ShieldCheck, Ticket } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useBranchScope } from '../context/BranchScope';
import { initialsOf, useSignOut } from '../components/layout/ProfileMenu';
import { Button } from '../components/ui/Primitives';
import type { LoyaltyView } from '../api/finance';
import type { Page } from '../api/tv2';
import { Notice, useJson } from './tv2/Shared';
import { formatNumber } from '../utils/format';

const ROLE_LABEL = { Coach: 'Huấn luyện viên', Admin: 'Quản trị viên', Staff: 'Nhân viên chi nhánh', Customer: 'Khách hàng' } as const;

const InfoRow: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="flex items-center gap-3 py-3 border-b border-line last:border-b-0">
    <span className="w-9 h-9 rounded-control bg-brand-soft text-brand flex items-center justify-center shrink-0">{icon}</span>
    <div className="min-w-0">
      <p className="text-[11px] font-semibold text-ink-secondary">{label}</p>
      <p className="text-sm font-medium text-ink truncate">{value}</p>
    </div>
  </div>
);

export const ProfilePage: React.FC = () => {
  const { role, currentUser, branches, staffAssignedBranchId } = useApp();
  const { nameOf } = useBranchScope();
  const { signOut, pending } = useSignOut();
  const customer = role === 'Customer' && currentUser?.source === 'backend';
  const loyalty = useJson<LoyaltyView>(customer ? '/loyalty' : null);
  const bookings = useJson<Page<unknown>>(customer ? '/bookings?page=0&size=1' : null);

  if (role === 'Guest' || !currentUser) return <Navigate to="/login" replace />;

  const isOps = role === 'Admin' || role === 'Staff';
  const assignedBranchId = currentUser.source === 'backend' ? currentUser.branchId : staffAssignedBranchId;
  const branchName = assignedBranchId
    ? currentUser.source === 'backend' ? nameOf(assignedBranchId)
      : branches.find((b) => b.id === assignedBranchId)?.name ?? `Chi nhánh #${assignedBranchId}`
    : undefined;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="card-surface overflow-hidden">
        <div className="bg-[#073B2A] text-white p-6 flex items-center gap-4">
          <span className="w-16 h-16 rounded-full bg-lime-ball text-ink text-xl font-bold flex items-center justify-center shrink-0">
            {initialsOf(currentUser.name)}
          </span>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold truncate">{currentUser.name}</h1>
            <span className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> {ROLE_LABEL[role]}
            </span>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-8">
          <InfoRow icon={<Mail className="w-4 h-4" />} label="Email" value={currentUser.email || '—'} />
          <InfoRow icon={<Phone className="w-4 h-4" />} label="Số điện thoại" value={currentUser.phone || '—'} />
          {currentUser.source === 'mock' && (
            <InfoRow icon={<ShieldCheck className="w-4 h-4" />} label="Ngày tạo tài khoản" value={currentUser.createdAt} />
          )}
          {role === 'Staff' && (
            <InfoRow icon={<MapPin className="w-4 h-4" />} label="Chi nhánh phân công" value={branchName ?? '—'} />
          )}
          {customer && <>
            <InfoRow icon={<Ticket className="w-4 h-4" />} label="Điểm hiện có"
              value={loyalty.data ? `${formatNumber(loyalty.data.pointsBalance)} điểm` : loyalty.loading ? 'Đang tải…' : '—'} />
            <InfoRow icon={<CalendarCheck className="w-4 h-4" />} label="Tổng lượt đặt sân"
              value={bookings.data ? `${formatNumber(bookings.data.totalItems)} lượt` : bookings.loading ? 'Đang tải…' : '—'} />
            <Notice error={loyalty.error} retry={loyalty.refresh} />
            <Notice error={bookings.error} retry={bookings.refresh} />
          </>}
          {role === 'Customer' && currentUser.source === 'mock' && (
            <>
              <InfoRow icon={<Ticket className="w-4 h-4" />} label="Điểm thưởng" value={`${formatNumber(currentUser.loyaltyPoints)} điểm`} />
              <InfoRow icon={<CalendarCheck className="w-4 h-4" />} label="Tổng lượt đặt sân" value={`${currentUser.totalBookings} lượt`} />
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {isOps ? (
          <Link to="/ops/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
            <LayoutDashboard className="w-4 h-4" aria-hidden="true" /> Về bảng điều khiển
          </Link>
        ) : (
          <Link to="/bookings" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
            <CalendarCheck className="w-4 h-4" aria-hidden="true" /> Xem lịch đặt của tôi
          </Link>
        )}
        <Button variant="secondary" leftIcon={<LogOut className="w-4 h-4" />} loading={pending} onClick={() => void signOut()}>
          Đăng xuất
        </Button>
      </div>
    </div>
  );
};
