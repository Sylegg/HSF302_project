import { phoneHint, validPhone } from '../utils/inputValidation';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Eye,
  Lock,
  MoreHorizontal,
  Plus,
  Printer,
  Search,
  Unlock,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAccountSession } from '../context/foundationSessionContext';
import { api, ApiError, apiFieldErrors, apiMessage, list, localDate, opsBranch } from '../api/tv2';
import {
  branchOfferingsPath,
  branchOrdersPath,
  customerAdditionalOrderPath,
  customerOrderOfferingsPath,
  orderWork,
  toBranch,
  toManagedAccount,
  toOrder,
  toService,
} from '../api/tv1';
import { page as bookingPage } from '../api/tv3';
import type { Booking } from '../api/tv3';
import { Notice, useList, useJson, useWrite } from './tv2/Shared';
import { PayoutFields, validPayout, payoutLabel } from './RefundPayout';
import type { Payout } from '../api/finance';
import { paymentChannelLabel, readOnlinePayment, syncBranchPayment, syncMyPayment, refundOutcomes, type RefundView } from '../api/finance';
import { useCoachSync } from './useCoachSync';
import { bookingCharges } from './bookingCharges';
import type { AccountRecord, LiveOrder, OfferingRecord, OrderRecord } from '../api/tv1';
import { useBranchScope } from '../context/BranchScope';
import {
  OrderLineItem,
  UserAccount,
} from '../types/domain';
import { CoachItinerary, EVENT_LABEL } from './tv3/Bookings';
import { fmtDate } from '../api/tv3';
import { formatNumber, formatVND, orderCode, transactionCode, bookingCode } from '../utils/format';
import { getServiceCategory, getServiceImage, type ServiceCategory } from '../utils/serviceMedia';

const MAX_ORDER_QUANTITY = 999;
type ServiceFilter = 'all' | ServiceCategory;
const SERVICE_FILTER_TABS = [
  {id: 'all', label: 'Tất cả'},
  {id: 'racket', label: 'Thuê vợt'},
  {id: 'drink_ball', label: 'Nước uống & Bóng'},
];
function ServiceCategoryTabs({value, onChange}: {value: ServiceFilter; onChange: (value: ServiceFilter) => void}) {
  return <Tabs tabs={SERVICE_FILTER_TABS} activeId={value} onChange={id => onChange(id as ServiceFilter)}/>;
}
const CUSTOMER_SERVICEABLE_ORDER_STATUSES = new Set(['draft', 'awaiting_collection', 'collected', 'completed']);
function canRequestCustomerServices(order: LiveOrder) {
  return order.canRequestServices === true && Boolean(order.bookingId) && order.type === 'main'
    && CUSTOMER_SERVICEABLE_ORDER_STATUSES.has(order.orderStatus);
}
function serviceItemsFor(order: LiveOrder) {
  return order.items.filter(item => item.type === 'rent' || item.type === 'sale');
}
function rentalStatusLabel(order: LiveOrder) {
  const rentals = serviceItemsFor(order).filter(item =>
    item.type === 'rent' && item.fulfillmentStatus !== 'cancelled');
  if (rentals.length === 0) return '';
  const total = rentals.reduce((sum, item) => sum + item.quantity, 0);
  const borrowed = rentals.reduce((sum, item) =>
    sum + (['delivered', 'partially_returned'].includes(item.fulfillmentStatus)
      ? Math.max(0, item.quantity - (item.returnedQuantity ?? 0)) : 0), 0);
  if (rentals.every(item => item.fulfillmentStatus === 'returned'
    || (item.returnedQuantity ?? 0) >= item.quantity)) return 'Đã trả đủ';
  return borrowed > 0 ? `Đang mượn ${borrowed}/${total} cây` : 'Chờ giao vợt';
}
import {
  Button,
  InlineBanner,
  RadioCardGroup,
  SelectInput,
  StatusBadge,
  Tabs,
  TextInput,
} from '../components/ui/Primitives';
import {
  ConfirmModal,
  EmptyStateBox,
  ErrorStateScreen,
  Modal,
  PageStateBoundary,
} from '../components/ui/Overlays';

const stamp = (iso: string) => new Date(iso).toLocaleString('vi-VN', {timeZone:'Asia/Ho_Chi_Minh',hourCycle:'h23'});
const hour = (iso:string) => new Date(iso).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function bookingAnomaly(b:Booking) {
  return !!((b.checkedInAt && Math.abs(Date.parse(b.checkedInAt)-Date.parse(b.startsAt))>900000)
    || (b.checkedOutAt && (Date.parse(b.checkedOutAt)<Date.parse(b.startsAt)
      || !b.history?.some(h=>h.eventKind==='court_use_started'))));
}

function OrderSchedule({booking:b,admin}:{booking:Booking;admin:boolean}) {
  const minutes = (Date.parse(b.endsAt)-Date.parse(b.startsAt))/60000;
  return <section className="card-surface p-5 space-y-4 text-sm">
    <header className="flex flex-wrap gap-3 justify-between">
      <div><h3 className="font-bold text-base">{b.slot.startTime}–{b.slot.endTime} · {fmtDate(b.slot.date)}</h3>
        <p className="text-ink-secondary">{b.courtTypeName} · {b.courtCount} sân · {minutes} phút</p></div>
      <strong className="text-brand">{b.courtCodes.join(', ') || 'Chưa hiển thị mã sân'}</strong>
    </header>
    <dl className="grid gap-3 sm:grid-cols-2">
      {([['Xác nhận đặt sân',b.confirmedAt],['Check-in',b.checkedInAt],
        ['Bàn giao sân',b.history?.find(h=>h.eventKind==='court_use_started')?.happenedAt],
        ['Check-out',b.checkedOutAt]] as const).map(([label,time])=>time && <div key={label}>
        <dt className="text-xs text-ink-secondary">{label}</dt><dd className="font-semibold">{stamp(time)}</dd></div>)}
    </dl>
    {admin && b.status==='checked_in' && Date.now()>=Date.parse(b.endsAt) && !b.history?.some(h=>h.eventKind==='court_use_started') &&
      <InlineBanner tone="warning" title="Đã quá giờ" description="Đơn vẫn đang check-in và chưa có mốc bàn giao sân. Cần kiểm tra lịch sử."/>}
    {admin && bookingAnomaly(b) && <InlineBanner tone="warning" title="Cần kiểm tra thời gian sử dụng sân"
      description="Giờ nhận hoặc trả sân bất thường, hoặc thiếu mốc bàn giao. Kiểm tra lịch sử trước khi đối soát."/>}
    {admin && !!b.history?.length && <details className="border-t border-line pt-3">
      <summary className="cursor-pointer font-semibold text-brand">Lịch sử đặt sân · {b.history.length} mốc</summary>
      <ol className="mt-3 space-y-3">{b.history.map((h,i)=><li key={i}>
        <span className="text-xs text-ink-secondary">{stamp(h.happenedAt)}</span>
        <p>{EVENT_LABEL[h.eventKind] ?? h.eventKind}{h.operatorName && ' · '+h.operatorName}</p>
        {h.startsBefore && h.startsAfter && h.startsBefore!==h.startsAfter &&
          <p>{stamp(h.startsBefore)} → {stamp(h.startsAfter)}</p>}
        {h.reason && <p className="text-ink-secondary">{h.reason}</p>}
      </li>)}</ol>
    </details>}
  </section>;
}

function lineStatus(item:OrderLineItem,b?:Booking) {
  if (item.type!=='court' && item.type!=='coach') return <StatusBadge status={item.fulfillmentStatus} size="sm"/>;
  const coach=b?.coachSessions?.find(c=>c.reservationId===item.coachReservationId);
  const state=item.type==='court'?b?.status:coach?.status;
  const label = item.fulfillmentStatus==='cancelled'||state==='cancelled'?'Đã hủy'
    : state==='expired'?'Hết hạn':state==='no_show'?'Vắng mặt'
    : state==='held'?'Đang giữ chỗ'
    : b && bookingAnomaly(b)?'Cần kiểm tra'
    : coach?.endedAt && Date.parse(coach.endedAt)<Date.parse(coach.endsAt)?'Kết thúc sớm'
    : state==='completed' || item.fulfillmentStatus==='delivered'?'Đã hoàn tất'
    : b?.status==='checked_in' && b.history?.some(h=>h.eventKind==='court_use_started')
      && (!coach || (Date.now()>=Date.parse(coach.startsAt) && Date.now()<Date.parse(coach.endsAt)))
        ? coach?'Đang trong giờ dạy':'Đang sử dụng'
    : state==='confirmed' || state==='checked_in'?'Đã đặt':'Chờ xác nhận';
  return <span className="inline-flex rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold">{label}</span>;
}

function orderGatewayLabel(order: { id: string; collection?: { channel?: string | null } | null }) {
  const channel = order.collection?.channel;
  if (channel === 'vnpay' || channel === 'zalopay' || channel === 'cash' || channel === 'bank_transfer') {
    return paymentChannelLabel(channel);
  }
  if (order.collection) return channel ? paymentChannelLabel(channel) : '';
  const remembered = readOnlinePayment();
  if (remembered?.orderId === String(order.id) && remembered.provider) {
    return paymentChannelLabel(remembered.provider);
  }
  return channel ? paymentChannelLabel(channel) : '';
}

/* =========================================================
   1. QUẢN TRỊ TÀI KHOẢN (Admin — /admin/accounts)
========================================================= */
export const AdminAccountsPage: React.FC = () => {
  const { role, simState, setSimState, addToast } = useApp();
  const accountSession = useAccountSession();
  const { catalog, branchId } = useBranchScope();
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const branches = (catalog.data ?? []).map(toBranch);
  const activeBranches = branches.filter(branch => branch.isActive);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);

  const [roleTab, setRoleTab] = useState<'all' | 'Staff' | 'Customer' | 'Coach'>('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const [createStaffOpen, setCreateStaffOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffTempPw, setStaffTempPw] = useState('');
  const [staffBranch, setStaffBranch] = useState('');
  const [staffErr, setStaffErr] = useState<Record<string, string>>({});

  function closeStaffForm() {
    setCreateStaffOpen(false);
    setStaffName('');
    setStaffPhone('');
    setStaffEmail('');
    setStaffTempPw('');
    setStaffBranch('');
    setStaffErr({});
  }

  const [detailAccount, setDetailAccount] = useState<UserAccount | null>(null);
  const [newBranch, setNewBranch] = useState('');
  const [assignmentError, setAssignmentError] = useState('');
  const [lockTarget, setLockTarget] = useState<UserAccount | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!accountSession || accountSession.loading || role !== 'Admin') return;
    const controller = new AbortController();
    setLoading(true);
    api<AccountRecord[]>('/admin/accounts', 'GET', undefined, controller.signal).then(accountRows => {
      if (controller.signal.aborted) return;
      setAccounts(accountRows.map(toManagedAccount));
      setApiError('');
    }).catch(error => {
      if (!controller.signal.aborted) setApiError(apiMessage(error));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [accountSession?.loading, role]);

  useEffect(() => {
    if (!createStaffOpen || !catalog.data) return;
    const active = catalog.data.filter(row => row.operatingStatus === 'active');
    setStaffBranch(current => active.some(row => row.branchId === current) ? current :
      active.find(row => row.branchId === branchId)?.branchId ?? active[0]?.branchId ?? '');
  }, [createStaffOpen, catalog.data, branchId]);

  useEffect(() => {
    setNewBranch('');
    setAssignmentError('');
  }, [detailAccount?.id]);

  if (role !== 'Admin') {
    return (
      <ErrorStateScreen
        code="403"
        title="Chỉ quản trị viên mới được quản lý tài khoản"
        description="Bạn có thể quay về trang chủ để tiếp tục."
      />
    );
  }

  const filtered = accounts.filter((acc) => {
    if (roleTab !== 'all' && acc.role !== roleTab) return false;
    if (branchFilter !== 'all' && acc.branchId !== branchFilter) return false;
    if (statusFilter !== 'all' && acc.status !== statusFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      if (!acc.name.toLowerCase().includes(q) && !acc.phone.includes(q) && !acc.email.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const handleCreateStaff = async () => {
    const errs: Record<string, string> = {};
    const name = staffName.trim();
    const phone = staffPhone;
    const email = staffEmail.trim().toLowerCase();
    if (name.length < 2 || name.length > 100) errs.name = 'Họ và tên phải dài từ 2 đến 100 ký tự.';
    if (!validPhone(phone)) errs.phone = phoneHint;
    if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email = 'Email bắt buộc, đúng định dạng và tối đa 150 ký tự.';
    }
    if (staffTempPw.length < 8 || staffTempPw.length > 72 || !staffTempPw.trim()
        || !/\p{L}/u.test(staffTempPw) || !/\d/.test(staffTempPw)) {
      errs.pw = 'Mật khẩu phải dài 8–72 ký tự và có ít nhất một chữ cái cùng một chữ số.';
    }
    if (!staffBranch || !activeBranches.some(branch => branch.id === staffBranch)) {
      errs.branch = 'Chọn một chi nhánh hợp lệ đang hoạt động.';
    }
    setStaffErr(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    setApiError('');
    try {
      const created = await api<AccountRecord>('/admin/accounts/staff', 'POST', {
        name,
        phone,
        email,
        password: staffTempPw,
        branchId: Number(staffBranch),
      });
      setAccounts(current => [toManagedAccount(created), ...current]);
      closeStaffForm();
      addToast(`Đã tạo tài khoản Staff cho ${created.name || created.phone}`, 'success');
    } catch (error) {
      const fieldErrors = apiFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setStaffErr(current => ({
          ...current,
          name: fieldErrors.name || current.name,
          phone: fieldErrors.phone || current.phone,
          email: fieldErrors.email || current.email,
          pw: fieldErrors.password || current.pw,
          branch: fieldErrors.branchId || current.branch,
        }));
      }
      const message = apiMessage(error);
      if (message.includes('Số điện thoại đã')) {
        setStaffErr(current => ({ ...current, phone: message }));
      } else if (message.includes('Email đã')) {
        setStaffErr(current => ({ ...current, email: message }));
      } else {
        setApiError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleBranchAssignment = async () => {
    if (saving || detailAccount?.role !== 'Staff' || newBranch === detailAccount.branchId
        || !activeBranches.some(branch => branch.id === newBranch)) return;
    setSaving(true);
    setAssignmentError('');
    try {
      const account = await api<AccountRecord>(`/admin/staff/${encodeURIComponent(detailAccount.id)}/branch`, 'PUT', {
        branchId: Number(newBranch),
      });
      const staff = toManagedAccount(account);
      setAccounts(current => current.map(row => row.id === staff.id ? staff : row));
      setDetailAccount(staff);
      setNewBranch('');
      addToast(`Đã chuyển chi nhánh cho ${staff.name}`, 'success');
    } catch (error) {
      setAssignmentError(apiMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAccount = async () => {
    if (!lockTarget) return;
    const operation = lockTarget.status === 'locked' ? 'unlock' : 'lock';
    setSaving(true);
    setApiError('');
    try {
      const updated = await api<AccountRecord>(
        `/admin/accounts/${encodeURIComponent(lockTarget.id)}/${operation}`, 'POST'
      );
      const mapped = { ...toManagedAccount(updated), loyaltyPoints: lockTarget.loyaltyPoints, totalBookings: lockTarget.totalBookings };
      setAccounts(current => current.map(account => account.id === mapped.id ? mapped : account));
      setLockTarget(null);
      addToast(operation === 'lock' ? `Đã khóa tài khoản ${mapped.name}` : `Đã mở khóa ${mapped.name}`,
        operation === 'lock' ? 'warning' : 'success');
    } catch (error) {
      setApiError(apiMessage(error));
    } finally {
      setSaving(false);
    }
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
            disabled={!activeBranches.length}
            onClick={() => setCreateStaffOpen(true)}
          >
            Tạo tài khoản Staff
          </Button>
        </div>

        {apiError && <InlineBanner tone="danger" title="Không thể xử lý yêu cầu" description={apiError} />}
        {Boolean(catalog.error) && <InlineBanner tone="danger" title="Không tải được chi nhánh" description={apiMessage(catalog.error)} />}
        {loading && <div className="card-surface p-6 text-sm text-ink-secondary">Đang tải tài khoản và chi nhánh…</div>}

        <Tabs
          tabs={[
            { id: 'all', label: 'Tất cả tài khoản', count: accounts.length },
            { id: 'Coach', label: 'Huấn luyện viên', count: accounts.filter(a => a.role === 'Coach').length },
            { id: 'Staff', label: 'Nhân viên (Staff)', count: accounts.filter((a) => a.role === 'Staff').length },
            { id: 'Customer', label: 'Khách hàng (Customer)', count: accounts.filter((a) => a.role === 'Customer').length },
          ]}
          activeId={roleTab}
          onChange={(id) => setRoleTab(id as 'all' | 'Staff' | 'Customer' | 'Coach')}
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
                  <th className="py-3.5 px-4">Xác minh email</th>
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
                      <td className="py-3.5 px-4 text-xs text-ink-secondary num-tabular">{acc.emailVerifiedAt ? 'Đã xác minh' : 'Chưa xác minh'}</td>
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
                            {acc.role !== 'Admin' && acc.status !== 'pending_verify' && (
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

        {/* Modal: Tạo Staff (chọn ĐÚNG MỘT chi nhánh) */}
        <Modal
          open={createStaffOpen}
          onClose={closeStaffForm}
          title="Tạo tài khoản Nhân viên (Staff)"
          description="Cấp tài khoản vận hành quầy lễ tân tại một chi nhánh cụ thể."
          size="lg"
          footer={
            <>
              <Button variant="secondary" onClick={closeStaffForm}>
                Hủy
              </Button>
              <Button variant="primary" loading={saving} onClick={() => void handleCreateStaff()}>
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
              placeholder="0909123456"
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
            type="password"
            autoComplete="new-password"
            required
            value={staffTempPw}
            onChange={(e) => setStaffTempPw(e.target.value)}
            hint="Dùng mật khẩu riêng cho từng nhân viên, từ 8 đến 72 ký tự, gồm cả chữ và số."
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
              options={activeBranches.map((b) => ({
                value: b.id,
                title: b.name,
                badge: b.code,
                description: b.address,
              }))}
            />
            {staffErr.branch && <p className="text-xs text-state-danger">{staffErr.branch}</p>}
            <InlineBanner
              tone="info"
              title="Giới hạn phạm vi quyền hạn"
              description="Staff chỉ thao tác lịch sân, check-in, thu tiền và giải đấu trong đúng một chi nhánh được phân công."
            />
          </div>
        </Modal>

        {/* Modal: Chi tiết tài khoản */}
        <Modal
          open={Boolean(detailAccount)}
          onClose={() => { if (!saving) setDetailAccount(null); }}
          title={detailAccount ? `Hồ sơ: ${detailAccount.name}` : 'Chi tiết tài khoản'}
          description={detailAccount ? `${detailAccount.role} · Email ${detailAccount.emailVerifiedAt ? 'đã xác minh' : 'chưa xác minh'}` : ''}
          size="md"
          footer={
            <Button variant="secondary" disabled={saving} onClick={() => setDetailAccount(null)}>
              Đóng
            </Button>
          }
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
                      {branches.find((b) => b.id === detailAccount.branchId)?.name ?? (detailAccount.branchId ? `#${detailAccount.branchId}` : '—')}
                    </span>
                  </div>
                )}
              </div>

              {detailAccount.role === 'Staff' && (
                <form className="space-y-3" onSubmit={event => { event.preventDefault(); void handleBranchAssignment(); }}>
                  <SelectInput label="Chuyển đến chi nhánh" value={newBranch} disabled={saving}
                    onChange={event => setNewBranch(event.target.value)}
                    options={[{ value: '', label: 'Chọn chi nhánh mới' },
                      ...activeBranches.filter(branch => branch.id !== detailAccount.branchId)
                        .map(branch => ({ value: branch.id, label: branch.name }))]} />
                  <p className="text-xs text-ink-secondary">Staff cần đăng nhập lại để sử dụng quyền ở chi nhánh mới.</p>
                  {assignmentError && <InlineBanner tone="danger" title="Chưa chuyển được chi nhánh" description={assignmentError} />}
                  <Button type="submit" disabled={!newBranch} loading={saving}>Lưu phân công</Button>
                </form>
              )}

              {detailAccount.role === 'Customer' && <div className="flex justify-between text-sm">
                <span>Điểm hiện có: <strong>{formatNumber(detailAccount.loyaltyPoints)}</strong></span>
                <span>Tổng lượt đặt: <strong>{formatNumber(detailAccount.totalBookings)}</strong></span>
              </div>}
            </div>
          )}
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
          onConfirm={() => void handleToggleAccount()}
        />
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   2. DANH SÁCH ORDER (/orders cho Customer & /ops/orders cho Staff/Admin)
========================================================= */
export const OrderListPage: React.FC<{ opsMode?: boolean }> = ({ opsMode = false }) => {
  const { role, simState, setSimState, addToast } = useApp();
  const accountSession = useAccountSession();
  const { catalog, branchId, chooseBranch, nameOf } = useBranchScope();
  const navigate = useNavigate();
  const { id: detailOrderId } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const urlBranchId = searchParams.get('branchId') || '';

  const location = useLocation();
  const task = opsMode ? searchParams.get('task') : null;
  const [payFilter, setPayFilter] = useState(task === 'collect' ? 'collect' : 'all');
  const [typeFilter, setTypeFilter] = useState(task === 'returns' ? 'returns' : 'all');
  const [query, setQuery] = useState('');
  const [apiOrders, setApiOrders] = useState<LiveOrder[]>([]);
  const [offerings, setOfferings] = useState<OfferingRecord[]>([]);
  const [loadedBranch, setLoadedBranch] = useState('');
  const branchChoices = catalog.data ?? [];
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);
  const [standaloneOpen, setStandaloneOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [serviceOrderKind, setServiceOrderKind] = useState<'additional' | 'standalone'>('standalone');
  const [serviceError, setServiceError] = useState('');
  const [serviceBookingDate, setServiceBookingDate] = useState(localDate);
  const [serviceBookingId, setServiceBookingId] = useState('');
  const [opsServiceFilter, setOpsServiceFilter] = useState<ServiceFilter>('all');
  const [customerOrderOpen, setCustomerOrderOpen] = useState(false);
  const [customerServiceFilter, setCustomerServiceFilter] = useState<ServiceFilter>('all');
  const [customerServiceOrderId, setCustomerServiceOrderId] = useState('');
  const [customerOfferings, setCustomerOfferings] = useState<OfferingRecord[]>([]);
  const [customerCart, setCustomerCart] = useState<Record<string, number>>({});
  const [customerOfferingsLoading, setCustomerOfferingsLoading] = useState(false);
  const [customerOrderSaving, setCustomerOrderSaving] = useState(false);
  const [customerOrderError, setCustomerOrderError] = useState('');
  const [customerBookings, setCustomerBookings] = useState<Booking[]>([]);
  const [customerBookingDetailsLoading, setCustomerBookingDetailsLoading] = useState(false);
  const [customerBookingDetailsError, setCustomerBookingDetailsError] = useState('');
  useEffect(() => {
    if (opsMode && typeof location.state?.orderSearch === 'string') {
      setQuery(location.state.orderSearch);
      setTypeFilter('all');
      setPayFilter('all');
    }
  }, [opsMode, location.key, location.state]);

  useEffect(() => {
    setStandaloneOpen(false);
    setCart({});
    setGuestName('');
    setGuestPhone('');
    setServiceBookingId('');
    setServiceError('');
  }, [branchId]);

  const serviceBookings = useList<Booking>(
    opsMode && standaloneOpen && serviceOrderKind === 'additional' && branchId && serviceBookingDate
      ? `${opsBranch(branchId)}/bookings?date=${encodeURIComponent(serviceBookingDate)}`
      : null,
  );

  useEffect(() => {
    if (!accountSession || accountSession.loading || opsMode) return;
    const controller = new AbortController();
    setLoading(true);
    setApiError('');

    api<OrderRecord[]>('/orders/me', 'GET', undefined, controller.signal)
      .then(async rows => {
        if (controller.signal.aborted) return;
        const waiting = rows.filter(row => row.orderStatus === 'awaiting_collection' && !row.collection);
        let current = rows;
        if (waiting.length > 0) {
          for (const row of waiting) {
            if (controller.signal.aborted) return;
            await syncMyPayment(String(row.id), controller.signal).catch(error => {
              if (controller.signal.aborted) throw error;
              return null;
            });
          }
          if (controller.signal.aborted) return;
          current = await api<OrderRecord[]>('/orders/me', 'GET', undefined, controller.signal);
        }
        if (!controller.signal.aborted) {
          const mapped = current.map(row => toOrder(row));
          const serviceable = mapped.filter(canRequestCustomerServices);
          setApiOrders(mapped);
          setCustomerServiceOrderId(selected => serviceable.some(order => order.id === selected)
            ? selected : serviceable[0]?.id ?? '');
        }
      })
      .catch(error => { if (!controller.signal.aborted) setApiError(apiMessage(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accountSession?.loading, opsMode, detailOrderId]);

  useEffect(() => {
    if (!accountSession || accountSession.loading || opsMode || role !== 'Customer') {
      setCustomerBookings([]);
      setCustomerBookingDetailsError('');
      setCustomerBookingDetailsLoading(false);
      return;
    }
    const controller = new AbortController();
    setCustomerBookingDetailsLoading(true);
    setCustomerBookingDetailsError('');
    bookingPage<Booking>('/bookings', controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setCustomerBookings(rows);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setCustomerBookings([]);
          setCustomerBookingDetailsError(apiMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCustomerBookingDetailsLoading(false);
      });
    return () => controller.abort();
  }, [accountSession?.loading, opsMode, role]);

  useEffect(() => {
    if (!opsMode || !branchId || (role !== 'Staff' && role !== 'Admin')) return;
    const controller = new AbortController();
    setLoading(true);
    setApiError('');
    setLoadedBranch('');
    Promise.all([
      api<OrderRecord[]>(branchOrdersPath(branchId), 'GET', undefined, controller.signal),
      list<OfferingRecord>(branchOfferingsPath(branchId), controller.signal),
    ]).then(([orders, branchOfferings]) => {
      if (controller.signal.aborted) return;
      setOfferings(branchOfferings);
      setApiOrders(orders.map(order => toOrder(order, branchOfferings)));
      setLoadedBranch(branchId);
    }).catch(error => {
      if (!controller.signal.aborted) setApiError(apiMessage(error));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [branchId, opsMode, role, detailOrderId]);

  useEffect(() => {
    if (opsMode || role !== 'Customer' || !customerOrderOpen || !customerServiceOrderId) {
      setCustomerOfferings([]);
      setCustomerOfferingsLoading(false);
      return;
    }
    const controller = new AbortController();
    setCustomerOfferingsLoading(true);
    setCustomerOrderError('');
    list<OfferingRecord>(customerOrderOfferingsPath(customerServiceOrderId), controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setCustomerOfferings(rows);
      })
      .catch(error => {
        if (!controller.signal.aborted) setCustomerOrderError(apiMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setCustomerOfferingsLoading(false);
      });
    return () => controller.abort();
  }, [customerOrderOpen, customerServiceOrderId, opsMode, role]);

  if (opsMode && (role === 'Guest' || role === 'Customer')) {
    return <ErrorStateScreen code="403" onRetryOrBack={() => navigate('/orders')} />;
  }
  if (!opsMode && detailOrderId && (role === 'Staff' || role === 'Admin')) {
    return (
      <Navigate
        to={`/ops/orders/${encodeURIComponent(detailOrderId)}${urlBranchId ? `?branchId=${encodeURIComponent(urlBranchId)}` : ''}`}
        replace
      />
    );
  }

  const scopeReady = Boolean(branchId && branchId === loadedBranch);
  const inactiveBranch = branchChoices.some(branch => branch.branchId === branchId && branch.operatingStatus === 'inactive');
  const branchLoading = opsMode && (catalog.loading || Boolean(branchId && !scopeReady && !apiError));
  const customerServiceOrders = apiOrders.filter(order => serviceItemsFor(order).length > 0);
  const customerBookingsById = new Map(customerBookings.map(booking => [String(booking.bookingId), booking]));
  const customerBorrowedRackets = customerServiceOrders.reduce((total, order) => {
    if (order.orderStatus === 'cancelled') return total;
    return total + serviceItemsFor(order).reduce((count, item) =>
      count + (item.type === 'rent' && ['delivered', 'partially_returned'].includes(item.fulfillmentStatus)
        ? Math.max(0, item.quantity - (item.returnedQuantity ?? 0)) : 0), 0);
  }, 0);
  const customerConsumables = customerServiceOrders.reduce((total, order) => {
    if (order.orderStatus === 'cancelled') return total;
    return total + serviceItemsFor(order).reduce((count, item) =>
      count + (item.type === 'sale' && item.fulfillmentStatus !== 'cancelled' ? item.quantity : 0), 0);
  }, 0);
  const customerUnpaidServices = customerServiceOrders.reduce((total, order) => {
    if (['cancelled', 'refunded', 'partially_refunded'].includes(order.paymentStatus)
      || order.orderStatus === 'cancelled') return total;
    const serviceAmount = serviceItemsFor(order).reduce((amount, item) =>
      amount + (item.fulfillmentStatus !== 'cancelled' ? item.subtotal : 0), 0);
    return total + Math.min(serviceAmount, Math.max(0, order.totalDue - order.paidAmount));
  }, 0);
  const customerFilterActive = Boolean(query.trim()) || payFilter !== 'all';
  const filteredOrders = (opsMode && !scopeReady ? [] : opsMode || role !== 'Customer' ? apiOrders : customerServiceOrders).filter((ord) => {
    if (payFilter === 'collect') {
      if (!orderWork(ord).unpaid) return false;
    } else if (payFilter !== 'all' && ord.paymentStatus !== payFilter) return false;
    if (typeFilter === 'returns') {
      if (ord.orderStatus === 'cancelled' || !orderWork(ord).rentals.length) return false;
    } else if (typeFilter !== 'all' && ord.type !== typeFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase().replace(/^(ord|bk|gd)-(\d+)$/, (_,prefix,number)=>prefix+'-'+number.padStart(6,'0'));
      const customerSearch = role === 'Customer' && !opsMode;
      const matches = customerSearch
        ? [ord.code, ord.bookingCode ?? '', ...serviceItemsFor(ord).map(item => item.name)]
        : [ord.code, ord.bookingCode ?? '', ord.customerName, ord.customerPhone];
      if (ord.collection) matches.push(transactionCode(ord.collection.financialTransactionId));
      if (!matches.some(value => value.toLowerCase().includes(q))) {
        return false;
      }
    }
    return true;
  });

  const customerBookingOrders = apiOrders.filter(canRequestCustomerServices);
  const selectedCustomerOrder = customerBookingOrders.find(order => order.id === customerServiceOrderId);
  const customerAvailableOfferings = customerOfferings.filter(
    offering => offering.availabilityStatus === 'available',
  );
  const visibleCustomerOfferings = customerAvailableOfferings.filter(offering =>
    customerServiceFilter === 'all'
      || getServiceCategory(offering.serviceName, offering.serviceKind) === customerServiceFilter);
  const customerOrderTotal = customerAvailableOfferings.reduce((total, offering) =>
    total + (customerCart[offering.offeringId] || 0) * Number(offering.unitPrice), 0);

  const submitCustomerServiceOrder = async () => {
    if (!selectedCustomerOrder || customerOrderSaving) return;
    const selected = customerAvailableOfferings.filter(
      offering => (customerCart[offering.offeringId] || 0) > 0,
    );
    if (selected.length === 0 || selected.some(offering => {
      const quantity = customerCart[offering.offeringId];
      return !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_QUANTITY;
    })) {
      setCustomerOrderError('Chọn ít nhất một dịch vụ và số lượng từ 1 trở lên.');
      return;
    }
    const items = selected.map(offering => ({
      branchServiceOfferingId: Number(offering.offeringId),
      quantity: customerCart[offering.offeringId],
    }));
    setCustomerOrderSaving(true);
    setCustomerOrderError('');
    try {
      const created = await api<OrderRecord>(
        customerAdditionalOrderPath(selectedCustomerOrder.id),
        'POST',
        { items },
      );
      const mapped = toOrder(created, customerOfferings);
      setApiOrders(current => [mapped, ...current.filter(order => order.id !== mapped.id)]);
      setCustomerCart({});
      setCustomerOrderOpen(false);
      addToast('Đã gửi yêu cầu đặt nước & thuê vợt online.', 'success');
    } catch (error) {
      setCustomerOrderError(apiMessage(error));
    } finally {
      setCustomerOrderSaving(false);
    }
  };

  const branchForService = branchId;
  const courtBookings = (serviceBookings.data ?? [])
    .filter(booking => booking.courtCodes.length > 0 && booking.orderId &&
      (booking.status === 'confirmed' || booking.status === 'checked_in' || booking.status === 'completed') &&
      ['draft', 'awaiting_collection', 'collected', 'completed'].includes(booking.orderStatus ?? ''))
    .sort((a, b) => a.slot.startTime.localeCompare(b.slot.startTime));
  const selectedServiceBooking = courtBookings.find(booking => booking.bookingId === serviceBookingId);
  const availableServices = (scopeReady ? offerings : []).filter(offering => offering.availabilityStatus === 'available').map(toService);
  const visibleAvailableServices = availableServices.filter(service =>
    opsServiceFilter === 'all' || getServiceCategory(service.name, service.category) === opsServiceFilter);
  const cartTotal = availableServices.reduce((sum, sv) => {
    const qty = cart[sv.id] || 0;
    const price = sv.branchConfigs[branchForService]?.price || sv.defaultPrice;
    return sum + qty * price;
  }, 0);

  const handleCreateOpsServiceOrder = async () => {
    if (!scopeReady || inactiveBranch || saving) return;
    const selectedQuantities = availableServices.map(service => cart[service.id]).filter(quantity => quantity > 0);
    if (selectedQuantities.length === 0 || selectedQuantities.some(quantity =>
      !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_QUANTITY)) {
      addToast('Vui lòng chọn ít nhất 1 dịch vụ', 'warning');
      return;
    }
    if (serviceOrderKind === 'standalone' && guestPhone && !validPhone(guestPhone)) {
      addToast(phoneHint, 'warning');
      return;
    }
    if (serviceOrderKind === 'standalone' && guestName.trim().length < 2) {
      addToast('Vui lòng nhập tên khách vãng lai mua lẻ', 'warning');
      return;
    }
    if (serviceOrderKind === 'additional' && !selectedServiceBooking) {
      addToast('Vui lòng chọn sân và khung giờ đặt', 'warning');
      return;
    }

    const lines = offerings
      .filter(offering => (cart[offering.offeringId] || 0) > 0 && offering.availabilityStatus === 'available')
      .map(offering => ({ branchServiceOfferingId: Number(offering.offeringId), quantity: cart[offering.offeringId] }));
    setServiceError('');
    try {
      setSaving(true);
      const created = serviceOrderKind === 'additional'
        ? await api<OrderRecord>(`${branchOrdersPath(branchId)}/additional`, 'POST', {
          bookingId: selectedServiceBooking?.bookingId,
          items: lines,
        })
        : await api<OrderRecord>(`${branchOrdersPath(branchId)}/standalone`, 'POST', {
          guestName: guestName.trim(),
          guestPhone: guestPhone || undefined,
          items: lines,
        });
      const mapped = toOrder(created, offerings);
      setApiOrders(current => [mapped, ...current.filter(order => order.id !== mapped.id)]);
      setStandaloneOpen(false);
      setCart({});
      setGuestName('');
      setGuestPhone('');
      setServiceBookingId('');
      addToast(`Đã ghi dịch vụ vào ${mapped.code}`, 'success');
      const target = serviceOrderKind === 'additional' ? selectedServiceBooking?.orderId : mapped.id;
      navigate(`/ops/orders/${target ?? mapped.id}?branchId=${encodeURIComponent(branchId)}`);
    } catch (error) {
      setServiceError(apiMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className={opsMode ? 'space-y-6' : 'max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-6'}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">
              {opsMode ? 'Quản lý đơn hàng và dịch vụ tại sân'
                : role === 'Customer' ? 'Đơn thuê vợt & nước của tôi' : 'Đơn hàng và biên lai của tôi'}
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              {opsMode
                ? 'Theo dõi trạng thái thu tiền, xử lý giao/trả vợt và tạo đơn bán độc lập cho khách vãng lai.'
                : role === 'Customer'
                  ? 'Theo dõi các món đã đặt, tình trạng thuê vợt và thanh toán dịch vụ.'
                  : 'Tra cứu chi tiết các khoản phí sân, dịch vụ thuê thêm và chứng từ thanh toán.'}
            </p>
          </div>
          {opsMode && (
            <Button
              variant="primary"
              disabled={!scopeReady || inactiveBranch}
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setServiceError('');
                setCart({});
                setGuestName('');
                setGuestPhone('');
                setServiceBookingDate(localDate());
                setServiceBookingId('');
                serviceBookings.refresh();
                setStandaloneOpen(true);
              }}
            >
              Ghi dịch vụ / Tạo đơn lẻ
            </Button>
          )}
        </div>

        {!opsMode && role === 'Customer' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: 'Đơn vợt & nước',
                value: loading ? '…' : apiError ? '—' : String(customerServiceOrders.length),
              },
              {
                label: 'Vợt đang mượn',
                value: loading ? '…' : apiError ? '—' : `${customerBorrowedRackets} cây`,
              },
              {
                label: 'Nước & bóng đã đặt',
                value: loading ? '…' : apiError ? '—' : String(customerConsumables),
              },
              {
                label: 'Chưa thanh toán',
                value: loading ? '…' : apiError ? '—'
                  : customerUnpaidServices === 0 ? '0 đ — Đã thanh toán hết' : formatVND(customerUnpaidServices),
              },
            ].map(stat => (
              <div key={stat.label} className="card-surface space-y-2 p-4">
                <p className="text-sm text-ink-secondary">{stat.label}</p>
                <p className="text-xl font-semibold text-ink num-tabular">{stat.value}</p>
              </div>
            ))}
          </div>
        )}

        {!opsMode && role === 'Customer' && (
          <section className="card-surface space-y-4 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-ink">Đặt nước &amp; thuê vợt theo booking</h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  Chọn booking của bạn, thêm dịch vụ và gửi yêu cầu tới chi nhánh.
                </p>
              </div>
              <Button
                variant="primary"
                disabled={loading || customerBookingOrders.length === 0}
                onClick={() => {
                  setCustomerOrderError('');
                  setCustomerOrderOpen(open => !open);
                }}
              >
                + Đặt nước &amp; Thuê vợt online
              </Button>
            </div>

            {!loading && !apiError && customerBookingOrders.length === 0 && (
              <div className="flex flex-col gap-2 rounded-control border border-line bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-ink-secondary">
                  Bạn chưa có booking đủ điều kiện để đặt dịch vụ. Hãy đặt sân trước, sau đó bạn có thể đặt nước và thuê vợt online.
                </p>
                <Link to="/availability" className="shrink-0 font-semibold text-brand hover:underline">
                  Đặt sân ngay
                </Link>
              </div>
            )}

            {customerOrderOpen && selectedCustomerOrder && (
              <div className="space-y-4 border-t border-line pt-4">
                <SelectInput
                  label="Booking của bạn"
                  value={customerServiceOrderId}
                  disabled={customerOrderSaving}
                  onChange={event => {
                    setCustomerServiceOrderId(event.target.value);
                    setCustomerCart({});
                  }}
                  options={customerBookingOrders.map(order => ({
                    value: order.id,
                    label: `${order.bookingCode || bookingCode(order.bookingId ?? '')} · ${nameOf(order.branchId)}`,
                  }))}
                />
                {customerOrderError && (
                  <InlineBanner tone="danger" title="Không thể gửi yêu cầu dịch vụ" description={customerOrderError} />
                )}
                {customerOfferingsLoading ? (
                  <p role="status" className="text-sm text-ink-secondary">Đang tải dịch vụ của chi nhánh…</p>
                ) : customerAvailableOfferings.length === 0 ? (
                  <p className="text-sm text-ink-secondary">Chi nhánh này hiện chưa có dịch vụ khả dụng.</p>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-sm font-semibold text-ink">Chọn nước uống, vợt hoặc bóng</p>
                    <ServiceCategoryTabs value={customerServiceFilter} onChange={setCustomerServiceFilter}/>
                    {visibleCustomerOfferings.length === 0 && (
                      <p className="text-sm text-ink-secondary">Không có dịch vụ trong nhóm này.</p>
                    )}
                    {visibleCustomerOfferings.map(offering => {
                      const quantity = customerCart[offering.offeringId] || 0;
                      return (
                        <div key={offering.offeringId}
                          className="flex items-center justify-between gap-3 rounded-control border border-line bg-canvas p-3.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <img src={getServiceImage(offering.serviceName, offering.serviceKind, offering.imageUrl)}
                              alt="" className="h-14 w-14 shrink-0 rounded-lg border border-line bg-white object-contain p-1"/>
                            <div>
                            <p className="text-sm font-semibold text-ink">{offering.serviceName}</p>
                            <p className="text-xs text-ink-secondary num-tabular">
                              {formatVND(Number(offering.unitPrice))} / {offering.unitLabel}
                            </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button type="button" aria-label={`Giảm số lượng ${offering.serviceName}`}
                              disabled={customerOrderSaving || quantity === 0}
                              onClick={() => setCustomerCart(current => ({
                                ...current, [offering.offeringId]: Math.max(0, quantity - 1),
                              }))}
                              className="h-8 w-8 rounded-control border border-line bg-surface font-bold text-ink disabled:opacity-50">
                              −
                            </button>
                            <span className="w-7 text-center text-sm font-semibold num-tabular">{quantity}</span>
                            <button type="button" aria-label={`Tăng số lượng ${offering.serviceName}`}
                              disabled={customerOrderSaving || quantity >= MAX_ORDER_QUANTITY}
                              onClick={() => setCustomerCart(current => ({
                                ...current, [offering.offeringId]: Math.min(MAX_ORDER_QUANTITY, quantity + 1),
                              }))}
                              className="h-8 w-8 rounded-control border border-line bg-surface font-bold text-ink disabled:opacity-50">
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-between border-t border-line pt-3 text-sm">
                      <span className="font-semibold text-ink">Tạm tính</span>
                      <strong className="num-tabular text-ink">{formatVND(customerOrderTotal)}</strong>
                    </div>
                    <Button variant="primary" loading={customerOrderSaving}
                      disabled={customerOfferingsLoading || customerAvailableOfferings.length === 0
                        || !customerAvailableOfferings.some(offering => customerCart[offering.offeringId] > 0)}
                      onClick={() => void submitCustomerServiceOrder()}>
                      Gửi yêu cầu online
                    </Button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Filters */}
        {(opsMode || role !== 'Customer' || customerServiceOrders.length > 0) && (
          <div className={`card-surface p-4 grid grid-cols-1 ${
            opsMode && role === 'Admin' ? 'sm:grid-cols-4'
              : role === 'Customer' && !opsMode ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
          } gap-3.5`}>
            <TextInput
              label={role === 'Customer' && !opsMode
                ? 'Tìm mã đơn, mã đặt sân hoặc tên món...'
                : 'Tìm mã đơn, mã đặt sân, tên khách hoặc SĐT'}
              placeholder="ORD-000032, BK-000032, GD-000019…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
            <SelectInput
              label="Trạng thái thanh toán"
              value={payFilter}
              onChange={(e) => setPayFilter(e.target.value)}
              options={[
                { value: 'all', label: role === 'Customer' && !opsMode
                  ? 'Tất cả trạng thái thanh toán' : 'Tất cả trạng thái thu' },
                ...(opsMode ? [{ value: 'collect', label: 'Đơn chờ thu' }] : []),
                { value: 'unpaid', label: role === 'Customer' && !opsMode ? 'Chờ thanh toán' : 'Chưa thu' },
                { value: 'paid', label: role === 'Customer' && !opsMode ? 'Đã thanh toán' : 'Đã thu đủ' },
                { value: 'partially_refunded', label: 'Hoàn một phần' },
                { value: 'refunded', label: 'Đã hoàn tiền' },
                { value: 'cancelled', label: 'Đã hủy' },
              ]}
            />
            {(opsMode || role !== 'Customer') && (
              <SelectInput
                label="Phân loại đơn"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'Tất cả loại đơn' },
                  ...(opsMode ? [{ value: 'returns', label: 'Đồ thuê chưa trả' }] : []),
                  { value: 'main', label: 'Đơn chính (Đặt sân)' },
                  { value: 'supplementary', label: 'Đơn dịch vụ bổ sung' },
                  { value: 'standalone', label: 'Đơn bán lẻ độc lập' },
                ]}
              />
            )}
            {opsMode && role === 'Admin' && (
              <SelectInput
                label="Chi nhánh"
                value={branchId}
                disabled={saving || standaloneOpen || Boolean(detailOrderId)}
                onChange={(event) => chooseBranch(event.target.value)}
                options={[...(!branchId ? [{ value: '', label: 'Chọn chi nhánh' }] : []),
                  ...branchChoices.map(branch => ({ value: branch.branchId, label: branch.name }))]}
              />
            )}
          </div>
        )}

        {apiError && <InlineBanner tone="danger" title="Không thể tải hoặc xử lý đơn" description={apiError} />}
        {customerBookingDetailsError && role === 'Customer' && !opsMode && (
          <InlineBanner tone="warning" title="Chưa tải được khung giờ booking"
            description={`${customerBookingDetailsError} Danh sách đơn vẫn hiển thị mã booking và chi nhánh.`} />
        )}
        {opsMode && Boolean(catalog.error) && <InlineBanner tone="danger" title="Không tải được chi nhánh" description={apiMessage(catalog.error)} />}
        {opsMode && !catalog.loading && !branchId && !catalog.error &&
          <InlineBanner tone="warning" title={role === 'Staff' ? 'Tài khoản chưa được phân công chi nhánh' : 'Chọn chi nhánh khả dụng để xem đơn'} />}
        {opsMode && inactiveBranch && <InlineBanner tone="warning" title="Chi nhánh đang ngừng hoạt động"
          description="Bạn vẫn có thể tra cứu các đơn đã tạo tại chi nhánh này." />}
        {(opsMode ? branchLoading : loading) ? (
          <div className="card-surface p-6 text-sm text-ink-secondary">Đang tải đơn…</div>
        ) : filteredOrders.length === 0 ? (
          !opsMode && role === 'Customer' ? apiError ? null : customerServiceOrders.length === 0 ? (
            <EmptyStateBox
              title="Bạn chưa có đơn thuê vợt hay nước uống nào"
              description="Các đơn thuê vợt, nước uống và bóng sẽ được liệt kê tại đây."
            />
          ) : customerFilterActive ? (
            <EmptyStateBox
              title="Không có đơn nào khớp bộ lọc"
              description="Thử thay đổi nội dung tìm kiếm hoặc trạng thái thanh toán."
              actionLabel="Đặt lại bộ lọc"
              onAction={() => {
                setPayFilter('all');
                setQuery('');
              }}
            />
          ) : null : (
            <EmptyStateBox
              title="Chưa có đơn nào khớp bộ lọc"
              description={
                role === 'Guest'
                  ? 'Vui lòng đăng nhập tài khoản Customer để xem danh sách đơn cá nhân.'
                  : 'Thử thay đổi bộ lọc trạng thái thu hoặc tạo đơn dịch vụ mới.'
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
          )
        ) : !opsMode && role === 'Customer' ? (
          <div className="space-y-3">
            {filteredOrders.map(order => {
              const booking = order.bookingId == null
                ? undefined : customerBookingsById.get(String(order.bookingId));
              const items = serviceItemsFor(order);
              const activeItems = items.filter(item => item.fulfillmentStatus !== 'cancelled');
              const serviceTotal = activeItems.reduce((sum, item) => sum + item.subtotal, 0);
              const serviceBalance = ['cancelled', 'refunded', 'partially_refunded'].includes(order.paymentStatus)
                || order.orderStatus === 'cancelled'
                ? 0 : Math.min(serviceTotal, Math.max(0, order.totalDue - order.paidAmount));
              const isCancelled = order.orderStatus === 'cancelled' || order.paymentStatus === 'cancelled';
              const paymentLabel = isCancelled ? 'Đã hủy'
                : order.paymentStatus === 'refunded' ? 'Đã hoàn tiền'
                : serviceBalance > 0 ? 'Chờ thanh toán'
                : 'Đã thanh toán';
              const paymentClass = isCancelled || order.paymentStatus === 'refunded'
                ? 'border-line bg-surface-muted text-ink-secondary'
                : serviceBalance > 0
                  ? 'border-state-warning/30 bg-state-warning/10 text-state-warning'
                  : 'border-state-success/30 bg-state-success/10 text-state-success';
              const courtLabel = booking
                ? `${booking.courtCodes.length > 0 ? booking.courtCodes.join(', ') : booking.courtTypeName} · ${booking.branchName}`
                : nameOf(order.branchId);
              const bookingCodeLabel = order.bookingCode
                || (order.bookingId != null ? bookingCode(order.bookingId) : 'Không gắn booking');
              const slotLabel = booking
                ? `${booking.slot.date.split('-').reverse().join('/')} · ${booking.slot.startTime}–${booking.slot.endTime}`
                : '';
              const rentalLabel = rentalStatusLabel(order);
              return (
                <article key={order.id} className="card-surface space-y-4 p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wide text-ink-secondary">Mã đơn</p>
                      <p className="mt-1 font-bold text-ink num-tabular">{order.code}</p>
                      <p className="mt-1 text-sm text-ink-secondary num-tabular">
                        {bookingCodeLabel} · {courtLabel}
                      </p>
                      {order.bookingId != null && !booking && (
                        <p className="mt-1 text-xs text-ink-secondary">
                          {customerBookingDetailsLoading
                            ? 'Đang tải sân và khung giờ…'
                            : 'Chưa có thông tin sân và khung giờ booking.'}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-start gap-1 sm:items-end">
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${paymentClass}`}>
                        {paymentLabel}
                      </span>
                      {orderGatewayLabel(order) && (
                        <p className="text-xs text-ink-secondary">{orderGatewayLabel(order)}</p>
                      )}
                      <p className="text-sm font-bold text-ink num-tabular">Tổng tiền dịch vụ: {formatVND(serviceTotal)}</p>
                    </div>
                  </div>

                  <div className="rounded-control bg-surface-muted/60 p-3.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Vợt &amp; nước đã đặt</p>
                    {items.length > 0 ? (
                      <div className="mt-2 space-y-2">
                        {items.map(item => (
                          <div key={item.id} className="flex items-center gap-2.5">
                            {(item.type==='sale'||item.type==='rent') && <img src={getServiceImage(item.name, item.type, item.imageUrl)} alt=""
                              className="h-9 w-9 shrink-0 rounded-md border border-line bg-white object-contain p-1"/>}
                            <p className="text-sm font-semibold text-ink">
                              {item.quantity}× {item.name}
                              {item.fulfillmentStatus === 'cancelled' ? ' (đã hủy)' : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : <p className="mt-1.5 text-sm text-ink-secondary">Chưa có chi tiết món trong đơn.</p>}
                    {rentalLabel && (
                      <span className="mt-2 inline-flex rounded-full border border-brand/20 bg-brand/5 px-2.5 py-1 text-xs font-semibold text-brand">
                        {rentalLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1 text-sm">
                      <p><span className="text-ink-secondary">Ngày đặt:</span> <span className="font-medium text-ink">{order.createdAt}</span></p>
                      {slotLabel && (
                        <p><span className="text-ink-secondary">Khung giờ chơi:</span> <span className="font-medium text-ink">{slotLabel}</span></p>
                      )}
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => navigate(`/orders/${order.id}`)}>
                      Xem chi tiết / In biên lai
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                  <th className="py-3.5 px-4">Mã đơn</th>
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
                  const branchLabel = nameOf(ord.branchId);
                  const remaining = ord.paymentStatus === 'cancelled' ? 0 : Math.max(0, ord.totalDue - ord.paidAmount);
                  return (
                    <tr key={ord.id} className="hover:bg-surface-muted/50">
                      <td className="py-3.5 px-4">
                        <Link
                          to={opsMode ? `/ops/orders/${ord.id}?branchId=${encodeURIComponent(branchId)}` : `/orders/${ord.id}`}
                          className="font-bold text-brand hover:underline num-tabular"
                        >
                          {ord.code}
                        </Link>
                        <p className="text-xs text-ink-secondary num-tabular">
                          {branchLabel} · {ord.createdAt}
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
                        {opsMode && <p className="text-xs text-ink-secondary num-tabular">{ord.customerPhone || 'Chưa có SĐT'}</p>}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-ink num-tabular">
                        {formatVND(ord.totalDue)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs num-tabular">
                        <span className="block text-state-success font-semibold">
                          {ord.collectionUnverified ? 'Chưa có khoản thu xác minh' : `Thu: ${formatVND(ord.paidAmount)}`}
                        </span>
                        {ord.refundedAmount > 0 ? (
                          <span className="block text-state-orange font-medium">
                            Hoàn: {formatVND(ord.refundedAmount)}
                          </span>
                        ) : remaining > 0 && !ord.collectionUnverified ? (
                          <span className="block text-state-warning font-semibold">
                            Còn thiếu: {formatVND(remaining)}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4">
                        {ord.collectionUnverified ? 'Chờ xác minh khoản thu' : <StatusBadge status={ord.paymentStatus} />}
                        {orderGatewayLabel(ord) && (
                          <p className="mt-1 text-xs text-ink-secondary">{orderGatewayLabel(ord)}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => navigate(opsMode
                              ? `/ops/orders/${ord.id}?branchId=${encodeURIComponent(branchId)}`
                              : `/orders/${ord.id}`)}
                          >
                            Chi tiết
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Modal: Staff Ghi dịch vụ tại sân & Tạo Order bán độc lập */}
        <Modal
          open={standaloneOpen}
          onClose={() => setStandaloneOpen(false)}
          title={serviceOrderKind === 'additional'
            ? 'Ghi nhận dịch vụ bổ sung cho Booking'
            : 'Ghi dịch vụ tại sân / Bán lẻ độc lập'}
          description={`Chi nhánh áp dụng: ${nameOf(branchForService)}`}
          size="lg"
          footer={
            <>
              <Button variant="secondary" onClick={() => setStandaloneOpen(false)}>
                Hủy
              </Button>
              <Button variant="primary" loading={saving}
                disabled={!scopeReady || inactiveBranch || !availableServices.some(service => cart[service.id] > 0) || (serviceOrderKind === 'additional' && !selectedServiceBooking)}
                onClick={() => void handleCreateOpsServiceOrder()}>
                {serviceOrderKind === 'additional' ? 'Ghi dịch vụ cho Booking' : 'Tạo đơn lẻ'} ({formatVND(cartTotal)})
              </Button>
            </>
          }
        >
          {serviceError && <InlineBanner tone="danger" title={serviceError} />}
          <SelectInput
            disabled={saving}
            label="Loại đơn"
            value={serviceOrderKind}
            onChange={event => {
              setServiceBookingId('');
              setServiceError('');
              serviceBookings.refresh();
              setServiceOrderKind(event.target.value as 'additional' | 'standalone');
            }}
            options={[
              { value: 'additional', label: 'Dịch vụ bổ sung cho Booking' },
              { value: 'standalone', label: 'Đơn lẻ cho khách vãng lai' },
            ]}
          />
          {serviceOrderKind === 'additional' ? (
            <div className="space-y-3">
              <TextInput label="Ngày chơi" type="date" required value={serviceBookingDate} disabled={saving}
                onChange={event => {
                  setServiceBookingDate(event.target.value);
                  setServiceBookingId('');
                }} />
              <SelectInput
                label="Sân và khung giờ"
                required
                disabled={saving || courtBookings.length === 0}
                value={selectedServiceBooking?.bookingId ?? ''}
                onChange={event => setServiceBookingId(event.target.value)}
                options={[
                  { value: '', label: serviceBookings.loading ? 'Đang tải lịch sân…' : 'Chọn sân và khung giờ' },
                  ...courtBookings.map(booking => ({
                    value: booking.bookingId,
                    label: `${booking.courtCodes.join(', ')} · ${booking.slot.startTime}–${booking.slot.endTime}` +
                      ` · ${booking.customerName || booking.walkInName || 'Khách đặt sân'}`,
                  })),
                ]}
              />
              <Notice error={serviceBookings.error} retry={serviceBookings.refresh} />
              {serviceBookingDate && !serviceBookings.loading && !serviceBookings.error && courtBookings.length === 0 &&
                <p className="text-sm text-ink-secondary">Chi nhánh chưa có lượt đặt đã phân sân có thể ghi dịch vụ trong ngày này.</p>}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <TextInput
                  label="Tên khách vãng lai"
                  minLength={2} maxLength={160} required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Trần Văn Nam…"
              />
              <TextInput
                  label="Số điện thoại liên hệ"
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="0912345678"
              />
            </div>
          )}

          <div className="space-y-2.5">
            <p className="text-sm font-semibold text-ink">Chọn dịch vụ phục vụ tại chi nhánh</p>
            <ServiceCategoryTabs value={opsServiceFilter} onChange={setOpsServiceFilter}/>
            {availableServices.length === 0 && <p className="text-sm text-ink-secondary">
              Chi nhánh này chưa có dịch vụ khả dụng.
            </p>}
            {visibleAvailableServices.length === 0 && availableServices.length > 0 && (
              <p className="text-sm text-ink-secondary">Không có dịch vụ trong nhóm này.</p>
            )}
            {visibleAvailableServices.map((sv) => {
              const price = sv.branchConfigs[branchForService]?.price || sv.defaultPrice;
              const qty = cart[sv.id] || 0;
              return (
                <div
                  key={sv.id}
                  className="p-3.5 rounded-control border border-line bg-canvas flex items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img src={getServiceImage(sv.name, sv.category, sv.imageUrl)} alt=""
                      className="h-14 w-14 shrink-0 rounded-lg border border-line bg-white object-contain p-1"/>
                    <div>
                    <p className="text-sm font-semibold text-ink">{sv.name}</p>
                    <p className="text-xs text-ink-secondary num-tabular">
                      {formatVND(price)} / {sv.unit}
                    </p>
                    </div>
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
                      disabled={qty >= MAX_ORDER_QUANTITY}
                      onClick={() => setCart((c) => ({ ...c, [sv.id]: Math.min(MAX_ORDER_QUANTITY, (c[sv.id] || 0) + 1) }))}
                      className="w-8 h-8 rounded-control border border-line bg-surface font-bold text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Modal>

        {detailOrderId && (
          <OrderDetailModal
            key={detailOrderId}
            relatedOrders={loading || apiError ? [] : apiOrders}
            relatedError={apiError}
            orderId={detailOrderId}
            branchId={branchId}
            onClose={() =>
              navigate(
                opsMode
                  ? branchId
                    ? `/ops/orders?branchId=${encodeURIComponent(branchId)}`
                    : '/ops/orders'
                  : '/orders'
              )
            }
            onOrderUpdated={(updated) =>
              setApiOrders((prev) =>
                prev.some((o) => o.id === updated.id)
                  ? prev.map((o) => (o.id === updated.id ? updated : o))
                  : [updated, ...prev]
              )
            }
          />
        )}
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   3. POPUP CHI TIẾT ORDER & XỬ LÝ DỊCH VỤ (/orders/:id & /ops/orders/:id)
      (Bao gồm: Yêu cầu dịch vụ, Xác nhận → Giao → Trả vợt từng phần, In chứng từ)
========================================================= */
function CustomerRefunds({ order, onRefund }: { order: LiveOrder; onRefund: (amount: number) => void }) {
  const path = `/orders/me/${encodeURIComponent(order.id)}/refunds`;
  const history = useJson<RefundView[]>(path);
  const [payout, setPayout] = useState<Payout>({ method: 'cash' });
  const [editing, setEditing] = useState<string>();
  const action = useWrite();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [detail, setDetail] = useState('');
  const rows = history.data ?? [];
  const pending = rows.some(row => !['completed', 'rejected'].includes(row.outcome));
  const completed = rows.reduce((total, row) => total + Number(row.completedAmount ?? 0), 0);
  useEffect(() => {
    if (completed > order.refundedAmount && completed <= order.paidAmount) onRefund(completed);
  }, [completed, order.refundedAmount, order.paidAmount, onRefund]);
  const remaining = order.paidAmount - Math.max(order.refundedAmount, completed);
  const reason = category === 'Khác' ? detail.trim() : category;
  const canRequest = history.data && !pending && remaining > 0;
  function close() {
    setOpen(false);
    setCategory('');
    setDetail('');
    setEditing(undefined);
    setPayout({ method: 'cash' });
    action.reset();
  }
  function send() {
    if (!canRequest || !reason || !validPayout(payout)) return;
    void action.write(async () => {
      try { await api<RefundView>(path, 'POST', { reason, payout }); }
      finally { history.refresh(); }
    }, close);
  }
  return <section className="card-surface p-5 space-y-3 text-sm" aria-label="Yêu cầu hoàn tiền">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-semibold">Yêu cầu hoàn tiền</h2>
      <button className="text-brand font-semibold" type="button" disabled={action.pending || history.loading}
        onClick={history.refresh}>Cập nhật</button>
    </div>
    <Notice error={history.error} retry={history.refresh} />
    <Notice error={action.error} />
    {history.loading && <p role="status">Đang kiểm tra yêu cầu…</p>}
    <div aria-live="polite" className="space-y-2">
      {rows.map(row => <div key={row.refundId} className="rounded-lg bg-surface-muted p-3 space-y-1">
        <div className="flex flex-wrap justify-between gap-1 font-semibold">
          <span>{refundOutcomes[row.outcome] ?? 'Đang kiểm tra'}</span>
          <span>{formatVND(Number(row.completedAmount ?? row.requestedAmount))}</span>
        </div>
        {row.requestedAt && <p className="text-xs text-ink-secondary">{new Date(row.requestedAt).toLocaleDateString('vi-VN')}</p>}
        <p>{payoutLabel(row)}</p>
        {row.reason && <p className="break-words">{row.reason}</p>}
        {row.payout?.rejectionReason && <p className="break-words">Lý do từ chối · {row.payout.rejectionReason}</p>}
        {row.payout?.processedAt && <p className="text-xs">Chuyển khoản lúc {new Date(row.payout.processedAt).toLocaleString('vi-VN')}</p>}
        {row.outcome === 'requested' && row.source !== 'admin' && (editing === row.refundId ? <>
          <PayoutFields orderId={order.id} value={payout} onChange={setPayout}/>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={action.pending} onClick={close}>Bỏ qua</Button>
            <Button size="sm" loading={action.pending} disabled={!validPayout(payout)} onClick={()=>void action.write(
              ()=>api(`${path}/${row.refundId}/payout`, 'POST', payout), ()=>{close();history.refresh();})}>Lưu cách nhận</Button>
          </div>
        </> : <Button size="sm" variant="secondary" onClick={() => {
          setPayout(row.payout?.method === 'transfer' ? { method: 'transfer' } : { method: 'cash' });
          setEditing(row.refundId);
        }}>Đổi cách nhận</Button>)}

        {row.outcome === 'reconciliation' && <p>Chi nhánh đang kiểm tra khoản hoàn. Bạn không cần gửi lại yêu cầu.</p>}
      </div>)}
    </div>
    {canRequest && (!open ? <Button fullWidth variant="secondary" onClick={() => setOpen(true)}>Yêu cầu hoàn tiền</Button>
      : <div className="space-y-3">
        <p>Số tiền đề nghị hoàn <strong>{formatVND(remaining)}</strong></p>
        <p className="text-ink-secondary">Lịch sân vẫn được giữ khi bạn gửi yêu cầu.</p>
        <label className="block font-medium">Lý do
          <select className="mt-1 w-full rounded-md border border-line bg-white p-2" value={category}
            onChange={event => setCategory(event.target.value)}>
            <option value="">Chọn lý do</option>
            {['Thu sai số tiền', 'Thanh toán trùng', 'Sân không sử dụng được', 'Dịch vụ chưa được cung cấp', 'Khác']
              .map(label => <option key={label}>{label}</option>)}
          </select>
        </label>
        {category === 'Khác' && <label className="block">Mô tả vấn đề
          <textarea className="mt-1 w-full rounded-md border border-line p-2" value={detail} maxLength={500}
            placeholder="Không nhập số thẻ, mật khẩu hoặc OTP" onChange={event => setDetail(event.target.value)} />
        </label>}
        <PayoutFields orderId={order.id} value={payout} onChange={setPayout}/>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={action.pending} onClick={close}>Đóng</Button>
          <Button size="sm" loading={action.pending} disabled={!reason || !validPayout(payout)} onClick={send}>Gửi yêu cầu</Button>
        </div>
      </div>)}
  </section>;
}

function BookingCharges({order,orders,operator}:{order:LiveOrder;orders:LiveOrder[];operator:boolean}) {
  const summary = bookingCharges(order,orders);
  if (!summary) return null;
  const {rows,pending,refunded,unpaid,total,paid} = summary;
  return <section className="card-surface p-5 space-y-3 print:hidden">
    <h2 className="font-semibold">Tổng chi phí buổi chơi · {order.bookingCode}</h2>
    {rows.map(o=><div key={o.id} className="border-b border-line pb-3 space-y-2">
      <div className="flex items-center gap-2 flex-wrap text-sm">
        <strong>{o.type==='main'?'Đơn chính':'Phát sinh'} · {o.code}</strong>
        {o.collectionUnverified ? 'Chờ xác minh' : <StatusBadge status={o.paymentStatus}/>}
        {o.id!==order.id && <Link className="font-semibold text-brand hover:underline"
          to={operator ? `/ops/orders/${o.id}?branchId=${o.branchId}` : `/orders/${o.id}`}>
          {o.paymentStatus==='unpaid' && !o.collectionUnverified ? 'Xem và thanh toán' : 'Xem chi tiết'} →</Link>}
        <strong className="ml-auto">{formatVND(o.totalDue)}</strong>
      </div>
      {o.items.filter(i=>i.fulfillmentStatus!=='cancelled').map(i=>
        <div key={i.id} className="flex justify-between gap-3 text-sm text-ink-secondary">
          <span>{i.name} × {i.quantity}</span><span>{formatVND(i.subtotal)}</span>
        </div>)}
      {o.voucherDiscount>0 && <div className="flex justify-between text-sm"><span>Giảm giá</span>−{formatVND(o.voucherDiscount)}</div>}
    </div>)}
    <div className="flex flex-wrap justify-between gap-3 text-sm">
      <span>Tổng cộng <strong>{formatVND(total)}</strong></span>
      <span>Đã thu <strong>{pending?'Chờ xác minh':formatVND(paid)}</strong></span>
      {refunded>0 && <span>Đã hoàn {formatVND(refunded)}</span>}
      <strong className="text-brand">Còn phải thu {pending?'Chờ xác minh':formatVND(unpaid)}</strong>
    </div>
    <p className="text-xs text-ink-secondary">Biên lai riêng từng đơn. Bên dưới là {order.code}.</p>
  </section>;
}

export const OrderDetailModal: React.FC<{
  relatedOrders: LiveOrder[];
  relatedError: string;
  orderId: string;
  branchId?: string;
  onClose: () => void;
  onOrderUpdated?: (order: LiveOrder) => void;
}> = ({ relatedOrders, relatedError, orderId: id, branchId: requestedBranchId = '', onClose, onOrderUpdated }) => {
  const navigate = useNavigate();
  const { role, addToast } = useApp();
  const { nameOf } = useBranchScope();
  const accountSession = useAccountSession();
  const [order, setOrder] = useState<LiveOrder | null>(null);
  const [offerings, setOfferings] = useState<OfferingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState('');
  const [returnModalItem, setReturnModalItem] = useState<OrderLineItem | null>(null);
  const [returnInputQty, setReturnInputQty] = useState(1);
  const [returnInputError, setReturnInputError] = useState('');
  const [customerOfferings, setCustomerOfferings] = useState<OfferingRecord[]>([]);
  const [customerCart, setCustomerCart] = useState<Record<string, number>>({});
  const [detailCustomerServiceFilter, setDetailCustomerServiceFilter] = useState<ServiceFilter>('all');
  const [customerRequestOpen, setCustomerRequestOpen] = useState(false);
  const [orderRevision, setOrderRevision] = useState(0);

  useEffect(() => {
    if (!accountSession || accountSession.loading || !id) return;
    const controller = new AbortController();
    setLoading(true);
    setApiError('');
    setOrder(null);
    setCustomerRequestOpen(false);
    setCustomerCart({});

    if (role === 'Customer') {
      Promise.all([
        api<OrderRecord>(`/orders/me/${encodeURIComponent(id)}`, 'GET', undefined, controller.signal),
        list<OfferingRecord>(`/orders/me/${encodeURIComponent(id)}/service-offerings`, controller.signal),
      ])
        .then(async ([row, customerServiceOfferings]) => {
          if (controller.signal.aborted) return;
          let current = row;
          if (current.orderStatus === 'awaiting_collection' && !current.collection) {
            await syncMyPayment(id, controller.signal).catch(error => {
              if (controller.signal.aborted) throw error;
              return null;
            });
            if (controller.signal.aborted) return;
            current = await api<OrderRecord>(`/orders/me/${encodeURIComponent(id)}`, 'GET', undefined, controller.signal);
          }
          setCustomerOfferings(customerServiceOfferings);
          const mapped = toOrder(current, customerServiceOfferings);
          setOrder(mapped);
          if (current !== row) onOrderUpdated?.(mapped);
        })
        .catch(error => {
          if (!controller.signal.aborted) setApiError(apiMessage(error));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    } else if (role === 'Staff' || role === 'Admin') {
      const branchId = role === 'Staff'
        ? accountSession?.account?.staffBranchId || ''
        : requestedBranchId || '';
      if (!branchId) {
        setApiError('Đang xác định chi nhánh của đơn… Vui lòng chọn chi nhánh trên danh sách đơn.');
        setLoading(false);
        return () => controller.abort();
      }
      Promise.all([
        api<OrderRecord>(`${branchOrdersPath(branchId)}/${encodeURIComponent(id)}`, 'GET', undefined, controller.signal),
        list<OfferingRecord>(branchOfferingsPath(branchId), controller.signal),
      ]).then(async ([row, branchOfferings]) => {
        if (controller.signal.aborted) return;
        let current = row;
        if (current.orderStatus === 'awaiting_collection' && !current.collection) {
          await syncBranchPayment(branchId, id, controller.signal).catch(error => {
            if (controller.signal.aborted) throw error;
            return null;
          });
          if (controller.signal.aborted) return;
          current = await api<OrderRecord>(
            `${branchOrdersPath(branchId)}/${encodeURIComponent(id)}`, 'GET', undefined, controller.signal);
        }
        setOfferings(branchOfferings);
        const mapped = toOrder(current, branchOfferings);
        setOrder(mapped);
        if (current !== row) onOrderUpdated?.(mapped);
      }).catch(error => {
        if (!controller.signal.aborted) setApiError(apiMessage(error));
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    } else {
      setApiError('Bạn cần đăng nhập để xem đơn.');
      setLoading(false);
    }

    return () => controller.abort();
  }, [accountSession?.account?.staffBranchId, accountSession?.loading, id, requestedBranchId, role, orderRevision]);

  const isStaffOrAdmin = role === 'Staff' || role === 'Admin';
  const branchName = order ? nameOf(order.branchId) : '';
  const remainingDue = order && order.paymentStatus !== 'cancelled' ? Math.max(0, order.totalDue - order.paidAmount) : 0;
  const customerAvailableServices = customerOfferings
    .filter(offering => offering.availabilityStatus === 'available')
    .map(toService);
  const visibleCustomerServices = customerAvailableServices.filter(service =>
    detailCustomerServiceFilter === 'all'
      || getServiceCategory(service.name, service.category) === detailCustomerServiceFilter);
  const customerCartTotal = customerAvailableServices.reduce((total, service) =>
    total + (customerCart[service.id] || 0) * (service.branchConfigs[order?.branchId || '']?.price || service.defaultPrice), 0);

  const requestCustomerServices = async () => {
    const selectedQuantities = Object.values(customerCart).filter(quantity => quantity > 0);
    if (!order || !canRequestCustomerServices(order) || selectedQuantities.length === 0 || selectedQuantities.some(quantity =>
      !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_QUANTITY)) {
      addToast('Vui lòng chọn ít nhất một dịch vụ.', 'warning');
      return;
    }
    const items = customerAvailableServices
      .filter(service => (customerCart[service.id] || 0) > 0)
      .map(service => ({
        branchServiceOfferingId: Number(service.id),
        quantity: customerCart[service.id],
      }));
    setSaving(true);
    setApiError('');
    try {
      const created = await api<OrderRecord>(
        `/orders/me/${encodeURIComponent(order.id)}/additional`,
        'POST',
        { items },
      );
      setCustomerRequestOpen(false);
      setCustomerCart({});
      addToast('Đã gửi yêu cầu dịch vụ bổ sung.', 'success');
      const mapped = toOrder(created, role === 'Customer' ? customerOfferings : offerings);
      onOrderUpdated?.(mapped);
      if (mapped.id === order.id) setOrder(mapped);
      linked.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        addToast('Không thể thêm dịch vụ. Đang tải lại trạng thái đơn hàng.', 'warning');
        setOrderRevision(value => value + 1);
      } else {
        setApiError(apiMessage(error));
      }
    } finally {
      setSaving(false);
    }
  };

  const updateItemStatus = async (itemId: string, action: 'confirm' | 'fulfill' | 'return', returnedQty?: number) => {
    if (!order) return;
    const branchId = role === 'Staff'
      ? accountSession?.account?.staffBranchId || order.branchId
      : requestedBranchId || order.branchId;
    setSaving(true);
    setApiError('');
    try {
      const path = `${branchOrdersPath(branchId)}/${encodeURIComponent(order.id)}/items/${encodeURIComponent(itemId)}`;
      const updated = await api<OrderRecord>(
        `${path}/${action}`,
        'POST',
        action === 'return' ? { returnedQuantity: returnedQty } : undefined,
      );
      const mapped = toOrder(updated, offerings);
      setOrder(mapped);
      onOrderUpdated?.(mapped);
      addToast(action === 'confirm' ? 'Đã xác nhận còn hàng'
        : action === 'fulfill' ? 'Đã ghi nhận giao vợt/dịch vụ'
        : 'Đã ghi nhận số lượng trả', 'success');
    } catch (error) {
      setApiError(apiMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const collection = order?.collection;
  const linked = useJson<Booking>(order?.bookingId && order.id===id ? '/bookings/'+encodeURIComponent(order.bookingId) : null, orderRevision,true);
  useCoachSync(linked.refresh,!!order?.bookingId && !saving);
  const booking = linked.data;
  // The coach may have changed at the counter since this receipt was opened.
  const activeOrder = order?.id;
  const activeBranch = order?.branchId;
  useEffect(()=>{
    if (!booking || saving || !activeOrder || !activeBranch || activeOrder!==id) return;
    const controller=new AbortController();
    const base = isStaffOrAdmin ? branchOrdersPath(activeBranch) : '/orders/me';
    api<OrderRecord>(base+'/'+encodeURIComponent(id),'GET',undefined,controller.signal)
      .then(row=>{
        if (controller.signal.aborted || String(row.bookingId)!==booking.bookingId) return;
        const current=toOrder(row,isStaffOrAdmin?offerings:customerOfferings);
        setOrder(current);
        onOrderUpdated?.(current);
      }).catch(error=>{if(!controller.signal.aborted) setApiError(apiMessage(error));});
    return ()=>controller.abort();
  },[booking,saving,activeOrder,activeBranch,id,isStaffOrAdmin,offerings,customerOfferings]);
  const coaches = booking?.coachSessions?.filter(c=>order?.items.some(i=>i.coachReservationId===c.reservationId)) ?? [];
  const receipt = booking?.payments?.find(p=>p.orderId===order?.id);
  const method = receipt?.method && ['vnpay','zalopay','cash','bank_transfer'].includes(receipt.method)
    ? paymentChannelLabel(receipt.method) : order ? orderGatewayLabel(order) : '';

  return (
    <>
      <Modal
        open
        onClose={onClose}
        widthClass="max-w-7xl" height="tall"
        title={order ? `Chi tiết đơn ${order.code}` : `Chi tiết đơn ${orderCode(id)}`}
        description={
          order
            ? `${branchName} · Khách hàng: ${order.customerName}${isStaffOrAdmin && order.customerPhone ? ' · ' + order.customerPhone : ''}`
            : undefined
        }
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {order && order.paymentStatus === 'unpaid' && !order.collectionUnverified && role === 'Customer' && (
                <Button variant="primary" size="sm" onClick={() => navigate(`/orders/${order.id}/payment`)}>
                  Thanh toán online
                </Button>
              )}
              {order && order.paymentStatus === 'unpaid' && !order.collectionUnverified && isStaffOrAdmin && (
                <Button variant="primary" size="sm" onClick={() => navigate(`/ops/orders/${order.id}/collections?branchId=${encodeURIComponent(order.branchId)}`)}>
                  Ghi thu tại quầy
                </Button>
              )}
              {order && role === 'Customer' && canRequestCustomerServices(order) && (
                <Button
                  variant={order.paymentStatus === 'unpaid' && !order.collectionUnverified ? 'secondary' : 'primary'}
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => setCustomerRequestOpen(true)}
                >
                  Yêu cầu thêm dịch vụ
                </Button>
              )}
              {order && collection && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Printer className="w-4 h-4" />}
                  disabled={!!order?.bookingId && !booking} onClick={() => window.print()}
                >
                  In chứng từ
                </Button>
              )}
            </div>
            <Button variant="secondary" onClick={onClose}>
              Đóng
            </Button>
          </div>
        }
      >
        {loading ? (
          <div className="p-6 text-sm text-ink-secondary">Đang tải chi tiết đơn…</div>
        ) : apiError && !order ? (
          <InlineBanner tone="danger" title="Không thể mở đơn" description={apiError} />
        ) : !order ? (
          <InlineBanner tone="warning" title="Không tìm thấy đơn" description="Mã đơn không tồn tại hoặc bạn không có quyền xem." />
        ) : (
          <div className="space-y-6">
            {apiError && <InlineBanner tone="danger" title="Không thể cập nhật đơn" description={apiError} />}

            {/* Header Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <StatusBadge status={order.type} />
                {order.collectionUnverified ? (
                  <span className="text-xs font-semibold text-state-warning">Chờ xác minh khoản thu</span>
                ) : (
                  <StatusBadge status={order.paymentStatus} />
                )}
                {method && (
                  <span className="text-xs font-semibold text-ink-secondary">{method}</span>
                )}
              </div>
              {isStaffOrAdmin && order.type !== 'main' && order.paymentStatus === 'unpaid' && !order.collectionUnverified && (
                <Link className="text-brand font-semibold hover:underline" to={`/ops/orders/${order.id}/collections?branchId=${order.branchId}`}>
                  Thu tiền dịch vụ
                </Link>
              )}
              {order.bookingId && (
                <p className="text-xs text-ink-secondary num-tabular">
                  Liên kết Booking:{' '}
                  <Link
                    to={
                      isStaffOrAdmin
                        ? `/ops/bookings?detailBookingId=${encodeURIComponent(order.bookingId)}&branchId=${encodeURIComponent(order.branchId)}`
                        : `/bookings/${order.bookingId}`
                    }
                    className="text-brand font-semibold hover:underline"
                  >
                    {order.bookingCode}
                  </Link>
                </p>
              )}
            </div>

        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-secondary">
          <span>Tạo đơn · {order.createdAt}</span>
          {collection && <strong className="text-brand">{transactionCode(collection.financialTransactionId)}</strong>}
        </div>
        {order.bookingId && relatedError && <InlineBanner tone="warning" title="Chưa tải được các đơn cùng buổi chơi" description={relatedError}/>}
        <BookingCharges order={order} orders={relatedOrders} operator={isStaffOrAdmin}/>
        <Notice error={linked.error} retry={linked.refresh}/>
        {linked.loading && <p role="status">Đang tải giờ sân và HLV…</p>}
        {booking && <div className="grid items-start gap-4 lg:grid-cols-2 print:hidden">
          <OrderSchedule booking={booking} admin={isStaffOrAdmin}/>
          {!!coaches.length && <CoachItinerary booking={{...booking,coachSessions:coaches}}/>}
        </div>}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="card-surface p-4">
            <p className="text-xs text-ink-secondary">Phải thu riêng {order.code} (sau giảm)</p>
            <p className="text-xl font-bold text-ink num-tabular mt-1">{formatVND(order.totalDue)}</p>
            {order.voucherDiscount > 0 && (
              <p className="text-[11px] text-brand font-medium num-tabular mt-0.5">
                Đã giảm voucher −{formatVND(order.voucherDiscount)}
              </p>
            )}
          </div>
          <div className="card-surface p-4 bg-state-success-bg/40 border-state-success-border">
            <p className="text-xs font-medium text-state-success">Đã thu thực tế</p>
            <p className="text-xl font-bold text-state-success num-tabular mt-1">
              {order.collectionUnverified ? 'Chưa xác minh' : formatVND(order.paidAmount)}
            </p>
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
              {order.collectionUnverified ? 'Chờ xác minh' : formatVND(remainingDue)}
            </p>
          </div>
        </div>

        {/* Main 2-Col Body: Line Items + Totals/Timeline/Receipt */}
        <div className="grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,19rem)] print:block">
          {/* Left 8 Cols: Line Items & Fulfillment Actions */}
          <div className="min-w-0 space-y-6">
            <section className="card-surface overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
                <h2 className="text-base font-semibold text-ink">Chi tiết các khoản mục & Trạng thái phục vụ</h2>
                <span className="text-xs text-ink-secondary num-tabular">{order.items.length} khoản mục</span>
              </div>
              <div role="region" aria-label="Khoản mục đơn hàng" tabIndex={0}
                className="max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand print:overflow-visible">
                <table className={`w-full border-collapse text-left print:min-w-0 ${isStaffOrAdmin ? 'min-w-[48rem]' : 'min-w-[36rem]'}`}>
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                      <th className="py-3 px-4">Khoản mục</th>
                      <th className="py-3 px-4 text-center">SL</th>
                      <th className="py-3 px-4 text-right">Đơn giá</th>
                      <th className="py-3 px-4 text-right">Thành tiền</th>
                      <th className="py-3 px-4">Trạng thái phục vụ</th>
                      {isStaffOrAdmin && <th className="w-40 whitespace-nowrap py-3 px-4 text-right no-print">Xử lý tại sân</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-sm">
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            {(item.type==='sale'||item.type==='rent') && <img src={getServiceImage(item.name, item.type, item.imageUrl)} alt=""
                              className="h-9 w-9 shrink-0 rounded-md border border-line bg-white object-contain p-1"/>}
                            <div>
                              <p className="font-semibold text-ink">{item.name}</p>
                              {item.type==='court' && booking && <p className="text-xs text-ink-secondary">{booking.courtCodes.join(', ')} · {booking.slot.startTime}–{booking.slot.endTime} · {booking.courtCount} sân</p>}
                              {item.type==='coach' && coaches.filter(c=>c.reservationId===item.coachReservationId).map(c=>
                                <p key={c.reservationId} className="text-xs text-ink-secondary">{c.name} · {hour(c.startsAt)}–{hour(c.endsAt)}</p>)}
                              {item.type === 'rent' && typeof item.returnedQuantity === 'number' && (
                                <p className="text-xs text-ink-secondary num-tabular mt-0.5">
                                  Đã trả: <strong>{item.returnedQuantity}/{item.quantity}</strong> ({item.unit})
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center num-tabular">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="whitespace-nowrap py-3.5 px-4 text-right num-tabular text-ink-secondary">
                          {formatVND(item.unitPrice)}
                        </td>
                        <td className="whitespace-nowrap py-3.5 px-4 text-right font-semibold num-tabular text-ink">
                          {formatVND(item.subtotal)}
                        </td>
                        <td className="whitespace-nowrap py-3.5 px-4">
                          {lineStatus(item,booking)}
                        </td>
                        {isStaffOrAdmin && (
                          <td className="whitespace-nowrap py-3.5 px-4 text-right no-print">
                            {item.fulfillmentStatus === 'pending_confirm' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={saving}
                                onClick={() => void updateItemStatus(item.id, 'confirm')}
                              >
                                Xác nhận khả dụng
                              </Button>
                            )}
                            {item.fulfillmentStatus === 'confirmed_available' &&
                              (item.type === 'rent' || item.type === 'sale') && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={saving}
                                  onClick={() => void updateItemStatus(item.id, 'fulfill')}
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
                                  disabled={saving}
                                  onClick={() => {
                                    setReturnModalItem(item);
                                    setReturnInputQty(item.quantity - (item.returnedQuantity || 0));
                                    setReturnInputError('');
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
            {collection && <section className="card-surface p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-dashed border-line-strong pb-3">
                <div>
                  <p className="text-sm font-bold text-ink">PHIẾU CHỨNG TỪ / BIÊN LAI COURTLINE</p>
                  <p className="text-xs text-ink-secondary num-tabular">
                    {transactionCode(collection.financialTransactionId)} · Đơn {order.code} · {branchName}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Printer className="w-4 h-4" />}
                  disabled={!!order?.bookingId && !booking} onClick={() => window.print()}
                  className="no-print"
                >
                  In phiếu
                </Button>
              </div>
              {booking && <div className="text-sm space-y-1">
                <p>{order.bookingCode} · {fmtDate(booking.slot.date)} · {booking.slot.startTime}–{booking.slot.endTime}</p>
                <p>{booking.courtTypeName} · {booking.courtCount} sân · {booking.courtCodes.join(', ')}</p>
                {coaches.map(c=><p key={c.reservationId}>HLV {c.name} · {hour(c.startsAt)}–{hour(c.endsAt)} · {c.fee==null?'—':formatVND(Number(c.fee))}</p>)}
              </div>}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs num-tabular">
                <div>
                  <span className="text-ink-secondary block">Khách hàng</span>
                  <strong className="text-ink">{order.customerName}</strong>
                </div>
                <div>
                  <span className="text-ink-secondary block">Thời điểm ghi thu</span>
                  <strong className="text-ink">
                    {new Date(`${collection.recordedAt}Z`).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
                  </strong>
                </div>
                <div>
                  <span className="text-ink-secondary block">Phương thức</span>
                  <strong className="text-ink">
                    {method || 'Chưa ghi nhận'}
                  </strong>
                </div>
                <div>
                  <span className="text-ink-secondary block">Đã thu</span>
                  <strong className="text-brand">{formatNumber(order.paidAmount)} {collection.currency}</strong>
                </div>
                <div>
                  <span className="text-ink-secondary block">Thực thu ròng</span>
                  <strong className="text-brand">{formatNumber(order.paidAmount - order.refundedAmount)} {collection.currency}</strong>
                </div>
              </div>
            </section>}
          </div>

          {/* Right 4 Cols: Totals Summary + Apply Voucher + Financial Timeline */}
          <div className="min-w-0 space-y-6">
            <section className="card-surface p-5 space-y-4">
              <h2 className="text-base font-semibold text-ink">Tổng kết thanh toán</h2>
              <div className="space-y-2.5 text-sm num-tabular">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Tạm tính các khoản</span>
                  <span className="font-medium text-ink">{formatVND(order.subtotal)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ink-secondary">Voucher giảm giá</span>
                  {order.voucherDiscount > 0 ? (
                    <span className="text-state-success font-semibold">
                      −{formatVND(order.voucherDiscount)}
                    </span>
                  ) : (
                    <span className="text-ink-secondary">0 đ</span>
                  )}
                </div>
                <div className="pt-3 border-t border-line flex justify-between items-baseline">
                  <span className="font-semibold text-ink">Giá trị đơn</span>
                  <span className="text-xl font-bold text-brand">{formatVND(order.totalDue)}</span>
                </div>
              </div>
            </section>

            <section className="card-surface p-5 space-y-4">
              <h2 className="text-base font-semibold text-ink">Thông tin thu và hoàn tiền</h2>
              {collection ? <div className="space-y-2 text-sm">
                <p>Đã thu <strong>{formatVND(order.paidAmount)}</strong> · {method || 'Chưa rõ phương thức'}</p>
                <p className="text-xs text-ink-secondary">
                  {new Date(`${collection.recordedAt}Z`).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
                  {role !== 'Customer' && <> · {transactionCode(collection.financialTransactionId)}</>}
                </p>
                <p>Tổng đã hoàn <strong>{formatVND(order.refundedAmount)}</strong></p>
              </div> : <p className="text-sm text-ink-secondary">
                {order.collectionUnverified ? 'Chưa xác minh được khoản thu.' : 'Chưa ghi nhận khoản thu.'}
              </p>}
            </section>
            {role === 'Customer' && collection && <CustomerRefunds key={order.id} order={order} onRefund={amount => {
              const updated: LiveOrder = { ...order, refundedAmount: amount, collection: { ...collection, refundedAmount: amount },
                paymentStatus: amount >= order.paidAmount ? 'refunded' : 'partially_refunded' };
              setOrder(updated);
              onOrderUpdated?.(updated);
            }} />}
          </div>
        </div>
          </div>
        )}
      </Modal>

      {/* Sub-Modal: Yêu cầu dịch vụ bổ sung */}
      {order?.canRequestServices && role === 'Customer' && (
        <Modal
          open={customerRequestOpen}
          onClose={() => setCustomerRequestOpen(false)}
          title="Yêu cầu dịch vụ bổ sung"
          description={`Yêu cầu gắn với Booking ${order.bookingCode || `#${order.bookingId}`}`}
          size="md"
          footer={
            <>
              <Button variant="secondary" onClick={() => setCustomerRequestOpen(false)}>Hủy</Button>
              <Button variant="primary" loading={saving} onClick={() => void requestCustomerServices()}>
                Gửi yêu cầu ({formatVND(customerCartTotal)})
              </Button>
            </>
          }
        >
          {apiError && <InlineBanner tone="danger" title="Không thể thêm dịch vụ" description={apiError} />}
          <ServiceCategoryTabs value={detailCustomerServiceFilter} onChange={setDetailCustomerServiceFilter}/>
          {customerAvailableServices.length === 0 ? (
            <p className="text-sm text-ink-secondary">Chi nhánh hiện chưa có dịch vụ khả dụng.</p>
          ) : visibleCustomerServices.length === 0 ? (
            <p className="text-sm text-ink-secondary">Không có dịch vụ trong nhóm này.</p>
          ) : visibleCustomerServices.map(service => {
            const quantity = customerCart[service.id] || 0;
            const price = service.branchConfigs[order.branchId]?.price || service.defaultPrice;
            return (
              <div key={service.id} className="flex items-center justify-between gap-3 rounded-control border border-line p-3">
                <div className="flex min-w-0 items-center gap-3">
                  <img src={getServiceImage(service.name, service.category, service.imageUrl)} alt=""
                    className="h-14 w-14 shrink-0 rounded-lg border border-line bg-white object-contain p-1"/>
                  <div>
                    <p className="text-sm font-semibold text-ink">{service.name}</p>
                    <p className="text-xs text-ink-secondary">{formatVND(price)} / {service.unit}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Giảm số lượng ${service.name}`}
                    onClick={() => setCustomerCart(current => ({
                      ...current, [service.id]: Math.max(0, (current[service.id] || 0) - 1),
                    }))}
                    className="w-8 h-8 rounded-control border border-line"
                  >−</button>
                  <span className="w-6 text-center">{quantity}</span>
                  <button
                    type="button"
                    aria-label={`Tăng số lượng ${service.name}`}
                    disabled={quantity >= MAX_ORDER_QUANTITY}
                    onClick={() => setCustomerCart(current => ({
                    ...current, [service.id]: Math.min(MAX_ORDER_QUANTITY, (current[service.id] || 0) + 1),
                    }))}
                    className="w-8 h-8 rounded-control border border-line"
                  >+</button>
                </div>
              </div>
            );
          })}
        </Modal>
      )}

      {/* Sub-Modal: Ghi nhận hoàn trả dụng cụ thuê từng phần */}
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
                const remaining = returnModalItem.quantity - already;
                if (!Number.isInteger(returnInputQty) || returnInputQty < 1 || returnInputQty > remaining) {
                  setReturnInputError(`Nhập số nguyên từ 1 đến ${remaining}.`);
                  return;
                }
                void updateItemStatus(returnModalItem.id, 'return', already + returnInputQty);
                setReturnModalItem(null);
              }}
              loading={saving}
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
                step={1}
                value={String(returnInputQty)}
                error={returnInputError || undefined}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  setReturnInputQty(Number.isFinite(value) ? value : 0);
                  setReturnInputError('');
                }}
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
    </>
  );
};
