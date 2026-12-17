import { tv2DemoLoginPath, useAccountSession, useOptionalFoundationSession } from '../../context/foundationSessionContext';
import { useBranchScope } from '../../context/BranchScope';
import { ProfileMenu } from './ProfileMenu';
import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Layers,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  RefreshCcw,
  Repeat,
  Search,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  Trophy,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SimPageState, UserRole } from '../../types/domain';
import { branchOrdersPath, orderWork, toOrder } from '../../api/tv1';
import type { OrderRecord } from '../../api/tv1';
import { Notice, useJson } from '../../pages/tv2/Shared';
import { formatVND } from '../../utils/format';
import { Button } from '../ui/Primitives';
import { ToastContainer } from '../ui/Overlays';
import { AiChatWidget } from '../chat/AiChatWidget';

const BrandLogo: React.FC<{ compact?: boolean; to?: string }> = ({ compact = false, to = '/' }) => (
  <Link to={to} className="inline-flex items-center gap-2.5 group" translate="no">
    <img
      src="/logo.png"
      alt="CourtLine"
      className={`${compact ? 'h-10 w-10' : 'h-16 w-auto'} object-contain shrink-0`}
    />
    {!compact && (
      <div className="leading-tight">
        <span className="block text-base font-bold tracking-tight text-ink">CourtLine</span>
        <span className="block text-[11px] font-medium text-ink-secondary">Pickleball Operations</span>
      </div>
    )}
  </Link>
);

function BranchAlerts({ branchId, close }: { branchId: string; close: () => void }) {
  const orders = useJson<OrderRecord[]>(branchId ? branchOrdersPath(branchId) : null);
  if (!branchId) return <p>Chọn chi nhánh để xem thông báo.</p>;
  if (orders.loading) return <p role="status">Đang tải thông báo…</p>;
  if (orders.error) return <Notice error={orders.error} retry={orders.refresh} />;
  const alerts = (orders.data ?? []).flatMap(row => {
    if (row.orderStatus === 'cancelled') return [];
    const { order, unpaid, rentals } = orderWork(toOrder(row));
    const messages = rentals.map(item => `${item.name} · Còn ${item.remaining} chưa trả`);
    if (unpaid) messages.unshift(`Chờ thu ${formatVND(order.totalDue)}`);
    if (!messages.length) return [];
    return [<Link key={order.id} onClick={close} to={`/ops/orders/${order.id}?branchId=${encodeURIComponent(branchId)}`}
      className="block rounded-control border border-line p-3 hover:bg-surface-muted">
      <strong>{order.code} · {order.customerName}</strong>
      {messages.map((message, index) => <p key={index} className="text-ink-secondary">{message}</p>)}
    </Link>];
  });
  return alerts.length ? <div className="max-h-[55vh] overflow-y-auto space-y-2">{alerts}</div>
    : <p>Không có đơn chờ thu hoặc đồ thuê cần trả.</p>;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    role: demoRole,
    currentUser,
    branches,
    staffAssignedBranchId,
    adminBranchFilter,
    setAdminBranchFilter,
    toasts,
    removeToast,
  } = useApp();

  const session = useOptionalFoundationSession();
  const identity = useAccountSession();
  const { branchId: scopedBranchId, nameOf } = useBranchScope();
  const account = identity?.account?.role === 'admin' ? identity.account : session?.account;
  const livePage = session !== null || account?.role === 'admin';
  const location = useLocation();
  const pathname = location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const labels = {coach: 'Coach', admin: 'Admin', staff: 'Staff', customer: 'Customer'} as const;
  const role: UserRole = account ? labels[account.role] : demoRole;
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [bookingMenuOpen, setBookingMenuOpen] = useState(false);
  const bookingMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBookingMenuOpen(false);
    setMobileMenuOpen(false);
    setNotifOpen(false);
  }, [pathname, scopedBranchId]);

  useEffect(() => {
    if (!bookingMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (bookingMenuRef.current && !bookingMenuRef.current.contains(e.target as Node)) {
        setBookingMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBookingMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [bookingMenuOpen]);

  const isAuthPage =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/register/verify' ||
    pathname === '/forgot-password' ||
    (import.meta.env.DEV && pathname === tv2DemoLoginPath);

  const isOpsOrAdminRole = role === 'Staff' || role === 'Admin';
  const actualStaffBranchId = livePage ? account?.staffBranchId ?? account?.branchId
    : currentUser?.branchId ?? staffAssignedBranchId;
  const assignedBranch = livePage ? undefined : branches.find((b) => b.id === actualStaffBranchId);
  const assignedBranchLabel = (livePage && actualStaffBranchId ? nameOf(actualStaffBranchId) : assignedBranch?.name)
    || (actualStaffBranchId ? `Chi nhánh #${actualStaffBranchId}` : 'Chưa được phân công chi nhánh');

  const bookingMenuItems = [
    {
      to: '/availability',
      label: 'Đặt sân vãng lai',
    },
    {
      to: '/recurring/new',
      label: 'Đặt sân cố định',
    },
  ];

  const isBookingActive =
    pathname.startsWith('/availability') ||
    pathname.startsWith('/demo/availability') ||
    pathname.startsWith('/bookings/new') ||
    pathname.startsWith('/recurring');

  const publicNavItems = [
    { to: '/tournaments', label: 'Giải đấu' },
    { to: '/rules', label: 'Luật chơi' },
  ];

  const opsNavGroups = [
    {
      title: 'Tổng quan',
      items: [
        { to: '/ops/dashboard', label: 'Bảng điều khiển', icon: LayoutDashboard, roles: ['Staff', 'Admin'] },
      ],
    },
    {
      title: 'Vận hành chi nhánh',
      items: [
        { to: '/ops/schedule', label: 'Lịch sân', icon: Calendar, roles: ['Staff', 'Admin'] },
        { to: '/ops/bookings', label: 'Quản lý đặt sân', icon: ClipboardList, roles: ['Staff', 'Admin'] },
        { to: '/ops/orders', label: 'Đơn hàng và dịch vụ', icon: CreditCard, roles: ['Staff', 'Admin'] },
        { to: '/ops/maintenance', label: 'Bảo trì sân', icon: Wrench, roles: ['Staff', 'Admin'] },
        { to: role === 'Admin' ? '/admin/tournaments' : '/ops/tournaments', label: 'Quản lý giải đấu', icon: Trophy, roles: ['Staff', 'Admin'] },
      ],
    },
    {
      title: 'Quản lý hệ thống',
      items: [
        { to: '/admin/branches', label: 'Chi nhánh và giờ hoạt động', icon: Building2, roles: ['Admin'] },
        { to: '/admin/courts', label: 'Quản lý sân', icon: Layers, roles: ['Admin'] },
        { to: '/admin/prices', label: 'Bảng giá', icon: SlidersHorizontal, roles: ['Admin'] },
        { to: '/admin/services', label: 'Dịch vụ chi nhánh', icon: Sparkles, roles: ['Staff', 'Admin'] },
        { to: role === 'Admin' ? '/admin/coaches' : '/ops/coaches', label: 'Huấn luyện viên', icon: UserCheck, roles: ['Staff', 'Admin'] },
        { to: '/admin/coach-payroll', label: 'Bảng lương HLV', icon: CreditCard, roles: ['Admin'] },
        { to: '/admin/accounts', label: 'Tài khoản và phân quyền', icon: Users, roles: ['Admin'] },
      ],
    },
    {
      title: 'Tài chính',
      items: [
        { to: role === 'Admin' ? '/admin/reports' : '/ops/reports', label: 'Báo cáo doanh thu', icon: BarChart3, roles: ['Staff', 'Admin'] },
        { to: role === 'Admin' ? '/admin/refunds' : '/ops/refunds', label: 'Quản lý hoàn tiền', icon: RefreshCcw, roles: ['Staff', 'Admin'] },
        { to: '/admin/voucher-offers', label: 'Quản lý voucher', icon: Ticket, roles: ['Admin'] },
      ],
    },
  ];

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = quickSearch.trim();
    if (!query) return;
    navigate('/ops/orders', { state: { orderSearch: query } });
    setQuickSearch('');
  };

  if (role === 'Coach') {
    return (
      <div className="min-h-screen bg-canvas text-ink">
        <ToastContainer toasts={toasts} onDismiss={removeToast} />
        <header className="sticky top-0 z-30 h-[68px] bg-surface border-b border-line px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/coach" className="inline-flex items-center gap-2.5 min-w-0 group" translate="no">
              <img
                src="/logo.png"
                alt="CourtLine"
                className="h-9 w-9 object-contain shrink-0"
              />
              <span className="font-bold text-base tracking-tight text-ink group-hover:text-brand transition-colors">
                CourtLine
              </span>
            </Link>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-control text-xs font-semibold bg-brand-soft text-brand border border-[#B8DFCE]">
              Huấn luyện viên
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<LogOut className="w-4 h-4" aria-hidden="true" />}
            onClick={async () => {
              await identity?.logout();
              navigate('/login');
            }}
          >
            Đăng xuất
          </Button>
        </header>
        {children}
      </div>
    );
  }
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Skip to Main Content Link for Keyboard Accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:px-4 focus:py-2 focus:bg-brand focus:text-white focus:rounded-control focus:shadow-elevated text-sm font-semibold"
      >
        Bỏ qua đến nội dung chính
      </a>

      <ToastContainer toasts={toasts} onDismiss={removeToast} />

      {/* ===================================================
          AUTH CLEAN LAYOUT OR ROLE-BASED SHELL
      =================================================== */}
      {isAuthPage ? (
        <main id="main-content" className="flex-1 flex flex-col">
          {children}
        </main>
      ) : isOpsOrAdminRole ? (
        /* ============= STAFF & ADMIN SIDEBAR SHELL ============= */
        <div className="flex-1 flex min-h-screen">
          {/* Desktop Left Sidebar (260px or 72px) */}
          <aside
            aria-label="Thanh điều hướng vận hành"
            className={`hidden lg:flex flex-col bg-surface border-r border-line shrink-0 transition-[width] duration-150 no-print ${
              sidebarCollapsed ? 'w-[72px]' : 'w-[260px]'
            }`}
          >
            <div className="h-[68px] px-4 border-b border-line flex items-center justify-between gap-2">
              <BrandLogo compact={sidebarCollapsed} to={role === 'Admin' ? '/ops/dashboard' : '/'} />
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-label={sidebarCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
                className="p-1.5 rounded-control text-ink-secondary hover:text-ink hover:bg-surface-muted cursor-pointer"
              >
                {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>

            {/* Branch Context Box (Admin dropdown vs Staff locked badge) */}
            {!sidebarCollapsed && !livePage && (
              <div className="p-3.5 border-b border-line bg-surface-muted/50">
                {role === 'Admin' ? (
                  <div className="space-y-1">
                    <label htmlFor="admin-branch-select" className="block text-[11px] font-semibold text-ink-secondary">
                      Phạm vi chi nhánh (Admin)
                    </label>
                    <select
                      id="admin-branch-select"
                      value={adminBranchFilter}
                      onChange={(e) => setAdminBranchFilter(e.target.value)}
                      className="w-full h-9 rounded-control border border-line bg-surface px-2.5 text-xs font-semibold text-ink cursor-pointer"
                    >
                      <option value="all">Toàn hệ thống ({branches.length} chi nhánh)</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.code})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div
                    title="Staff chỉ được phép thao tác trong chi nhánh được Admin phân công"
                    className="p-2.5 rounded-control bg-brand-soft/80 border border-[#B8DFCE] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="block text-[11px] text-ink-secondary">Chi nhánh phân công</span>
                      <span className="block text-xs font-bold text-brand truncate">
                        {assignedBranchLabel}
                      </span>
                    </div>
                    <Lock className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
                  </div>
                )}
              </div>
            )}
            {!sidebarCollapsed && livePage && isOpsOrAdminRole && (
              <div className="px-3.5 py-3 border-b border-line bg-surface-muted/50">
                <span className="block text-[11px] text-ink-secondary">
                  {role === 'Staff' ? 'Chi nhánh phân công' : 'Chi nhánh đang chọn'}
                </span>
                <span className="block text-xs font-bold text-brand">
                  {role === 'Staff' ? assignedBranchLabel : scopedBranchId ? nameOf(scopedBranchId) : 'Chọn tại màn hình quản lý'}
                </span>
              </div>
            )}

            {/* Navigation Groups */}
            <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5">
              {opsNavGroups.map((group) => {
                const visibleItems = group.items.filter((it) => it.roles.includes(role));
                if (visibleItems.length === 0) return null;
                return (
                  <div key={group.title} className="space-y-1">
                    {!sidebarCollapsed && (
                      <p className="px-2.5 pb-1 text-[11px] font-semibold text-ink-secondary">{group.title}</p>
                    )}
                    {visibleItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          title={sidebarCollapsed ? item.label : undefined}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 px-2.5 py-2 rounded-control text-[13px] font-medium transition-colors duration-150 ${
                              isActive
                                ? 'bg-brand text-white font-semibold shadow-card'
                                : 'text-ink-secondary hover:text-ink hover:bg-surface-muted'
                            } ${sidebarCollapsed ? 'justify-center' : ''}`
                          }
                        >
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                        </NavLink>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
          </aside>

          {/* Mobile Drawer for Staff/Admin */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div className="fixed inset-0 bg-[#0F1F1A]/50" onClick={() => setMobileMenuOpen(false)} />
              <div className="relative z-10 w-[270px] bg-surface h-full border-r border-line flex flex-col">
                <div className="h-16 px-4 border-b border-line flex items-center justify-between">
                  <BrandLogo to={role === 'Admin' ? '/ops/dashboard' : '/'} />
                  <button
                    type="button"
                    aria-label="Đóng menu"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-control text-ink-secondary"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <nav className="flex-1 overflow-y-auto p-3 space-y-4">
                  {opsNavGroups.map((group) => {
                    const visibleItems = group.items.filter((it) => it.roles.includes(role));
                    if (!visibleItems.length) return null;
                    return (
                      <div key={group.title} className="space-y-1">
                        <p className="px-2 text-xs font-semibold text-ink-secondary">{group.title}</p>
                        {visibleItems.map((it) => {
                          const Icon = it.icon;
                          return (
                            <NavLink
                              key={it.to}
                              to={it.to}
                              onClick={() => setMobileMenuOpen(false)}
                              className={({ isActive }) =>
                                `flex items-center gap-2.5 px-3 py-2 rounded-control text-sm font-medium ${
                                  isActive ? 'bg-brand text-white' : 'text-ink-secondary hover:bg-surface-muted'
                                }`
                              }
                            >
                              <Icon className="w-4 h-4" />
                              <span>{it.label}</span>
                            </NavLink>
                          );
                        })}
                      </div>
                    );
                  })}
                </nav>
              </div>
            </div>
          )}

          {/* Main Column */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Top Operational Header */}
            <header className="sticky top-0 z-30 h-[68px] bg-surface border-b border-line px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Mở menu điều hướng"
                  className="lg:hidden p-2 rounded-control border border-line text-ink-secondary hover:text-ink cursor-pointer"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-2 text-xs text-ink-secondary truncate">
                  <span className="font-medium text-ink">{role} Console</span>
                  <span>/</span>
                  <span className="truncate font-medium text-brand">{opsNavGroups.flatMap(group => group.items).find(item => pathname === item.to || pathname.startsWith(item.to + '/'))?.label ?? 'Hồ sơ'}</span>
                </nav>
              </div>

              <div className="flex items-center gap-3">
                <form onSubmit={handleQuickSearchSubmit} className="hidden md:block relative w-64">
                  <Search
                    className="w-4 h-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    name="ops_quick_search"
                    autoComplete="off"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    placeholder="Tìm mã đặt sân, đơn, tên, SĐT…"
                    aria-label="Tìm nhanh đơn theo mã đặt sân, mã đơn, tên hoặc SĐT"
                    className="w-full h-9 pl-9 pr-3 text-xs rounded-control bg-surface-muted border border-line focus:bg-surface focus:border-brand text-ink"
                  />
                </form>

                {/* Notifications Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((o) => !o)}
                    aria-label="Thông báo vận hành"
                    aria-expanded={notifOpen}
                    className="relative p-2 rounded-control border border-line bg-surface hover:bg-surface-muted text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    <Bell className="w-4 h-4" aria-hidden="true" />
                    </button>
                  {notifOpen && (
                    <div className="absolute -right-12 sm:right-0 mt-2 w-80 max-w-[90vw] bg-surface rounded-card border border-line shadow-elevated p-3.5 z-50 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-ink">Đơn cần xử lý · {scopedBranchId ? nameOf(scopedBranchId) : 'Chưa chọn chi nhánh'}</span>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-[11px] text-brand font-medium cursor-pointer"
                        >
                          Đóng
                        </button>
                      </div>
                      <BranchAlerts branchId={scopedBranchId} close={() => setNotifOpen(false)} />
                    </div>
                  )}
                </div>

                <ProfileMenu />
              </div>
            </header>

            <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto pb-24">
              {children}
            </main>
          </div>
        </div>
      ) : (
        /* ============= GUEST & CUSTOMER TOP HORIZONTAL NAV SHELL ============= */
        <div className="flex-1 flex flex-col">
          <header className="sticky top-0 z-30 h-[68px] bg-surface border-b border-line no-print">
            <div className="max-w-[1360px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-5 min-w-0">
                <BrandLogo />
                <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-0.5">
                  <div ref={bookingMenuRef} className="relative">
                    <button
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={bookingMenuOpen}
                      onClick={() => setBookingMenuOpen((o) => !o)}
                      className={`inline-flex items-center gap-1 px-3 py-2 rounded-control text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                        isBookingActive || bookingMenuOpen
                          ? 'bg-brand-soft text-brand font-semibold'
                          : 'text-ink-secondary hover:text-ink hover:bg-surface-muted'
                      }`}
                    >
                      <span>Đặt sân</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${bookingMenuOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {bookingMenuOpen && (
                      <div
                        role="menu"
                        aria-label="Tùy chọn đặt sân"
                        className="absolute left-0 top-full mt-2 w-48 rounded-card bg-surface border border-line shadow-elevated p-1.5 z-50 space-y-0.5"
                      >
                        {bookingMenuItems.map((item) => (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            role="menuitem"
                            onClick={() => setBookingMenuOpen(false)}
                            className={({ isActive }) =>
                              `block px-3 py-2 rounded-control text-[13px] font-medium transition-colors duration-150 ${
                                isActive
                                  ? 'bg-brand-soft text-brand font-semibold'
                                  : 'text-ink hover:bg-surface-muted'
                              }`
                            }
                          >
                            {item.label}
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </div>
                  {role === 'Customer' && (
                    <NavLink
                      to="/orders"
                      className={({ isActive }) =>
                        `px-3 py-2 rounded-control text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
                          isActive
                            ? 'bg-brand-soft text-brand font-semibold'
                            : 'text-ink-secondary hover:text-ink hover:bg-surface-muted'
                        }`
                      }
                    >
                      Thuê vợt &amp; Nước
                    </NavLink>
                  )}
                  {publicNavItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `px-3 py-2 rounded-control text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
                          isActive
                            ? 'bg-brand-soft text-brand font-semibold'
                            : 'text-ink-secondary hover:text-ink hover:bg-surface-muted'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </nav>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {role === 'Guest' && (
                  <>
                    <Button variant="ghost" size="sm" leftIcon={<LogIn className="w-4 h-4" />} onClick={() => navigate('/login')}>Đăng nhập</Button>
                    <Button variant="primary" size="sm" onClick={() => navigate('/register')}>Đăng ký tài khoản</Button>
                  </>
                )}

                <ProfileMenu />

                <button
                  type="button"
                  aria-label="Mở menu di động"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  className="lg:hidden p-2 rounded-control border border-line text-ink-secondary hover:text-ink cursor-pointer"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Mobile dropdown */}
            {mobileMenuOpen && (
              <div className="lg:hidden bg-surface border-b border-line px-4 py-3 space-y-1 shadow-elevated">
                <div className="pb-1.5 mb-1.5 border-b border-line/70 space-y-1">
                  <p className="px-3 pt-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    Đặt sân
                  </p>
                  {bookingMenuItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `block px-3 py-2 rounded-control text-sm font-medium ${
                          isActive ? 'bg-brand-soft text-brand font-semibold' : 'text-ink-secondary'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
                {role === 'Customer' && (
                  <NavLink
                    to="/orders"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `block px-3 py-2 rounded-control text-sm font-medium ${
                        isActive ? 'bg-brand-soft text-brand font-semibold' : 'text-ink-secondary'
                      }`
                    }
                  >
                    Thuê vợt &amp; Nước
                  </NavLink>
                )}
                {publicNavItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `block px-3 py-2 rounded-control text-sm font-medium ${
                        isActive ? 'bg-brand-soft text-brand font-semibold' : 'text-ink-secondary'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            )}
          </header>

          <main id="main-content" className="flex-1 pb-24">
            {children}
          </main>

          <footer className="bg-surface border-t border-line py-10 px-4 sm:px-6 no-print">
            <div className="max-w-[1360px] mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
              <div className="space-y-2.5">
                <BrandLogo />
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Hệ thống vận hành cụm sân Pickleball tiêu chuẩn thi đấu tại TP.HCM. Đặt sân theo khung 30 phút, báo giá tự động minh bạch.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-ink">Hệ thống chi nhánh</h3>
                <p className="text-xs text-ink-secondary">Xem chi nhánh đang hoạt động và giờ sân trống khi tra cứu.</p>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-ink">Dịch vụ & Tiện ích</h3>
                <ul className="space-y-1.5 text-xs text-ink-secondary">
                  <li>
                    <Link to="/availability" className="hover:text-brand">
                      Tra cứu sân trống & báo giá
                    </Link>
                  </li>
                  <li>
                    <Link to="/recurring/new" className="hover:text-brand">
                      Đặt lịch cố định hàng tuần
                    </Link>
                  </li>
                  <li>
                    <Link to="/tournaments" className="hover:text-brand">
                      Giải đấu đôi cộng đồng
                    </Link>
                  </li>
                  <li>
                    <Link to="/rules" className="hover:text-brand">
                      Cẩm nang luật chơi Pickleball
                    </Link>
                  </li>
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-ink">Chi nhánh</h3>
                <Link to="/availability" className="text-xs text-ink-secondary hover:text-brand">
                  Tra cứu khung giờ đặt sân theo chi nhánh
                </Link>
              </div>
            </div>
          </footer>
        </div>
      )}
      {!isAuthPage && (role === 'Guest' || role === 'Customer') && <AiChatWidget />}
    </div>
  );
};
