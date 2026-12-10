import { tv2DemoLoginPath, useAccountSession, useOptionalFoundationSession } from '../../context/foundationSessionContext';
import { apiMessage } from '../../api/tv2';
import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileCheck2,
  Layers,
  LayoutDashboard,
  Lock,
  LogIn,
  Menu,
  Palette,
  RefreshCcw,
  Repeat,
  Search,
  Settings2,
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
import { formatNumber } from '../../utils/format';
import { Button } from '../ui/Primitives';
import { ToastContainer } from '../ui/Overlays';

const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <Link to="/" className="inline-flex items-center gap-2.5 group" translate="no">
    <span className="w-9 h-9 rounded-control bg-brand flex items-center justify-center shrink-0 shadow-card">
      <svg viewBox="0 0 28 28" className="w-5 h-5" aria-hidden="true">
        <rect x="3" y="5" width="22" height="18" rx="2.5" fill="none" stroke="#FFFFFF" strokeWidth="2" />
        <line x1="14" y1="5" x2="14" y2="23" stroke="#FFFFFF" strokeWidth="2" />
        <line x1="9" y1="5" x2="9" y2="23" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.65" />
        <line x1="19" y1="5" x2="19" y2="23" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.65" />
        <circle cx="20.5" cy="10" r="3" fill="#C6F432" />
      </svg>
    </span>
    {!compact && (
      <div className="leading-tight">
        <span className="block text-base font-bold tracking-tight text-ink">CourtLine</span>
        <span className="block text-[11px] font-medium text-ink-secondary">Pickleball Operations</span>
      </div>
    )}
  </Link>
);

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    role: demoRole,
    setRole,
    currentUser,
    branches,
    staffAssignedBranchId,
    adminBranchFilter,
    setAdminBranchFilter,
    simState,
    setSimState,
    toasts,
    removeToast,
    addToast,
  } = useApp();

  const session = useOptionalFoundationSession();
  const accountSession = useAccountSession();
  const account = session?.account;
  const livePage = session !== null;
  const location = useLocation();
  const pathname = location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const labels = {admin: 'Admin', staff: 'Staff', customer: 'Customer'} as const;
  const role: UserRole = livePage ? (account ? labels[account.role] : 'Guest') : demoRole;
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoExpanded, setDemoExpanded] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isAuthPage =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/register/verify' ||
    pathname === '/forgot-password' ||
    (import.meta.env.DEV && pathname === tv2DemoLoginPath);

  const fromTournament = /^\/(?:demo\/)?(?:admin\/|ops\/)?tournaments(?:\/|$)/.test(pathname);
  const demoTournamentMode = fromTournament && pathname.startsWith('/demo/');

  async function signOut(changeAccount: boolean) {
    if (!accountSession?.account || signingOut) return;
    setSigningOut(true);
    try {
      await accountSession.logout();
      navigate(changeAccount ? tv2DemoLoginPath : '/login', {
        replace: true,
        state: changeAccount ? { fromTournament, demoTournamentMode } : undefined,
      });
    } catch (error) {
      addToast(apiMessage(error), 'error');
    } finally {
      setSigningOut(false);
    }
  }

  const accountControls = !isAuthPage && (accountSession?.account || import.meta.env.DEV) && (
    accountSession?.account ? (
      <details key={pathname} className="relative shrink-0">
        <summary className="list-none cursor-pointer rounded-control border border-line px-3 py-2 text-xs font-semibold text-ink hover:bg-surface-muted [&::-webkit-details-marker]:hidden">
          Tài khoản
        </summary>
        <div className="absolute right-0 top-full z-50 mt-2 w-48 space-y-1 rounded-control border border-line bg-surface p-2 shadow-elevated">
          <p className="px-2 py-1 text-xs text-ink-secondary">{labels[accountSession.account.role]}</p>
          {import.meta.env.DEV && (
            <button type="button" disabled={signingOut} onClick={() => void signOut(true)}
              className="w-full rounded-control px-2 py-2 text-left text-sm text-ink hover:bg-surface-muted disabled:opacity-50">
              Đổi tài khoản demo
            </button>
          )}
          <button type="button" disabled={signingOut} onClick={() => void signOut(false)}
            className="w-full rounded-control px-2 py-2 text-left text-sm text-ink hover:bg-surface-muted disabled:opacity-50">
            Đăng xuất
          </button>
        </div>
      </details>
    ) : !livePage && (
      <Link to={tv2DemoLoginPath} state={{ fromTournament, demoTournamentMode }}
        className="shrink-0 rounded-control border border-line px-3 py-2 text-xs font-semibold text-brand hover:bg-surface-muted">
        Tài khoản demo
      </Link>
    )
  );

  const isOpsOrAdminRole = role === 'Staff' || role === 'Admin';
  const actualStaffBranchId = account?.staffBranchId || staffAssignedBranchId;
  const assignedBranch = branches.find((b) => b.id === actualStaffBranchId);
  const assignedBranchLabel = assignedBranch?.name
    || (account?.staffBranchId ? `Chi nhánh #${account.staffBranchId}` : 'Chi nhánh Quận 1');

  const publicNavItems = [
    { to: '/availability', label: 'Đặt sân lẻ' },
    { to: '/recurring/new', label: 'Đặt lịch cố định' },
    { to: '/tournaments', label: 'Giải đấu đôi' },
    { to: '/rules', label: 'Luật chơi' },
    { to: '/style-guide', label: 'Style Guide' },
  ];

  const opsNavGroups = [
    {
      title: 'Vận hành chi nhánh',
      items: [
        { to: '/ops/dashboard', label: 'Bảng điều khiển', icon: LayoutDashboard, roles: ['Staff', 'Admin'] },
        { to: '/ops/schedule', label: 'Lưới lịch sân 30p', icon: Calendar, roles: ['Staff', 'Admin'] },
        { to: '/ops/bookings', label: 'Booking & Walk-in', icon: ClipboardList, roles: ['Staff', 'Admin'] },
        { to: '/ops/orders', label: 'Mượn/Trả vợt & Order', icon: CreditCard, roles: ['Staff', 'Admin'] },
        { to: '/ops/service-offerings', label: 'Dịch vụ chi nhánh', icon: Sparkles, roles: ['Staff', 'Admin'] },
        { to: '/ops/maintenance', label: 'Lịch bảo trì sân', icon: Wrench, roles: ['Staff', 'Admin'] },
        { to: '/ops/tournaments', label: 'Vận hành giải đấu', icon: Trophy, roles: ['Staff', 'Admin'] },
      ],
    },
    {
      title: 'Cấu hình hệ thống',
      items: [
        { to: '/admin/branches', label: 'Chi nhánh & Giờ mở', icon: Building2, roles: ['Admin'] },
        { to: '/admin/courts', label: 'Loại sân & Mã sân', icon: Layers, roles: ['Admin'] },
        { to: '/admin/prices', label: 'Ma trận Bảng giá', icon: SlidersHorizontal, roles: ['Admin'] },
        { to: '/admin/services', label: 'Danh mục Dịch vụ', icon: Sparkles, roles: ['Admin'] },
        { to: '/admin/coaches', label: 'HLV & Lịch rảnh', icon: UserCheck, roles: ['Admin'] },
        { to: '/ops/coaches', label: 'HLV & Lịch rảnh', icon: UserCheck, roles: ['Staff'] },
        { to: '/admin/tournaments', label: 'Quản trị Giải đấu', icon: Award, roles: ['Admin'] },
      ],
    },
    {
      title: 'Tài chính & Quản trị',
      items: [
        { to: '/admin/accounts', label: 'Tài khoản & Phân quyền', icon: Users, roles: ['Admin'] },
        { to: '/admin/reconciliation', label: 'Đối soát thanh toán', icon: FileCheck2, roles: ['Admin'] },
        { to: '/admin/refunds', label: 'Quản lý Hoàn tiền', icon: RefreshCcw, roles: ['Admin'] },
        { to: '/admin/voucher-offers', label: 'Ưu đãi Đổi điểm', icon: Ticket, roles: ['Admin'] },
        { to: '/ops/reports', label: 'Báo cáo Thực thu', icon: BarChart3, roles: ['Staff', 'Admin'] },
      ],
    },
    {
      title: 'Tiện ích & Chuẩn giao diện',
      items: [
        { to: '/style-guide', label: 'Design System Guide', icon: Palette, roles: ['Staff', 'Admin'] },
        { to: '/availability', label: 'Giao diện Đặt sân khách', icon: CalendarClock, roles: ['Staff', 'Admin'] },
        { to: '/rules', label: 'Cẩm nang Luật chơi', icon: BookOpen, roles: ['Staff', 'Admin'] },
      ],
    },
  ];

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim().toUpperCase();
    if (!q) return;
    if (q.startsWith('ORD')) {
      navigate('/ops/orders');
    } else if (q.startsWith('BK')) {
      navigate('/ops/bookings');
    } else {
      navigate('/ops/bookings');
    }
    setQuickSearch('');
  };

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
              <BrandLogo compact={sidebarCollapsed} />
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
                      <option value="all">Toàn hệ thống (3 chi nhánh)</option>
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
                  <BrandLogo />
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
            <header className="sticky top-0 z-30 h-[68px] bg-surface/95 border-b border-line px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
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
                  <span className="truncate font-medium text-brand">{location.pathname}</span>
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
                    placeholder="Tìm BK-2612, ORD, SĐT…"
                    aria-label="Tìm kiếm nhanh Booking hoặc Order"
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
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-state-danger" />
                  </button>
                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 bg-surface rounded-card border border-line shadow-elevated p-3.5 z-50 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-ink">Cảnh báo vận hành hôm nay</span>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-[11px] text-brand font-medium cursor-pointer"
                        >
                          Đóng
                        </button>
                      </div>
                      <div className="text-xs p-2.5 rounded-control bg-state-warning-bg/70 border border-state-warning-border text-ink space-y-0.5">
                        <p className="font-semibold text-state-warning">BK-2612-004 chưa thu 270.000 đ</p>
                        <p className="text-[11px] text-ink-secondary">Khách walk-in sân Q1-05 lúc 16:30 cần thu đủ trước check-in.</p>
                      </div>
                      <div className="text-xs p-2.5 rounded-control bg-state-info-bg/70 border border-state-info-border text-ink space-y-0.5">
                        <p className="font-semibold text-state-info">ORD-2612-103 còn 2 vợt chưa trả</p>
                        <p className="text-[11px] text-ink-secondary">Khách Đặng Thảo Vy đang chơi tại sân Q1-02.</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* User Pill */}
                <div className="flex items-center gap-2.5 pl-2 border-l border-line">
                  <div className="w-8 h-8 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center">
                    {role === 'Admin' ? 'HĐ' : 'TT'}
                  </div>
                  <div className="hidden sm:block leading-tight">
                    <p className="text-xs font-semibold text-ink">{livePage ? role : currentUser?.name}</p>
                    <p className="text-[11px] text-ink-secondary">
                      {role === 'Admin' ? 'Admin toàn chuỗi' : livePage ? 'Chi nhánh #' + account?.staffBranchId : 'Staff · Quận 1'}
                    </p>
                  </div>
                </div>
                {accountControls}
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
          <header className="sticky top-0 z-30 h-[68px] bg-surface/95 border-b border-line no-print">
            <div className="max-w-[1360px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-5 min-w-0">
                <BrandLogo />
                <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-0.5">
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
                  {role === 'Customer' && (
                    <>
                      <NavLink
                        to="/bookings"
                        className={({ isActive }) =>
                          `px-3 py-2 rounded-control text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
                            isActive
                              ? 'bg-brand-soft text-brand font-semibold'
                              : 'text-ink-secondary hover:text-ink hover:bg-surface-muted'
                          }`
                        }
                      >
                        Lịch đặt của tôi
                      </NavLink>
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
                        Order & Biên lai
                      </NavLink>
                    </>
                  )}
                </nav>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {role === 'Guest' ? (
                  <>
                    {(!livePage || import.meta.env.DEV) && <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<LogIn className="w-4 h-4" />}
                      onClick={() => navigate(livePage && import.meta.env.DEV ? tv2DemoLoginPath : '/login')}
                    >
                      {livePage && import.meta.env.DEV ? 'Đăng nhập demo TV2' : 'Đăng nhập'}
                    </Button>}
                    {!livePage && <Button variant="primary" size="sm" onClick={() => navigate('/register')}>
                      Đăng ký tài khoản
                    </Button>}
                  </>
                ) : (
                  <>
                    <Link
                      to="/loyalty"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#073B2A] text-white text-xs font-semibold whitespace-nowrap hover:bg-[#094d37] transition-colors duration-150 num-tabular"
                    >
                      <span className="w-2 h-2 rounded-full bg-lime-ball shrink-0" aria-hidden="true" />
                      <span>{formatNumber(currentUser?.loyaltyPoints || 0)} điểm</span>
                    </Link>
                    <Link
                      to="/bookings"
                      className="hidden sm:flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-line bg-surface hover:bg-surface-muted whitespace-nowrap transition-colors duration-150"
                    >
                      <span className="w-7 h-7 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0">
                        MQ
                      </span>
                      <span className="text-xs font-semibold text-ink">{livePage ? role : currentUser?.name}</span>
                    </Link>
                  </>
                )}

                {accountControls}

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
                {role === 'Customer' && (
                  <>
                    <NavLink
                      to="/bookings"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block px-3 py-2 rounded-control text-sm font-medium text-ink-secondary"
                    >
                      Lịch đặt của tôi
                    </NavLink>
                    <NavLink
                      to="/orders"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block px-3 py-2 rounded-control text-sm font-medium text-ink-secondary"
                    >
                      Order & Biên lai
                    </NavLink>
                    <NavLink
                      to="/loyalty"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block px-3 py-2 rounded-control text-sm font-medium text-brand"
                    >
                      Điểm thưởng & Voucher ({formatNumber(currentUser?.loyaltyPoints || 0)} điểm)
                    </NavLink>
                  </>
                )}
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
                <h3 className="text-xs font-bold text-ink">Hệ thống 3 chi nhánh</h3>
                <ul className="space-y-1.5 text-xs text-ink-secondary">
                  <li>Quận 1 — Đường Nguyễn Du, Quận 1 (5 sân)</li>
                  <li>Thủ Đức — Đường Võ Văn Ngân, TP. Thủ Đức (6 sân)</li>
                  <li>Bình Thạnh — Đường Điện Biên Phủ, Quận Bình Thạnh (4 sân)</li>
                </ul>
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
                <h3 className="text-xs font-bold text-ink">Giờ hoạt động & Liên hệ</h3>
                <p className="text-xs text-ink-secondary num-tabular">Mở cửa hàng ngày: 06:00 – 22:00</p>
                <p className="text-xs text-ink-secondary">Email hỗ trợ: support@courtline.example</p>
                <p className="text-xs text-ink-secondary">
                  <Link to="/style-guide" className="text-brand font-medium hover:underline">
                    Xem tài liệu Design System (Style Guide)
                  </Link>
                </p>
              </div>
            </div>
          </footer>
        </div>
      )}

      {/* ===================================================
          FLOATING DEMO MODE SWITCHER (Bottom-right, collapsible)
      =================================================== */}
      <aside
        aria-label="Thanh điều khiển chế độ Demo"
        className="fixed bottom-3 right-3 z-40 no-print"
        hidden={livePage}
      >
        {demoExpanded ? (
          <div className="bg-[#0F1F1A] text-white rounded-card border border-white/15 shadow-modal p-3 w-[320px] sm:w-[356px] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-lime-ball" aria-hidden="true" />
                <span className="text-xs font-bold tracking-tight">Chế độ Demo Vai trò & Trạng thái</span>
              </div>
              <button
                type="button"
                onClick={() => setDemoExpanded(false)}
                aria-label="Thu gọn thanh chế độ Demo"
                className="text-[11px] text-white/70 hover:text-white px-1.5 py-0.5 rounded cursor-pointer"
              >
                Thu gọn
              </button>
            </div>

            {/* Role Buttons */}
            <div className="grid grid-cols-4 gap-1 bg-white/10 p-1 rounded-control">
              {(['Guest', 'Customer', 'Staff', 'Admin'] as UserRole[]).map((r) => {
                const active = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setRole(r);
                      if ((r === 'Staff' || r === 'Admin') && location.pathname === '/') {
                        navigate('/ops/dashboard');
                      } else if ((r === 'Guest' || r === 'Customer') && (location.pathname.startsWith('/admin') || location.pathname.startsWith('/ops'))) {
                        navigate('/');
                      }
                    }}
                    className={`py-1.5 px-1 rounded-[7px] text-[11px] font-semibold transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'bg-lime-ball text-ink font-bold'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>

            {/* State Simulator */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <label htmlFor="demo-sim-state" className="text-[11px] text-white/75 shrink-0">
                Kiểm thử trạng thái:
              </label>
              <select
                id="demo-sim-state"
                value={simState}
                onChange={(e) => setSimState(e.target.value as SimPageState)}
                className="h-7 rounded-[7px] bg-white/10 text-white border border-white/20 px-2 text-[11px] font-medium flex-1 cursor-pointer"
              >
                <option value="normal" className="text-ink">Mặc định (Đủ dữ liệu)</option>
                <option value="loading" className="text-ink">Loading (Skeleton)</option>
                <option value="empty" className="text-ink">Empty (Trạng thái rỗng)</option>
                <option value="403" className="text-ink">403 (Sai quyền / Chi nhánh)</option>
                <option value="404" className="text-ink">404 (Không tìm thấy)</option>
                <option value="409" className="text-ink">409 (Xung đột lịch / Dữ liệu)</option>
              </select>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setDemoExpanded(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0F1F1A] text-white border border-white/15 shadow-elevated text-xs font-semibold hover:bg-[#1a332b] cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-lime-ball" aria-hidden="true" />
            <span>Demo: {role}</span>
            {simState !== 'normal' && (
              <span className="px-1.5 py-0.5 rounded bg-state-warning text-white text-[10px]">
                {simState}
              </span>
            )}
          </button>
        )}
      </aside>
    </div>
  );
};
