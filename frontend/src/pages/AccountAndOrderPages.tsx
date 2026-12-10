import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CreditCard,
  Eye,
  Lock,
  MoreHorizontal,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Ticket,
  Unlock,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Order,
  OrderLineItem,
  ServiceFulfillmentStatus,
  UserAccount,
} from '../types/domain';
import { formatNumber, formatVND } from '../utils/format';
import {
  Button,
  InlineBanner,
  RadioCardGroup,
  SelectInput,
  StatusBadge,
  Tabs,
  TextInput,
  Timeline,
} from '../components/ui/Primitives';
import {
  ConfirmModal,
  Drawer,
  EmptyStateBox,
  ErrorStateScreen,
  Modal,
  PageStateBoundary,
} from '../components/ui/Overlays';
import { VoucherPickerModal } from '../components/domain/VoucherPickerModal';

/* =========================================================
   1. QUẢN TRỊ TÀI KHOẢN (Admin — /admin/accounts)
========================================================= */
export const AdminAccountsPage: React.FC = () => {
  const {
    role,
    accounts,
    setAccounts,
    branches,
    bookings,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [roleTab, setRoleTab] = useState<'all' | 'Staff' | 'Customer'>('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const [createStaffOpen, setCreateStaffOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffTempPw, setStaffTempPw] = useState('CourtStaff@2026');
  const [staffBranch, setStaffBranch] = useState('b-q1');
  const [staffErr, setStaffErr] = useState<Record<string, string>>({});

  const [detailAccount, setDetailAccount] = useState<UserAccount | null>(null);
  const [editAccount, setEditAccount] = useState<UserAccount | null>(null);
  const [changeBranchAccount, setChangeBranchAccount] = useState<UserAccount | null>(null);
  const [nextBranchId, setNextBranchId] = useState('b-q1');
  const [lockTarget, setLockTarget] = useState<UserAccount | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  if (role !== 'Admin') {
    return (
      <ErrorStateScreen
        code="403"
        title="403 — Chỉ Quản trị viên (Admin) mới được quản lý tài khoản"
        description="Nhân viên vận hành hoặc Khách hàng không có quyền xem danh sách tài khoản hệ thống. Bạn có thể chuyển sang vai trò Admin ở thanh Demo góc dưới phải để kiểm thử."
      />
    );
  }

  const filtered = accounts.filter((acc) => {
    if (roleTab !== 'all' && acc.role !== roleTab) return false;
    if (branchFilter !== 'all' && acc.branchId !== branchFilter) return false;
    if (statusFilter !== 'all' && acc.status !== statusFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      if (!acc.name.toLowerCase().includes(q) && !acc.phone.includes(q) && !acc.email.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const handleCreateStaff = () => {
    const errs: Record<string, string> = {};
    if (staffName.trim().length < 3) errs.name = 'Nhập họ tên đầy đủ của nhân viên.';
    if (!/^0\d{9}$/.test(staffPhone.replace(/\s+/g, ''))) errs.phone = 'Số điện thoại phải gồm 10 chữ số.';
    if (!/^\S+@\S+\.\S+$/.test(staffEmail)) errs.email = 'Email công việc không hợp lệ.';
    if (staffTempPw.length < 6) errs.pw = 'Mật khẩu tạm tối thiểu 6 ký tự.';
    setStaffErr(errs);
    if (Object.keys(errs).length > 0) return;

    const created: UserAccount = {
      id: `u-staff-${Date.now()}`,
      name: staffName.trim(),
      phone: staffPhone.trim(),
      email: staffEmail.trim(),
      role: 'Staff',
      branchId: staffBranch,
      status: 'active',
      createdAt: '07/12/2026',
      loyaltyPoints: 0,
      totalBookings: 0,
      recentLogins: [],
    };
    setAccounts((prev) => [created, ...prev]);
    setCreateStaffOpen(false);
    setStaffName('');
    setStaffPhone('');
    setStaffEmail('');
    addToast(`Đã tạo tài khoản Staff cho ${created.name}`, 'success');
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Quản trị Tài khoản & Phân quyền</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Quản lý hồ sơ hội viên Customer, cấp tài khoản vận hành Staff theo đúng một chi nhánh được giao.
            </p>
          </div>
          <Button
            variant="primary"
            leftIcon={<UserPlus className="w-4 h-4" />}
            onClick={() => setCreateStaffOpen(true)}
          >
            Tạo tài khoản Staff
          </Button>
        </div>

        <Tabs
          tabs={[
            { id: 'all', label: 'Tất cả tài khoản', count: accounts.length },
            { id: 'Staff', label: 'Nhân viên (Staff)', count: accounts.filter((a) => a.role === 'Staff').length },
            { id: 'Customer', label: 'Khách hàng (Customer)', count: accounts.filter((a) => a.role === 'Customer').length },
          ]}
          activeId={roleTab}
          onChange={(id) => setRoleTab(id as 'all' | 'Staff' | 'Customer')}
        />

        {/* Filters */}
        <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <TextInput
            label="Tìm theo họ tên, SĐT hoặc email"
            placeholder="Nhập tên hoặc 09xx…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
          />
          <SelectInput
            label="Lọc theo chi nhánh (Staff)"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Mọi chi nhánh' },
              ...branches.map((b) => ({ value: b.id, label: b.name })),
            ]}
          />
          <SelectInput
            label="Trạng thái tài khoản"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'active', label: 'Hoạt động' },
              { value: 'pending_verify', label: 'Chờ xác minh OTP' },
              { value: 'locked', label: 'Bị khóa' },
            ]}
          />
        </div>

        {/* Accounts Table */}
        {filtered.length === 0 ? (
          <EmptyStateBox
            title="Không tìm thấy tài khoản phù hợp"
            description="Thử xóa từ khóa tìm kiếm hoặc đặt lại bộ lọc trạng thái."
            actionLabel="Đặt lại bộ lọc"
            onAction={() => {
              setQuery('');
              setBranchFilter('all');
              setStatusFilter('all');
              setRoleTab('all');
            }}
          />
        ) : (
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                  <th className="py-3.5 px-4">Tài khoản</th>
                  <th className="py-3.5 px-4">Liên hệ</th>
                  <th className="py-3.5 px-4">Vai trò & Chi nhánh</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4">Ngày tạo</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filtered.map((acc) => {
                  const br = branches.find((b) => b.id === acc.branchId);
                  const initials = acc.name
                    .split(' ')
                    .slice(-2)
                    .map((w) => w[0])
                    .join('');
                  return (
                    <tr key={acc.id} className="hover:bg-surface-muted/50 transition-colors duration-150">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-brand-soft text-brand font-bold text-xs flex items-center justify-center shrink-0">
                            {initials}
                          </span>
                          <div>
                            <button
                              type="button"
                              onClick={() => setDetailAccount(acc)}
                              className="font-semibold text-ink hover:text-brand text-left cursor-pointer"
                            >
                              {acc.name}
                            </button>
                            {acc.role === 'Customer' && (
                              <p className="text-xs text-ink-secondary num-tabular">
                                {formatNumber(acc.loyaltyPoints)} điểm · {acc.totalBookings} ca đặt
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-medium text-ink num-tabular">{acc.phone}</p>
                        <p className="text-xs text-ink-secondary">{acc.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-surface-muted border border-line text-ink">
                          {acc.role}
                        </span>
                        {acc.role === 'Staff' && (
                          <p className="text-xs text-brand font-medium mt-1">{br?.name || 'Chưa gán'}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={acc.status} />
                      </td>
                      <td className="py-3.5 px-4 text-xs text-ink-secondary num-tabular">{acc.createdAt}</td>
                      <td className="py-3.5 px-4 text-right relative">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDetailAccount(acc)}
                          >
                            Chi tiết
                          </Button>
                          <button
                            type="button"
                            aria-label={`Mở menu thao tác cho ${acc.name}`}
                            onClick={() => setOpenMenuId(openMenuId === acc.id ? null : acc.id)}
                            className="p-2 rounded-control hover:bg-surface-muted text-ink-secondary hover:text-ink cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>

                        {openMenuId === acc.id && (
                          <div className="absolute right-4 mt-1 w-48 bg-surface rounded-control border border-line shadow-elevated py-1.5 z-30 text-left text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setEditAccount(acc);
                                setOpenMenuId(null);
                              }}
                              className="w-full px-3.5 py-2 hover:bg-surface-muted text-ink font-medium cursor-pointer text-left"
                            >
                              Sửa hồ sơ cá nhân
                            </button>
                            {acc.role === 'Staff' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setChangeBranchAccount(acc);
                                  setNextBranchId(acc.branchId || 'b-q1');
                                  setOpenMenuId(null);
                                }}
                                className="w-full px-3.5 py-2 hover:bg-surface-muted text-brand font-medium cursor-pointer text-left"
                              >
                                Đổi chi nhánh phân công
                              </button>
                            )}
                            {acc.role !== 'Admin' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setLockTarget(acc);
                                  setOpenMenuId(null);
                                }}
                                className={`w-full px-3.5 py-2 hover:bg-surface-muted font-semibold cursor-pointer text-left ${
                                  acc.status === 'locked' ? 'text-state-success' : 'text-state-danger'
                                }`}
                              >
                                {acc.status === 'locked' ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Drawer: Tạo Staff (chọn ĐÚNG MỘT chi nhánh) */}
        <Drawer
          open={createStaffOpen}
          onClose={() => setCreateStaffOpen(false)}
          title="Tạo tài khoản Nhân viên (Staff)"
          subtitle="Cấp tài khoản vận hành quầy lễ tân tại một chi nhánh cụ thể."
          footer={
            <>
              <Button variant="secondary" onClick={() => setCreateStaffOpen(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={handleCreateStaff}>
                Tạo tài khoản Staff
              </Button>
            </>
          }
        >
          <TextInput
            label="Họ và tên nhân viên"
            required
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder="Nguyễn Văn Bình…"
            error={staffErr.name}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <TextInput
              label="Số điện thoại"
              type="tel"
              required
              value={staffPhone}
              onChange={(e) => setStaffPhone(e.target.value)}
              placeholder="0909 123 456…"
              error={staffErr.phone}
            />
            <TextInput
              label="Email công việc"
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="binh.nguyen@courtline.example…"
              error={staffErr.email}
            />
          </div>
          <TextInput
            label="Mật khẩu khởi tạo tạm thời"
            required
            value={staffTempPw}
            onChange={(e) => setStaffTempPw(e.target.value)}
            hint="Nhân viên sẽ đổi mật khẩu sau lần đăng nhập đầu tiên."
            error={staffErr.pw}
          />

          <div className="space-y-2">
            <p className="text-sm font-medium text-ink">
              Chọn chi nhánh phân công <span className="text-state-danger">*</span>
            </p>
            <RadioCardGroup
              name="staff_branch_assign"
              columns={1}
              value={staffBranch}
              onChange={setStaffBranch}
              options={branches.map((b) => ({
                value: b.id,
                title: b.name,
                badge: b.code,
                description: b.address,
              }))}
            />
            <InlineBanner
              tone="info"
              title="Giới hạn phạm vi quyền hạn"
              description="Staff chỉ thao tác lịch sân, check-in, thu tiền và giải đấu trong đúng một chi nhánh được phân công."
            />
          </div>
        </Drawer>

        {/* Drawer: Chi tiết tài khoản */}
        <Drawer
          open={Boolean(detailAccount)}
          onClose={() => setDetailAccount(null)}
          title={detailAccount ? `Hồ sơ: ${detailAccount.name}` : 'Chi tiết tài khoản'}
          subtitle={detailAccount ? `${detailAccount.role} · Tạo ngày ${detailAccount.createdAt}` : ''}
        >
          {detailAccount && (
            <div className="space-y-6">
              <div className="p-4 rounded-control bg-canvas border border-line space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Trạng thái</span>
                  <StatusBadge status={detailAccount.status} />
                </div>
                <div className="flex justify-between num-tabular">
                  <span className="text-ink-secondary">Số điện thoại</span>
                  <span className="font-semibold">{detailAccount.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Email</span>
                  <span className="font-medium">{detailAccount.email}</span>
                </div>
                {detailAccount.role === 'Staff' && (
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Chi nhánh trực thuộc</span>
                    <span className="font-semibold text-brand">
                      {branches.find((b) => b.id === detailAccount.branchId)?.name}
                    </span>
                  </div>
                )}
              </div>

              {detailAccount.role === 'Customer' && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-ink">Tóm tắt hoạt động Đặt sân & Điểm thưởng</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-control bg-brand-soft/60 border border-[#B8DFCE]">
                      <p className="text-xs text-ink-secondary">Số dư điểm tích lũy</p>
                      <p className="text-xl font-bold text-brand num-tabular mt-0.5">
                        {formatNumber(detailAccount.loyaltyPoints)} điểm
                      </p>
                    </div>
                    <div className="p-3.5 rounded-control bg-canvas border border-line">
                      <p className="text-xs text-ink-secondary">Tổng lượt đặt sân</p>
                      <p className="text-xl font-bold text-ink num-tabular mt-0.5">
                        {bookings.filter((b) => b.customerId === detailAccount.id).length || detailAccount.totalBookings} ca
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-ink">Lịch sử đăng nhập gần đây</h3>
                {detailAccount.recentLogins.length === 0 ? (
                  <p className="text-xs text-ink-secondary">Chưa ghi nhận phiên đăng nhập nào.</p>
                ) : (
                  <div className="rounded-control border border-line divide-y divide-line">
                    {detailAccount.recentLogins.map((lg, i) => (
                      <div key={i} className="p-3 text-xs flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-ink">{lg.device}</p>
                          <p className="text-ink-secondary num-tabular">IP: {lg.ip}</p>
                        </div>
                        <span className="text-ink-secondary num-tabular">{lg.time}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Drawer>

        {/* Modal: Sửa hồ sơ */}
        <Modal
          open={Boolean(editAccount)}
          onClose={() => setEditAccount(null)}
          title="Chỉnh sửa hồ sơ tài khoản"
          footer={
            <>
              <Button variant="secondary" onClick={() => setEditAccount(null)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!editAccount) return;
                  setAccounts((prev) => prev.map((a) => (a.id === editAccount.id ? editAccount : a)));
                  setEditAccount(null);
                  addToast('Đã cập nhật thông tin hồ sơ', 'success');
                }}
              >
                Lưu thay đổi
              </Button>
            </>
          }
        >
          {editAccount && (
            <div className="space-y-4">
              <TextInput
                label="Họ và tên"
                value={editAccount.name}
                onChange={(e) => setEditAccount({ ...editAccount, name: e.target.value })}
              />
              <TextInput
                label="Số điện thoại"
                value={editAccount.phone}
                onChange={(e) => setEditAccount({ ...editAccount, phone: e.target.value })}
              />
              <TextInput
                label="Email"
                value={editAccount.email}
                onChange={(e) => setEditAccount({ ...editAccount, email: e.target.value })}
              />
            </div>
          )}
        </Modal>

        {/* Modal: Đổi chi nhánh cho Staff */}
        <Modal
          open={Boolean(changeBranchAccount)}
          onClose={() => setChangeBranchAccount(null)}
          title="Điều chuyển chi nhánh Nhân viên"
          description={changeBranchAccount ? `Chọn chi nhánh mới cho ${changeBranchAccount.name}` : ''}
          footer={
            <>
              <Button variant="secondary" onClick={() => setChangeBranchAccount(null)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!changeBranchAccount) return;
                  setAccounts((prev) =>
                    prev.map((a) => (a.id === changeBranchAccount.id ? { ...a, branchId: nextBranchId } : a))
                  );
                  setChangeBranchAccount(null);
                  addToast('Đã điều chuyển chi nhánh thành công', 'success');
                }}
              >
                Xác nhận đổi chi nhánh
              </Button>
            </>
          }
        >
          <RadioCardGroup
            name="reassign_branch"
            columns={1}
            value={nextBranchId}
            onChange={setNextBranchId}
            options={branches.map((b) => ({
              value: b.id,
              title: b.name,
              badge: b.code,
              description: b.address,
            }))}
          />
        </Modal>

        {/* Confirm Modal: Khóa / Mở khóa tài khoản */}
        <ConfirmModal
          open={Boolean(lockTarget)}
          onClose={() => setLockTarget(null)}
          danger={lockTarget?.status !== 'locked'}
          title={
            lockTarget?.status === 'locked'
              ? `Mở khóa tài khoản ${lockTarget.name}?`
              : `Khóa tài khoản ${lockTarget?.name}?`
          }
          description={
            lockTarget?.status === 'locked'
              ? 'Khôi phục quyền đăng nhập và đặt sân trực tuyến cho tài khoản này.'
              : 'Bạn sắp khóa quyền truy cập của tài khoản này trên toàn hệ thống.'
          }
          consequenceNote={
            lockTarget?.status === 'locked'
              ? 'Người dùng có thể đăng nhập lại ngay lập tức bằng mật khẩu cũ.'
              : 'Hệ quả: Phiên đăng nhập hiện tại sẽ bị ngắt ngay lập tức; người dùng không thể đặt sân hoặc đổi điểm cho đến khi được Admin mở khóa.'
          }
          confirmLabel={lockTarget?.status === 'locked' ? 'Mở khóa ngay' : 'Xác nhận khóa'}
          onConfirm={() => {
            if (!lockTarget) return;
            const nextStatus = lockTarget.status === 'locked' ? 'active' : 'locked';
            setAccounts((prev) =>
              prev.map((a) => (a.id === lockTarget.id ? { ...a, status: nextStatus } : a))
            );
            addToast(
              nextStatus === 'locked' ? `Đã khóa tài khoản ${lockTarget.name}` : `Đã mở khóa ${lockTarget.name}`,
              nextStatus === 'locked' ? 'warning' : 'success'
            );
          }}
        />
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   2. DANH SÁCH ORDER (/orders cho Customer & /ops/orders cho Staff/Admin)
========================================================= */
export const OrderListPage: React.FC<{ opsMode?: boolean }> = ({ opsMode = false }) => {
  const {
    role,
    currentUser,
    effectiveBranchId,
    adminBranchFilter,
    branches,
    orders,
    setOrders,
    bookings,
    services,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const navigate = useNavigate();

  const [payFilter, setPayFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [query, setQuery] = useState('');

  // Staff Service / Standalone Order Drawer
  const [standaloneOpen, setStandaloneOpen] = useState(false);
  const [orderMode, setOrderMode] = useState<'attach' | 'standalone'>('standalone');
  const [linkedBookingId, setLinkedBookingId] = useState(bookings[0]?.id || '');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({ 'sv-water': 2, 'sv-racket-pro': 1 });

  if (opsMode && (role === 'Guest' || role === 'Customer')) {
    return <ErrorStateScreen code="403" onRetryOrBack={() => navigate('/orders')} />;
  }

  const branchForService = effectiveBranchId;

  const filteredOrders = orders.filter((ord) => {
    if (!opsMode) {
      // Customer only sees their own orders
      if (role === 'Guest') return false;
      if (ord.customerId !== currentUser?.id) return false;
    } else {
      if (role === 'Staff' && ord.branchId !== effectiveBranchId) return false;
      if (role === 'Admin' && adminBranchFilter !== 'all' && ord.branchId !== adminBranchFilter) return false;
    }

    if (payFilter !== 'all' && ord.paymentStatus !== payFilter) return false;
    if (typeFilter !== 'all' && ord.type !== typeFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      if (
        !ord.code.toLowerCase().includes(q) &&
        !ord.customerName.toLowerCase().includes(q) &&
        !ord.customerPhone.includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const availableServices = services.filter((s) => s.branchConfigs[branchForService]?.enabled);
  const cartTotal = availableServices.reduce((sum, sv) => {
    const qty = cart[sv.id] || 0;
    const price = sv.branchConfigs[branchForService]?.price || sv.defaultPrice;
    return sum + qty * price;
  }, 0);

  const handleCreateOpsServiceOrder = () => {
    if (cartTotal <= 0) {
      addToast('Vui lòng chọn ít nhất 1 dịch vụ', 'warning');
      return;
    }
    if (orderMode === 'standalone' && guestName.trim().length < 2) {
      addToast('Vui lòng nhập tên khách vãng lai mua lẻ', 'warning');
      return;
    }

    const items: OrderLineItem[] = availableServices
      .filter((s) => (cart[s.id] || 0) > 0)
      .map((s, idx) => {
        const qty = cart[s.id];
        const unitPrice = s.branchConfigs[branchForService]?.price || s.defaultPrice;
        return {
          id: `oi-new-${Date.now()}-${idx}`,
          name: s.name,
          type: s.category,
          serviceId: s.id,
          quantity: qty,
          returnedQuantity: 0,
          unit: s.unit,
          unitPrice,
          subtotal: qty * unitPrice,
          fulfillmentStatus: 'confirmed_available',
        };
      });

    const targetBk = bookings.find((b) => b.id === linkedBookingId);
    const newOrd: Order = {
      id: `ord-${Date.now()}`,
      code: `ORD-2612-${Math.floor(200 + Math.random() * 799)}`,
      branchId: branchForService,
      type: orderMode === 'standalone' ? 'standalone' : 'supplementary',
      bookingId: orderMode === 'attach' ? targetBk?.id : undefined,
      bookingCode: orderMode === 'attach' ? targetBk?.code : undefined,
      customerName: orderMode === 'standalone' ? `${guestName.trim()} (Khách lẻ)` : targetBk?.customerName || 'Khách tại sân',
      customerPhone: orderMode === 'standalone' ? guestPhone.trim() || '0900 000 000' : targetBk?.customerPhone || '',
      createdAt: '07/12/2026 15:40',
      items,
      subtotal: cartTotal,
      voucherDiscount: 0,
      totalDue: cartTotal,
      paidAmount: 0,
      refundedAmount: 0,
      paymentStatus: 'unpaid',
      events: [],
    };

    setOrders((prev) => [newOrd, ...prev]);
    setStandaloneOpen(false);
    addToast(`Đã tạo ${newOrd.code}`, 'success', 'Chuyển sang chi tiết Order để giao dịch vụ & ghi thu.');
    navigate(`/orders/${newOrd.id}`);
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className={opsMode ? 'space-y-6' : 'max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-6'}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">
              {opsMode ? 'Quản lý Order & Dịch vụ tại sân' : 'Order & Biên lai của tôi'}
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              {opsMode
                ? 'Theo dõi trạng thái thu tiền, xử lý giao/trả vợt và tạo Order bán độc lập cho khách vãng lai.'
                : 'Tra cứu chi tiết các khoản phí sân, dịch vụ thuê thêm và chứng từ thanh toán.'}
            </p>
          </div>
          {opsMode && (
            <Button
              variant="primary"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setStandaloneOpen(true)}
            >
              Ghi dịch vụ / Tạo Order lẻ
            </Button>
          )}
        </div>

        {/* Filters */}
        <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <TextInput
            label="Tìm mã Order, tên khách, SĐT"
            placeholder="ORD-2612-101…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
          />
          <SelectInput
            label="Trạng thái thanh toán"
            value={payFilter}
            onChange={(e) => setPayFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Tất cả trạng thái thu' },
              { value: 'unpaid', label: 'Chưa thu' },
              { value: 'paid', label: 'Đã thu đủ' },
              { value: 'refunded', label: 'Đã hoàn tiền' },
            ]}
          />
          <SelectInput
            label="Phân loại Order"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Tất cả loại Order' },
              { value: 'main', label: 'Order chính (Đặt sân)' },
              { value: 'supplementary', label: 'Order dịch vụ bổ sung' },
              { value: 'standalone', label: 'Order bán lẻ độc lập' },
            ]}
          />
        </div>

        {filteredOrders.length === 0 ? (
          <EmptyStateBox
            title="Chưa có Order nào khớp bộ lọc"
            description={
              role === 'Guest'
                ? 'Vui lòng đăng nhập tài khoản Customer để xem danh sách Order cá nhân.'
                : 'Thử thay đổi bộ lọc trạng thái thu hoặc tạo Order dịch vụ mới.'
            }
            actionLabel={role === 'Guest' ? 'Đăng nhập ngay' : 'Đặt lại bộ lọc'}
            onAction={() => {
              if (role === 'Guest') navigate('/login');
              else {
                setPayFilter('all');
                setTypeFilter('all');
                setQuery('');
              }
            }}
          />
        ) : (
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                  <th className="py-3.5 px-4">Mã Order</th>
                  <th className="py-3.5 px-4">Loại & Booking</th>
                  <th className="py-3.5 px-4">Khách hàng</th>
                  <th className="py-3.5 px-4 text-right">Phải thu</th>
                  <th className="py-3.5 px-4 text-right">Đã thu / Đã hoàn</th>
                  <th className="py-3.5 px-4">Trạng thái thu</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filteredOrders.map((ord) => {
                  const br = branches.find((b) => b.id === ord.branchId);
                  const remaining = Math.max(0, ord.totalDue - ord.paidAmount);
                  return (
                    <tr key={ord.id} className="hover:bg-surface-muted/50">
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/orders/${ord.id}`}
                          className="font-bold text-brand hover:underline num-tabular"
                        >
                          {ord.code}
                        </Link>
                        <p className="text-xs text-ink-secondary num-tabular">
                          {br?.code} · {ord.createdAt}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 space-y-1">
                        <StatusBadge status={ord.type} size="sm" />
                        {ord.bookingCode && (
                          <p className="text-xs text-ink-secondary num-tabular">Booking: {ord.bookingCode}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-ink">{ord.customerName}</p>
                        <p className="text-xs text-ink-secondary num-tabular">{ord.customerPhone}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-ink num-tabular">
                        {formatVND(ord.totalDue)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs num-tabular">
                        <span className="block text-state-success font-semibold">
                          Thu: {formatVND(ord.paidAmount)}
                        </span>
                        {ord.refundedAmount > 0 ? (
                          <span className="block text-state-orange font-medium">
                            Hoàn: {formatVND(ord.refundedAmount)}
                          </span>
                        ) : remaining > 0 ? (
                          <span className="block text-state-warning font-semibold">
                            Còn thiếu: {formatVND(remaining)}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={ord.paymentStatus} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => navigate(`/orders/${ord.id}`)}
                          >
                            Chi tiết
                          </Button>
                          {remaining > 0 && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() =>
                                navigate(
                                  opsMode
                                    ? `/ops/orders/${ord.id}/collections`
                                    : `/orders/${ord.id}/payment`
                                )
                              }
                            >
                              {opsMode ? 'Ghi thu' : 'Thanh toán'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Drawer: Staff Ghi dịch vụ tại sân & Tạo Order bán độc lập */}
        <Drawer
          open={standaloneOpen}
          onClose={() => setStandaloneOpen(false)}
          title="Ghi dịch vụ tại sân / Bán lẻ độc lập"
          subtitle={`Chi nhánh áp dụng: ${branches.find((b) => b.id === branchForService)?.name}`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setStandaloneOpen(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={handleCreateOpsServiceOrder}>
                Tạo Order ({formatVND(cartTotal)})
              </Button>
            </>
          }
        >
          <RadioCardGroup
            name="ops_order_mode"
            value={orderMode}
            onChange={(v) => setOrderMode(v as 'attach' | 'standalone')}
            options={[
              {
                value: 'standalone',
                title: 'Order bán độc lập',
                description: 'Khách vãng lai thuê vợt / mua nước tại quầy, không cần tài khoản.',
              },
              {
                value: 'attach',
                title: 'Gắn vào Booking đang chơi',
                description: 'Tạo Order bổ sung liên kết trực tiếp với mã Booking trên sân.',
              },
            ]}
          />

          {orderMode === 'standalone' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <TextInput
                label="Tên khách vãng lai"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Trần Văn Nam…"
              />
              <TextInput
                label="Số điện thoại liên hệ"
                type="tel"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder="0912 345 678…"
              />
            </div>
          ) : (
            <SelectInput
              label="Chọn Booking tại chi nhánh"
              value={linkedBookingId}
              onChange={(e) => setLinkedBookingId(e.target.value)}
              options={bookings
                .filter((b) => b.branchId === branchForService)
                .map((b) => ({
                  value: b.id,
                  label: `${b.code} — ${b.customerName} (${b.startTime}–${b.endTime})`,
                }))}
            />
          )}

          <div className="space-y-2.5">
            <p className="text-sm font-semibold text-ink">Chọn dịch vụ phục vụ tại chi nhánh</p>
            {availableServices.map((sv) => {
              const price = sv.branchConfigs[branchForService]?.price || sv.defaultPrice;
              const qty = cart[sv.id] || 0;
              return (
                <div
                  key={sv.id}
                  className="p-3.5 rounded-control border border-line bg-canvas flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">{sv.name}</p>
                    <p className="text-xs text-ink-secondary num-tabular">
                      {formatVND(price)} / {sv.unit}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Giảm số lượng ${sv.name}`}
                      onClick={() => setCart((c) => ({ ...c, [sv.id]: Math.max(0, (c[sv.id] || 0) - 1) }))}
                      className="w-8 h-8 rounded-control border border-line bg-surface font-bold text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-7 text-center text-sm font-semibold num-tabular">{qty}</span>
                    <button
                      type="button"
                      aria-label={`Tăng số lượng ${sv.name}`}
                      onClick={() => setCart((c) => ({ ...c, [sv.id]: (c[sv.id] || 0) + 1 }))}
                      className="w-8 h-8 rounded-control border border-line bg-surface font-bold text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Drawer>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   3. CHI TIẾT ORDER & XỬ LÝ DỊCH VỤ (/orders/:id)
      (Bao gồm: Yêu cầu dịch vụ, Xác nhận → Giao → Trả vợt từng phần, In chứng từ)
========================================================= */
export const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    role,
    currentUser,
    staffAssignedBranchId,
    orders,
    setOrders,
    branches,
    services,
    customerVouchers,
    applyVoucherToOrder,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [addServiceOpen, setAddServiceOpen] = useState(false);
  const [serviceCart, setServiceCart] = useState<Record<string, number>>({});
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);

  // Partial Racket Return Modal state
  const [returnModalItem, setReturnModalItem] = useState<OrderLineItem | null>(null);
  const [returnInputQty, setReturnInputQty] = useState(1);

  const order = orders.find((o) => o.id === id) || orders[0];
  if (!order) {
    return <ErrorStateScreen code="404" onRetryOrBack={() => navigate('/orders')} />;
  }

  // Permission check: Customer can only view their own orders; Staff only their assigned branch
  if (role === 'Customer' && order.customerId && order.customerId !== currentUser?.id) {
    return (
      <ErrorStateScreen
        code="403"
        title="403 — Bạn chỉ được phép xem Order của chính mình"
        description="Order này thuộc về tài khoản khách hàng khác. Hệ thống bảo mật thông tin thanh toán cá nhân."
        onRetryOrBack={() => navigate('/orders')}
      />
    );
  }
  if (role === 'Staff' && order.branchId !== staffAssignedBranchId) {
    return (
      <ErrorStateScreen
        code="403"
        title="403 — Order ngoài phạm vi chi nhánh được phân công"
        description="Tài khoản Staff Quận 1 không được thao tác trên Order của chi nhánh khác."
        onRetryOrBack={() => navigate('/ops/orders')}
      />
    );
  }

  const branch = branches.find((b) => b.id === order.branchId);
  const remainingDue = Math.max(0, order.totalDue - order.paidAmount);
  const isStaffOrAdmin = role === 'Staff' || role === 'Admin';

  const branchServices = services.filter((s) => s.branchConfigs[order.branchId]?.enabled);
  const addCartSubtotal = branchServices.reduce((acc, s) => {
    const q = serviceCart[s.id] || 0;
    const p = s.branchConfigs[order.branchId]?.price || s.defaultPrice;
    return acc + q * p;
  }, 0);

  const updateItemStatus = (itemId: string, nextStatus: ServiceFulfillmentStatus, returnedQty?: number) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== order.id) return o;
        return {
          ...o,
          items: o.items.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  fulfillmentStatus: nextStatus,
                  returnedQuantity: typeof returnedQty === 'number' ? returnedQty : it.returnedQuantity,
                }
              : it
          ),
        };
      })
    );
    addToast('Đã cập nhật trạng thái phục vụ dịch vụ', 'success');
  };

  const handleRequestMoreServices = () => {
    if (addCartSubtotal <= 0) {
      addToast('Vui lòng chọn số lượng dịch vụ cần thêm', 'warning');
      return;
    }

    const newItems: OrderLineItem[] = branchServices
      .filter((s) => (serviceCart[s.id] || 0) > 0)
      .map((s, idx) => {
        const qty = serviceCart[s.id];
        const unitPrice = s.branchConfigs[order.branchId]?.price || s.defaultPrice;
        return {
          id: `oi-add-${Date.now()}-${idx}`,
          name: s.name,
          type: s.category,
          serviceId: s.id,
          quantity: qty,
          returnedQuantity: 0,
          unit: s.unit,
          unitPrice,
          subtotal: qty * unitPrice,
          fulfillmentStatus: isStaffOrAdmin ? 'confirmed_available' : 'pending_confirm',
        };
      });

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== order.id) return o;
        const nextSub = o.subtotal + addCartSubtotal;
        const nextDue = Math.max(0, nextSub - o.voucherDiscount);
        return {
          ...o,
          items: [...o.items, ...newItems],
          subtotal: nextSub,
          totalDue: nextDue,
          paymentStatus: o.paidAmount >= nextDue ? 'paid' : 'unpaid',
        };
      })
    );

    setServiceCart({});
    setAddServiceOpen(false);
    addToast(
      isStaffOrAdmin ? 'Đã ghi thêm dịch vụ vào Order' : 'Đã gửi yêu cầu dịch vụ tới quầy lễ tân',
      'success',
      isStaffOrAdmin ? undefined : 'Nhân viên sẽ xác nhận khả dụng trước khi thu thêm.'
    );
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className={isStaffOrAdmin ? 'space-y-6' : 'max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6'}>
        {/* Top Breadcrumb & Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => navigate(isStaffOrAdmin ? '/ops/orders' : '/orders')}
              className="text-xs font-semibold text-brand inline-flex items-center gap-1 hover:underline cursor-pointer no-print"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Quay lại danh sách Order
            </button>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-[28px] font-bold text-ink num-tabular">{order.code}</h1>
              <StatusBadge status={order.type} />
              <StatusBadge status={order.paymentStatus} />
            </div>
            <p className="text-xs text-ink-secondary num-tabular">
              {branch?.name} · Khách hàng: <strong className="text-ink">{order.customerName}</strong> ({order.customerPhone})
              {order.bookingId && (
                <>
                  {' '}
                  · Liên kết Booking:{' '}
                  <Link to={`/bookings/${order.bookingId}`} className="text-brand font-semibold hover:underline">
                    {order.bookingCode}
                  </Link>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ShoppingBag className="w-4 h-4" />}
              onClick={() => setAddServiceOpen(true)}
            >
              {isStaffOrAdmin ? 'Ghi thêm dịch vụ' : 'Yêu cầu thêm dịch vụ'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Printer className="w-4 h-4" />}
              onClick={() => window.print()}
            >
              In chứng từ
            </Button>
            {remainingDue > 0 && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<CreditCard className="w-4 h-4" />}
                onClick={() =>
                  navigate(
                    isStaffOrAdmin
                      ? `/ops/orders/${order.id}/collections`
                      : `/orders/${order.id}/payment`
                  )
                }
              >
                {isStaffOrAdmin
                  ? `Ghi thu tại sân (${formatVND(remainingDue)})`
                  : `Thanh toán online (${formatVND(remainingDue)})`}
              </Button>
            )}
          </div>
        </div>

        {/* FINANCIAL LEDGER STRIP: Crystal clear separation of Total / Paid / Remaining / Refunded */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-surface p-4">
            <p className="text-xs text-ink-secondary">Tổng phải thu (Sau giảm)</p>
            <p className="text-xl font-bold text-ink num-tabular mt-1">{formatVND(order.totalDue)}</p>
            {order.voucherDiscount > 0 && (
              <p className="text-[11px] text-brand font-medium num-tabular mt-0.5">
                Đã giảm voucher −{formatVND(order.voucherDiscount)}
              </p>
            )}
          </div>
          <div className="card-surface p-4 bg-state-success-bg/40 border-state-success-border">
            <p className="text-xs font-medium text-state-success">Đã thu thực tế</p>
            <p className="text-xl font-bold text-state-success num-tabular mt-1">{formatVND(order.paidAmount)}</p>
          </div>
          <div
            className={`card-surface p-4 ${
              remainingDue > 0 ? 'bg-state-warning-bg/50 border-state-warning-border' : ''
            }`}
          >
            <p className="text-xs font-medium text-ink-secondary">Còn phải thu</p>
            <p
              className={`text-xl font-bold num-tabular mt-1 ${
                remainingDue > 0 ? 'text-state-warning' : 'text-ink'
              }`}
            >
              {formatVND(remainingDue)}
            </p>
          </div>
          <div className="card-surface p-4">
            <p className="text-xs text-ink-secondary">Đã hoàn trả khách</p>
            <p className="text-xl font-bold text-state-orange num-tabular mt-1">
              {formatVND(order.refundedAmount)}
            </p>
          </div>
        </div>

        {/* Main 2-Col Body: Line Items + Totals/Timeline/Receipt */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Cols: Line Items & Fulfillment Actions */}
          <div className="lg:col-span-8 space-y-6">
            <section className="card-surface overflow-hidden">
              <div className="px-5 py-4 border-b border-line flex items-center justify-between">
                <h2 className="text-base font-semibold text-ink">Chi tiết các khoản mục & Trạng thái phục vụ</h2>
                <span className="text-xs text-ink-secondary num-tabular">{order.items.length} khoản mục</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                      <th className="py-3 px-4">Khoản mục</th>
                      <th className="py-3 px-4 text-center">SL</th>
                      <th className="py-3 px-4 text-right">Đơn giá</th>
                      <th className="py-3 px-4 text-right">Thành tiền</th>
                      <th className="py-3 px-4">Trạng thái phục vụ</th>
                      {isStaffOrAdmin && <th className="py-3 px-4 text-right no-print">Xử lý tại sân</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-sm">
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-ink">{item.name}</p>
                          {item.type === 'rent' && typeof item.returnedQuantity === 'number' && (
                            <p className="text-xs text-ink-secondary num-tabular mt-0.5">
                              Đã trả: <strong>{item.returnedQuantity}/{item.quantity}</strong> ({item.unit})
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center num-tabular">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-3.5 px-4 text-right num-tabular text-ink-secondary">
                          {formatVND(item.unitPrice)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold num-tabular text-ink">
                          {formatVND(item.subtotal)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={item.fulfillmentStatus} size="sm" />
                        </td>
                        {isStaffOrAdmin && (
                          <td className="py-3.5 px-4 text-right no-print">
                            {item.fulfillmentStatus === 'pending_confirm' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => updateItemStatus(item.id, 'confirmed_available')}
                              >
                                Xác nhận khả dụng
                              </Button>
                            )}
                            {item.fulfillmentStatus === 'confirmed_available' &&
                              (item.type === 'rent' || item.type === 'sale') && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() => updateItemStatus(item.id, 'delivered')}
                                >
                                  Giao khách
                                </Button>
                              )}
                            {(item.fulfillmentStatus === 'delivered' ||
                              item.fulfillmentStatus === 'partially_returned') &&
                              item.type === 'rent' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setReturnModalItem(item);
                                    setReturnInputQty(item.quantity - (item.returnedQuantity || 0));
                                  }}
                                >
                                  Ghi trả đồ thuê
                                </Button>
                              )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Printable Receipt Card */}
            <section className="card-surface p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-dashed border-line-strong pb-3">
                <div>
                  <p className="text-sm font-bold text-ink">PHIẾU CHỨNG TỪ / BIÊN LAI COURTLINE</p>
                  <p className="text-xs text-ink-secondary num-tabular">
                    Mã chứng từ: {order.code} · {branch?.name} ({branch?.address})
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Printer className="w-4 h-4" />}
                  onClick={() => window.print()}
                  className="no-print"
                >
                  In phiếu
                </Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs num-tabular">
                <div>
                  <span className="text-ink-secondary block">Khách hàng</span>
                  <strong className="text-ink">{order.customerName}</strong>
                </div>
                <div>
                  <span className="text-ink-secondary block">Thời điểm lập</span>
                  <strong className="text-ink">{order.createdAt}</strong>
                </div>
                <div>
                  <span className="text-ink-secondary block">Thực thu ròng</span>
                  <strong className="text-brand">{formatVND(order.paidAmount - order.refundedAmount)}</strong>
                </div>
              </div>
            </section>
          </div>

          {/* Right 4 Cols: Totals Summary + Apply Voucher + Financial Timeline */}
          <div className="lg:col-span-4 space-y-6">
            <section className="card-surface p-5 space-y-4">
              <h2 className="text-base font-semibold text-ink">Tổng kết thanh toán</h2>
              <div className="space-y-2.5 text-sm num-tabular">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Tạm tính các khoản</span>
                  <span className="font-medium text-ink">{formatVND(order.subtotal)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ink-secondary">Voucher giảm giá</span>
                  {order.voucherCode ? (
                    <span className="text-state-success font-semibold">
                      −{formatVND(order.voucherDiscount)} ({order.voucherCode})
                    </span>
                  ) : (
                    <span className="text-ink-secondary">0 đ</span>
                  )}
                </div>
                {order.paymentStatus === 'unpaid' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    fullWidth
                    leftIcon={<Ticket className="w-4 h-4" />}
                    onClick={() => setVoucherModalOpen(true)}
                    className="no-print"
                  >
                    {order.voucherCode ? 'Đổi / Gỡ mã Voucher' : 'Áp dụng Voucher ưu đãi'}
                  </Button>
                )}
                <div className="pt-3 border-t border-line flex justify-between items-baseline">
                  <span className="font-semibold text-ink">Tổng phải thu</span>
                  <span className="text-xl font-bold text-brand">{formatVND(order.totalDue)}</span>
                </div>
              </div>
            </section>

            <section className="card-surface p-5 space-y-4">
              <h2 className="text-base font-semibold text-ink">Lịch sử Thu & Hoàn tiền</h2>
              {order.events.length === 0 ? (
                <p className="text-xs text-ink-secondary">Chưa phát sinh giao dịch thu hoặc hoàn trên Order này.</p>
              ) : (
                <Timeline
                  items={order.events.map((ev) => ({
                    time: ev.time,
                    title: `${ev.kind === 'refund' ? 'Hoàn tiền' : 'Thu tiền'}: ${formatVND(ev.amount)} (${ev.method})`,
                    subtitle: `Mã tham chiếu: ${ev.referenceCode} · ${ev.actor}`,
                    tone: ev.kind === 'refund' ? 'warning' : 'brand',
                  }))}
                />
              )}
            </section>
          </div>
        </div>

        {/* Drawer: Customer/Staff Yêu cầu thêm dịch vụ */}
        <Drawer
          open={addServiceOpen}
          onClose={() => setAddServiceOpen(false)}
          title={isStaffOrAdmin ? 'Ghi thêm dịch vụ vào Order' : 'Yêu cầu dịch vụ tại sân'}
          subtitle={`${order.code} · ${branch?.name}`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setAddServiceOpen(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={handleRequestMoreServices}>
                Xác nhận thêm ({formatVND(addCartSubtotal)})
              </Button>
            </>
          }
        >
          <InlineBanner
            tone="info"
            title="Quy trình phục vụ tại sân"
            description="Nhân viên sẽ xác nhận khả dụng trước khi thu tiền và giao vợt/nước trực tiếp tại sân của bạn."
          />

          <div className="space-y-3">
            {branchServices.map((sv) => {
              const price = sv.branchConfigs[order.branchId]?.price || sv.defaultPrice;
              const qty = serviceCart[sv.id] || 0;
              return (
                <div key={sv.id} className="p-4 rounded-control border border-line bg-surface space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-surface-muted text-ink-secondary">
                        {sv.category === 'rent' ? 'Dịch vụ cho thuê (Có kiểm trả)' : 'Bán đứt tại sân'}
                      </span>
                      <h3 className="text-sm font-semibold text-ink mt-1">{sv.name}</h3>
                      <p className="text-xs text-ink-secondary mt-0.5">{sv.description}</p>
                    </div>
                    <span className="text-sm font-bold text-brand num-tabular shrink-0">
                      {formatVND(price)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-line">
                    <span className="text-xs text-ink-secondary">Đơn vị: {sv.unit}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setServiceCart((c) => ({ ...c, [sv.id]: Math.max(0, (c[sv.id] || 0) - 1) }))
                        }
                        className="w-8 h-8 rounded-control border border-line bg-canvas font-bold cursor-pointer"
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-sm font-semibold num-tabular">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setServiceCart((c) => ({ ...c, [sv.id]: (c[sv.id] || 0) + 1 }))}
                        className="w-8 h-8 rounded-control border border-line bg-canvas font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Drawer>

        {/* Modal: Trả vợt / đồ thuê từng phần (Partial Return Modal with Progress Bar & Warning) */}
        <Modal
          open={Boolean(returnModalItem)}
          onClose={() => setReturnModalItem(null)}
          title="Ghi nhận hoàn trả dụng cụ thuê"
          description={returnModalItem ? returnModalItem.name : ''}
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setReturnModalItem(null)}>
                Đóng
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!returnModalItem) return;
                  const already = returnModalItem.returnedQuantity || 0;
                  const nextTotalReturned = Math.min(
                    returnModalItem.quantity,
                    already + Math.max(0, returnInputQty)
                  );
                  const nextStatus: ServiceFulfillmentStatus =
                    nextTotalReturned >= returnModalItem.quantity ? 'returned' : 'partially_returned';
                  updateItemStatus(returnModalItem.id, nextStatus, nextTotalReturned);
                  setReturnModalItem(null);
                }}
              >
                Lưu số lượng đã trả
              </Button>
            </>
          }
        >
          {returnModalItem && (() => {
            const already = returnModalItem.returnedQuantity || 0;
            const remainingToReturn = returnModalItem.quantity - already;
            const projectedTotal = Math.min(returnModalItem.quantity, already + returnInputQty);
            const stillMissing = returnModalItem.quantity - projectedTotal;
            const pct = Math.round((projectedTotal / returnModalItem.quantity) * 100);

            return (
              <div className="space-y-4">
                <div className="p-3.5 rounded-control bg-canvas border border-line space-y-2 text-xs num-tabular">
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Tổng số lượng khách đã nhận</span>
                    <strong className="text-ink">{returnModalItem.quantity} {returnModalItem.unit}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Đã trả trước đó</span>
                    <strong className="text-state-success">{already}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Còn đang giữ trên sân</span>
                    <strong className="text-state-warning">{remainingToReturn}</strong>
                  </div>
                </div>

                <TextInput
                  label="Số lượng bàn giao trả đợt này"
                  type="number"
                  min={1}
                  max={remainingToReturn}
                  value={String(returnInputQty)}
                  onChange={(e) =>
                    setReturnInputQty(Math.max(0, Math.min(remainingToReturn, Number(e.target.value) || 0)))
                  }
                />

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs num-tabular">
                    <span className="text-ink-secondary">Tiến độ thu hồi dụng cụ</span>
                    <span className="font-semibold text-ink">
                      {projectedTotal}/{returnModalItem.quantity} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-150 ${
                        stillMissing === 0 ? 'bg-state-success' : 'bg-state-warning'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {stillMissing > 0 && (
                  <div className="p-3 rounded-control bg-state-warning-bg border border-state-warning-border text-xs text-state-warning flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Cảnh báo thiếu dụng cụ: Sau lần ghi này khách vẫn còn giữ{' '}
                      <strong>{stillMissing}</strong> đơn vị chưa hoàn trả. Chưa nên hoàn tất check-out sân.
                    </span>
                  </div>
                )}
              </div>
            );
          })()}
        </Modal>

        {/* Apply Voucher Modal */}
        <VoucherPickerModal
          open={voucherModalOpen}
          onClose={() => setVoucherModalOpen(false)}
          vouchers={customerVouchers}
          orderSubtotal={order.subtotal}
          currentOrderCode={order.code}
          selectedCode={order.voucherCode}
          onApply={(code) => applyVoucherToOrder(order.id, code)}
        />
      </div>
    </PageStateBoundary>
  );
};
