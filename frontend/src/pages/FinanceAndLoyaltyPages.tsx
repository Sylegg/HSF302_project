import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  Ticket,
  XCircle,
} from 'lucide-react';
import {
  applyMyVoucher,
  approveRefund, refundSources, refundOutcomes as REFUND_OUTCOME,
  branchOrderPath,
  branchPaymentStatusPath,
  confirmVnpayReturn,
  linesTotal,
  moneyApi,
  myOrderPath,
  paymentStatusPath,
  orderIdFromZaloPayTrans,
  paymentChannelLabel,
  readOnlinePayment,
  recordCollection,
  recordRefundResult,
  redeemOffer,
  rejectRefund,
  rememberOnlinePayment,
  requestRefund,
  saveOffer,
  showMoney,
  showQty,
  startOnlinePayment,
  startZaloPayPayment,
  syncMyPayment,
  voucherUnusableReason,
} from '../api/finance';
import type {
  LoyaltyView,
  OnlineProvider,
  OrderView,
  PaymentStatusView,
  RefundView,
  VoucherOfferView,
  ZaloPayConfig,
} from '../api/finance';
import { PayoutFields, validPayout, payoutLabel } from './RefundPayout';
import type { Payout, Pickup } from '../api/finance';
import { api, apiMessage, list, type Branch } from '../api/tv2';
import { branchOrdersPath, type OrderRecord } from '../api/tv1';
import { orderCode, bookingCode, orderStatusLabels as ORDER_STATUS } from '../utils/format';
import { fmtDateTime, newRequestId, STATUS_LABEL } from '../api/tv3';
import { useApp } from '../context/AppContext';
import { useBranchScope } from '../context/BranchScope';
import { useAccountSession } from '../context/foundationSessionContext';
import { formatMoneyDraft, parseMoneyDraft } from './tv2/money';
import { DataPanel, Notice, useJson, useList, useRemote, useWrite } from './tv2/Shared';
import {
  Button,
  HoldCountdown,
  InlineBanner,
  RadioCardGroup,
  SelectInput,
  StatCard,
  SwitchToggle,
  Tabs,
  TextInput,
} from '../components/ui/Primitives';
import { ConfirmModal, EmptyStateBox, Modal, SkeletonPageBlock } from '../components/ui/Overlays';

type AdminOrder = OrderRecord & { branchName: string };

async function loadAdminOrders(path: string, signal: AbortSignal) {
  const branches = await list<Branch>(path, signal);
  const groups = await Promise.all(branches.map(async branch => {
    const orders = await api<OrderRecord[]>(branchOrdersPath(branch.branchId), 'GET', undefined, signal);
    return orders.map(order => ({ ...order, branchName: branch.name }));
  }));
  return groups.flat();
}

const financeSortOptions = [
  { value: 'newest', label: 'Mới nhất' }, { value: 'oldest', label: 'Cũ nhất' },
  { value: 'amount-desc', label: 'Số tiền giảm dần' }, { value: 'amount-asc', label: 'Số tiền tăng dần' },
];

function compareFinance(sort: string, aId: string, bId: string, aAmount?: string | null, bAmount?: string | null) {
  if (sort === 'amount-desc') return Number(moneyApi(bAmount)) - Number(moneyApi(aAmount));
  if (sort === 'amount-asc') return Number(moneyApi(aAmount)) - Number(moneyApi(bAmount));
  return sort === 'oldest' ? aId.localeCompare(bId, 'vi', { numeric: true }) : bId.localeCompare(aId, 'vi', { numeric: true });
}

const financeTable = 'w-full min-w-max text-left text-sm [&_th]:px-4 [&_th]:py-3 [&_td]:px-4 [&_td]:py-3';

function orderSearchText(order?: AdminOrder) {
  return order ? [orderCode(order.id), order.customerName, order.serviceGuestName,
    order.customerPhone, order.serviceGuestPhone, order.branchName].filter(Boolean).join(' ') : '';
}

const COLLECTION_LABELS: Record<string, string> = {
  bank_transfer: 'Chuyển khoản',
  online: 'Thanh toán trực tuyến',
  vnpay: 'VNPay',
  zalopay: 'ZaloPay',
  cash: 'Tiền mặt',
};

const ITEM_KIND: Record<string, string> = {
  court_fee: 'Phí sân',
  coach_fee: 'Phí huấn luyện viên',
  rental: 'Cho thuê',
  sale: 'Dịch vụ bán',
};

const ATTEMPT_STATUS: Record<string, string> = {
  pending: 'Đang chờ cổng thanh toán',
  reconciliation: 'Chờ đối soát',
  succeeded: 'Thành công',
  failed: 'Thất bại',
};

const VNPAY_CODE: Record<string, string> = {
  '00': 'Cổng báo giao dịch thành công. Hệ thống xác nhận lại trước khi ghi có.',
  '24': 'Bạn đã hủy giao dịch trên cổng thanh toán.',
  '11': 'Giao dịch hết hạn trên cổng.',
  '51': 'Tài khoản không đủ số dư.',
};

const POINT_KIND: Record<string, string> = {
  award: 'Cộng điểm',
  redemption: 'Đổi voucher',
  refund_adjustment: 'Điều chỉnh khi hoàn tiền',
};

const VOUCHER_STATUS: Record<string, string> = {
  available: 'Có thể dùng',
  held: 'Đang giữ cho đơn',
  used: 'Đã dùng',
  expired: 'Hết hạn',
};

function usePolledJson<T>(path: string | null, shouldPoll: (data: T | undefined) => boolean) {
  const [stopped, setStopped] = useState(false);
  const polls = useRef(0);
  const remote = useJson<T>(path, undefined, true);
  const { refresh, refreshing, timing, error } = remote;
  const wantPoll = path !== null && shouldPoll(remote.data) && !stopped;

  useEffect(() => {
    polls.current = 0;
    setStopped(false);
  }, [path]);

  useEffect(() => {
    if (!wantPoll || refreshing) return;
    const timer = window.setTimeout(() => {
      polls.current += 1;
      if (polls.current >= 40) setStopped(true);
      else refresh();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [path, wantPoll, refreshing, timing, error, refresh]);

  return {
    ...remote,
    pollStopped: stopped,
    pollAgain: () => {
      polls.current = 0;
      setStopped(false);
      refresh();
    },
  };
}

function pageClass(ops: boolean) {
  return ops ? 'max-w-5xl space-y-6' : 'max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6';
}

function includesText(value: string, query: string) {
  return value.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'));
}

function ListControls({
  query, onQuery, queryLabel, filter, onFilter, filters, sort, onSort, sorts,
}: {
  query: string;
  onQuery: (value: string) => void;
  queryLabel: string;
  filter?: string;
  onFilter?: (value: string) => void;
  filters?: { value: string; label: string }[];
  sort: string;
  onSort: (value: string) => void;
  sorts: { value: string; label: string }[];
}) {
  return (
    <div className={`grid gap-3 ${filters ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
      <TextInput label={queryLabel} value={query} onChange={(event) => onQuery(event.target.value)} />
      {filters && onFilter && (
        <SelectInput label="Lọc" value={filter} onChange={(event) => onFilter(event.target.value)} options={filters} />
      )}
      <SelectInput label="Sắp xếp" value={sort} onChange={(event) => onSort(event.target.value)} options={sorts} />
    </div>
  );
}

const VOUCHER_TONE: Record<string, string> = {
  available: 'bg-state-success-bg text-state-success',
  held: 'bg-state-warning-bg text-state-warning',
  used: 'bg-surface-muted text-ink-secondary',
  expired: 'bg-state-danger-bg text-state-danger',
  requested: 'bg-state-warning-bg text-state-warning',
  approved: 'bg-state-success-bg text-state-success',
  reconciliation: 'bg-state-warning-bg text-state-warning',
  completed: 'bg-state-success-bg text-state-success',
  rejected: 'bg-state-danger-bg text-state-danger',
};

function StatusPill({ status, labels }: { status: string; labels: Record<string, string> }) {
  return (
    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${VOUCHER_TONE[status] ?? 'bg-surface-muted text-ink-secondary'}`}>
      {labels[status] ?? status}
    </span>
  );
}

function discountOf(order: OrderView) {
  if (order.voucherDiscount != null) return Number(moneyApi(order.voucherDiscount));
  const gross = linesTotal(order.items);
  const due = Number(moneyApi(order.amountDue));
  return Math.max(0, Math.round((gross - due) * 100) / 100);
}

/* =========================================================
   Thanh toán online — /orders/:id/payment
========================================================= */
export function OnlinePaymentPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const session = useAccountSession();
  const { addToast } = useApp();
  const role = session?.account?.role;
  const order = useJson<OrderView>(role === 'customer' && id ? myOrderPath(id) : null, undefined, true);
  const status = usePolledJson<PaymentStatusView>(
    role === 'customer' && id ? paymentStatusPath(id) : null,
    (row) => row?.attemptStatus === 'pending' && row.collectionStatus !== 'collected',
  );
  const loyalty = useJson<LoyaltyView>(role === 'customer' ? '/loyalty' : null);
  const offers = useList<VoucherOfferView>(role === 'customer' ? '/loyalty/voucher-offers' : null);
  const zaloConfig = useJson<ZaloPayConfig>(role === 'customer' ? '/payments/zalopay/config' : null);
  const pay = useWrite();
  const apply = useWrite();
  const [voucherId, setVoucherId] = useState('');
  const [gateway, setGateway] = useState<OnlineProvider>(() => {
    const pending = readOnlinePayment();
    return pending?.orderId === id && pending.provider === 'zalopay' ? 'zalopay' : 'vnpay';
  });
  const gatewayPicked = useRef(false);

  useEffect(() => {
    if (gatewayPicked.current) return;
    if (status.data?.onlineProvider === 'zalopay') setGateway('zalopay');
  }, [status.data?.onlineProvider]);

  if (session?.loading) return <div className={pageClass(false)}><SkeletonPageBlock /></div>;
  if (role !== 'customer') {
    return (
      <div className={pageClass(role === 'admin' || role === 'staff')}>
        <InlineBanner tone="info" title="Thanh toán online dành cho khách hàng"
          description="Nhân viên ghi nhận tiền mặt hoặc chuyển khoản tại màn thu quầy của đơn." />
      </div>
    );
  }

  const saved = readOnlinePayment();
  const pendingAttempt = status.data?.attemptStatus === 'pending';
  const cancelled = order.data?.orderStatus === 'cancelled' || status.data?.orderStatus === 'cancelled';
  const collected = status.data?.collectionStatus === 'collected' || order.data?.orderStatus === 'collected'
    || order.data?.orderStatus === 'completed';
  const amountDue = Number(moneyApi(order.data?.amountDue));
  const voucherRows = (loyalty.data?.vouchers ?? []).map((voucher) => ({
    voucher,
    reason: order.data ? voucherUnusableReason(voucher, offers.data ?? [], amountDue) : 'Chưa tải đơn',
    title: offers.data?.find((offer) => offer.voucherOfferId === voucher.voucherOfferId)?.title,
  }));
  const applicable = voucherRows.filter((row) => !row.reason);
  const blocked = voucherRows.filter((row) => row.reason);
  const selectedVoucher = applicable.some((row) => row.voucher.voucherId === voucherId) ? voucherId : '';
  const holdEnds = status.data?.holdExpiresAt ? Date.parse(status.data.holdExpiresAt) : undefined;
  const zaloEnabled = zaloConfig.data?.enabled === true;
  const payingZalo = gateway === 'zalopay';
  const methodOptions = [
    {
      value: 'vnpay',
      title: 'VNPay',
      description: 'Thanh toán qua cổng VNPay. Loại thẻ chọn trên trang của VNPay.',
      badge: 'Mặc định',
    },
    ...(!zaloConfig.loading || zaloConfig.data || zaloConfig.error ? [{
      value: 'zalopay',
      title: 'ZaloPay',
      description: zaloEnabled
        ? 'Thẻ quốc tế / ATM nội địa / Ví ZaloPay'
        : zaloConfig.error
          ? 'Không kiểm tra được cổng ZaloPay. Tạm thời chỉ thanh toán bằng VNPay.'
          : 'Cổng ZaloPay chưa được bật.',
      badge: zaloEnabled ? 'Sandbox' : 'Chưa bật',
      disabled: !zaloEnabled,
    }] : []),
  ];

  async function payWithZaloPay() {
    const same = saved?.orderId === id && saved.provider === 'zalopay' ? saved : null;
    let requestReference = '';
    if (!pendingAttempt && same && !same.attemptId) {
      requestReference = same.requestReference;
    } else {
      requestReference = newRequestId();
      rememberOnlinePayment({ orderId: id, requestReference, attemptId: '', redirectUrl: '', provider: 'zalopay' });
    }
    await pay.write(async () => {
      const started = await startZaloPayPayment(id, requestReference);
      const orderUrl = started.redirectUrl ?? '';
      rememberOnlinePayment({
        orderId: id,
        requestReference,
        attemptId: started.attemptId,
        redirectUrl: orderUrl,
        provider: 'zalopay',
      });
      if (!orderUrl) {
        status.refresh();
        addToast('ZaloPay chưa trả liên kết thanh toán. Trạng thái đơn đã được tải lại.', 'warning');
        return;
      }
      window.location.href = orderUrl;
    }, () => undefined);
  }

  async function payNow() {
    if (gateway === 'zalopay') {
      await payWithZaloPay();
      return;
    }
    const same = saved?.orderId === id && saved.provider !== 'zalopay' ? saved : null;
    let requestReference = '';
    if (!pendingAttempt && same && !same.attemptId) {
      requestReference = same.requestReference;
    } else {
      requestReference = newRequestId();
      rememberOnlinePayment({ orderId: id, requestReference, attemptId: '', redirectUrl: '', provider: 'vnpay' });
    }
    await pay.write(async () => {
      const started = await startOnlinePayment(id, requestReference);
      rememberOnlinePayment({
        orderId: id,
        requestReference,
        attemptId: started.attemptId,
        redirectUrl: started.redirectUrl ?? '',
        provider: 'vnpay',
      });
      if (!started.redirectUrl) {
        status.refresh();
        addToast('Phiên thanh toán chưa có liên kết cổng. Trạng thái đơn đã được tải lại.', 'warning');
        return;
      }
      window.location.assign(started.redirectUrl);
    }, () => undefined);
  }

  return (
    <div className={pageClass(false)}>
      <div>
        <Link to={`/orders/${id}`} className="text-xs font-semibold text-brand inline-flex items-center gap-1 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Quay lại đơn {orderCode(id)}
        </Link>
        <h1 className="text-2xl sm:text-[28px] font-bold text-ink mt-1">Thanh toán trực tuyến</h1>
        <p className="text-sm text-ink-secondary">Đơn {orderCode(id)} · VNPay là lựa chọn mặc định. Số thẻ chỉ nhập trên trang của cổng thanh toán.</p>
      </div>
      <DataPanel {...order} error={order.data ? undefined : order.error}
        refresh={() => { order.refresh(); status.refresh(); loyalty.refresh(); offers.refresh(); }}>
        {order.data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 space-y-4">
              {holdEnds && !collected && !cancelled && (
                <HoldCountdown expiresAt={holdEnds} onExpire={() => { order.refresh(); status.refresh(); }} />
              )}
              <div className="card-surface p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h2 className="text-base font-semibold">Các khoản trên đơn</h2>
                  <span className="text-xs text-ink-secondary">{ORDER_STATUS[order.data.orderStatus] ?? 'Chưa rõ trạng thái'}</span>
                </div>
                <div className="divide-y divide-line text-sm">
                  {order.data.items.filter(item => item.fulfillmentStatus !== 'cancelled').map((item) => (
                    <div key={String(item.id)} className="py-2.5 flex justify-between gap-3 num-tabular">
                      <span>{item.serviceName || ITEM_KIND[item.itemKind] || 'Dịch vụ'} × {showQty(item.quantity)}</span>
                      <span className="font-semibold">{showMoney(item.lineAmount)}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-3 border-t border-line space-y-2 text-sm num-tabular">
                  <div className="flex justify-between text-ink-secondary">
                    <span>Tạm tính</span><span>{showMoney(linesTotal(order.data.items))}</span>
                  </div>
                  {discountOf(order.data) > 0 && (
                    <div className="flex justify-between text-state-success">
                      <span>Đã giảm voucher</span><span>−{showMoney(discountOf(order.data))}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold">
                    <span>{cancelled ? 'Giá trị đơn đã hủy' : collected ? 'Giá trị đơn đã thu' : 'Cần thanh toán'}</span>
                    <span className="text-brand">{showMoney(order.data.amountDue)}</span>
                  </div>
                </div>
              </div>
              {!collected && !cancelled && !pendingAttempt && status.data?.attemptStatus !== 'reconciliation' && (
                <div className="card-surface p-6 space-y-3">
                  <h2 className="text-base font-semibold">Áp voucher</h2>
                  <p className="text-sm text-ink-secondary">Chỉ voucher còn hạn, chưa dùng, và đơn đạt mức tối thiểu mới chọn được.</p>
                  <Notice error={apply.error} />
                  {applicable.length === 0 ? (
                    <p className="text-sm text-ink-secondary">Không có voucher áp dụng được cho đơn này.</p>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                      <div className="flex-1">
                        <SelectInput label="Voucher dùng được" value={selectedVoucher} onChange={(e) => setVoucherId(e.target.value)}
                          options={[{ value: '', label: 'Chọn voucher' }, ...applicable.map((row) => ({
                            value: row.voucher.voucherId,
                            label: `${row.title ? `${row.title} · ` : ''}Giảm ${showMoney(row.voucher.discountAmount)} · hạn ${fmtDateTime(row.voucher.expiresAt)}`,
                          }))]} />
                      </div>
                      <Button loading={apply.pending} disabled={!selectedVoucher} onClick={() => {
                        void apply.write(() => applyMyVoucher(id, selectedVoucher), () => {
                          setVoucherId('');
                          order.refresh();
                          loyalty.refresh();
                          addToast('Đã áp voucher vào đơn', 'success');
                        });
                      }}>Áp dụng</Button>
                    </div>
                  )}
                  {blocked.length > 0 && (
                    <ul className="space-y-2">
                      {blocked.map((row) => (
                        <li key={row.voucher.voucherId} className="rounded-control border border-line bg-surface-muted px-3 py-2 text-sm flex flex-wrap justify-between gap-2">
                          <span>{row.title ? `${row.title} · ` : ''}Giảm {showMoney(row.voucher.discountAmount)} · #{row.voucher.voucherId}</span>
                          <span className="text-ink-secondary">{row.reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>
            <aside className="lg:col-span-5 card-surface p-6 space-y-4">
              <div className="flex items-center gap-2">
                <CreditCard className="text-brand" />
                <h2 className="text-base font-semibold">Phương thức thanh toán</h2>
              </div>
              {!collected && !cancelled && (
                <RadioCardGroup name="Cổng thanh toán" value={gateway} columns={1}
                  onChange={(value) => {
                    gatewayPicked.current = true;
                    setGateway(value === 'zalopay' ? 'zalopay' : 'vnpay');
                  }}
                  options={methodOptions} />
              )}
              {status.data && (
                <dl className="text-sm space-y-2">
                  <div className="flex justify-between gap-3"><dt className="text-ink-secondary">Thu tiền</dt>
                    <dd>{status.data.collectionStatus === 'collected' ? 'Đã ghi có' : 'Chưa ghi có'}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-ink-secondary">Lần thanh toán</dt>
                    <dd>{status.data.attemptStatus ? ATTEMPT_STATUS[status.data.attemptStatus] ?? status.data.attemptStatus : 'Chưa tạo'}</dd></div>
                  {status.data.onlineProvider && (
                    <div className="flex justify-between gap-3"><dt className="text-ink-secondary">Cổng đang mở</dt>
                      <dd>{paymentChannelLabel(status.data.onlineProvider)}</dd></div>
                  )}
                  {status.data.bookingStatus && (
                    <div className="flex justify-between gap-3"><dt className="text-ink-secondary">Booking</dt>
                      <dd>{STATUS_LABEL[status.data.bookingStatus] ?? status.data.bookingStatus}</dd></div>
                  )}
                </dl>
              )}
              <Notice error={!status.data || status.pollStopped ? status.error : undefined} retry={status.refresh} />
              <Notice error={pay.error} />
              {cancelled ? (
                <InlineBanner tone="warning" title="Đơn đã hủy" description="Đơn này đã ngừng nhận thanh toán." />
              ) : collected ? (
                <InlineBanner tone="success" title="Đơn đã được ghi có"
                  description="Bạn có thể xem khoản thu trong chi tiết đơn hàng." />
              ) : status.data?.attemptStatus === 'reconciliation' ? (
                <InlineBanner tone="warning" title="Giao dịch cần kiểm tra"
                  description="Đơn chưa ghi nhận thanh toán. Vui lòng liên hệ quầy để kiểm tra trước khi thanh toán lại." />
              ) : (
                <>
                  {pendingAttempt && (
                    <InlineBanner tone="info" title="Đang chờ kết quả"
                      description={status.pollStopped
                        ? `Đã theo dõi hơn 2 phút. Bấm kiểm tra lại hoặc tiếp tục trên ${payingZalo ? 'ZaloPay' : 'VNPay'}.`
                        : `Nếu đã đóng tab ${payingZalo ? 'ZaloPay' : 'VNPay'}, bấm Tiếp tục thanh toán để mở lại. Trang tự kiểm tra kết quả mỗi 3 giây.`} />
                  )}
                  <Button fullWidth size="lg" loading={pay.pending}
                    disabled={!status.data || (payingZalo && !zaloEnabled)}
                    onClick={() => void payNow()}>
                    {payingZalo
                      ? (pendingAttempt && status.data?.onlineProvider === 'zalopay'
                        ? 'Tiếp tục thanh toán trên ZaloPay'
                        : 'Thanh toán bằng ZaloPay')
                      : pendingAttempt
                        ? 'Tiếp tục thanh toán trên VNPay'
                        : 'Thanh toán bằng VNPay'}
                  </Button>
                  {status.pollStopped && (
                    <Button fullWidth variant="secondary" onClick={status.pollAgain}>Kiểm tra lại trạng thái</Button>
                  )}
                </>
              )}
              {(collected || cancelled) && (
                <Button fullWidth variant="secondary" onClick={() => navigate(`/orders/${id}`)}>Xem đơn</Button>
              )}
            </aside>
          </div>
        )}
      </DataPanel>
    </div>
  );
}

/* =========================================================
   VNPay trả khách về /payment/result
========================================================= */
export function PaymentResultPage() {
  const [params] = useSearchParams();
  const session = useAccountSession();
  const code = params.get('vnp_ResponseCode') ?? '';
  const txn = params.get('vnp_TxnRef') ?? '';
  const appTransId = params.get('apptransid') ?? params.get('appTransId') ?? '';
  const isVnpayReturn = Boolean(params.get('vnp_SecureHash') || params.get('vnp_ResponseCode'));
  const isZaloReturn = !isVnpayReturn && Boolean(appTransId || params.get('appid') || params.get('checksum'));
  const saved = readOnlinePayment();
  const zaloOrderId = params.get('orderId')
    || orderIdFromZaloPayTrans(appTransId)
    || (saved?.provider === 'zalopay' ? saved.orderId : '');
  const resultOrderId = isZaloReturn ? zaloOrderId : (saved?.orderId ?? '');
  const customer = session?.account?.role === 'customer';
  const status = usePolledJson<PaymentStatusView>(
    customer && resultOrderId ? paymentStatusPath(resultOrderId) : null,
    (row) => row?.attemptStatus === 'pending' && row.collectionStatus !== 'collected',
  );
  const collected = status.data?.collectionStatus === 'collected';
  const reconciled = status.data?.attemptStatus === 'reconciliation';
  const [recording, setRecording] = useState(false);
  const [checking, setChecking] = useState(false);
  const [recordNote, setRecordNote] = useState('');
  const [recorded, setRecorded] = useState(false);
  const sent = useRef(false);
  const customerRef = useRef(customer);
  const orderIdRef = useRef(saved?.orderId);
  const refreshStatus = useRef(status.refresh);
  customerRef.current = customer;
  orderIdRef.current = saved?.orderId;
  refreshStatus.current = status.refresh;

  useEffect(() => {
    if (session?.loading) return;
    const search = window.location.search;
    if (!search.includes('vnp_SecureHash') || sent.current) return;
    sent.current = true;
    let ignore = false;
    setRecording(true);
    confirmVnpayReturn(search)
      .then(async (result) => {
        if (ignore) return;
        const accepted = result.RspCode === '00' || result.RspCode === '02';
        setRecorded(accepted);
        if (result.RspCode === '97') {
          setRecordNote('Chữ ký phản hồi không khớp. Đơn chưa được ghi có từ đường dẫn này.');
        } else if (!accepted) {
          setRecordNote(result.Message || 'Chưa ghi nhận được thanh toán vào đơn.');
        }
        const orderId = orderIdRef.current;
        if (customerRef.current && orderId) await syncMyPayment(orderId).catch(() => null);
        refreshStatus.current();
      })
      .catch(() => {
        if (!ignore) setRecordNote('Không gửi được kết quả thanh toán về hệ thống.');
      })
      .finally(() => {
        if (!ignore) setRecording(false);
      });
    return () => { ignore = true; };
  }, [session?.loading]);

  useEffect(() => {
    if (session?.loading || !isZaloReturn || !customer || !zaloOrderId) return;
    let ignore = false;
    const timers: number[] = [];
    setRecording(true);
    const pull = async (attempt: number) => {
      try {
        const row = await syncMyPayment(zaloOrderId);
        if (ignore) return;
        refreshStatus.current();
        const settled = row.collectionStatus === 'collected'
          || row.attemptStatus === 'failed'
          || row.attemptStatus === 'succeeded'
          || row.orderStatus === 'cancelled';
        if (!settled && attempt < 3) {
          timers.push(window.setTimeout(() => { void pull(attempt + 1); }, 3000));
          return;
        }
      } catch {
        if (ignore) return;
        if (attempt < 3) {
          timers.push(window.setTimeout(() => { void pull(attempt + 1); }, 3000));
          return;
        }
        setRecordNote('Chưa đồng bộ được trạng thái thanh toán từ ZaloPay.');
      }
      if (!ignore) setRecording(false);
    };
    void pull(1);
    return () => {
      ignore = true;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [session?.loading, isZaloReturn, customer, zaloOrderId]);

  async function recheckZalo() {
    if (!zaloOrderId || checking) return;
    setChecking(true);
    setRecordNote('');
    try {
      await syncMyPayment(zaloOrderId);
      status.refresh();
    } catch (error) {
      setRecordNote(apiMessage(error));
    } finally {
      setChecking(false);
    }
  }

  if (session?.loading) return <div className={pageClass(false)}><SkeletonPageBlock /></div>;

  const zaloPaid = collected || status.data?.attemptStatus === 'succeeded';
  const zaloCancelled = status.data?.orderStatus === 'cancelled';
  const zaloFailed = zaloCancelled || status.data?.attemptStatus === 'failed';
  const zaloTitle = zaloPaid
    ? 'Thanh toán thành công'
    : zaloFailed
      ? (zaloCancelled ? 'Đã hủy' : 'Thanh toán thất bại')
      : 'Đang chờ xác nhận';

  const gatewayNote = recording
    ? 'Đang ghi nhận thanh toán vào đơn…'
    : recordNote
      ? recordNote
      : collected
        ? 'Đơn đã được ghi có. Mở đơn để xem trạng thái đã thanh toán.'
        : reconciled
          ? 'Cổng báo thành công nhưng đơn chưa được ghi có. Khoản này đang chờ đối soát.'
          : (VNPAY_CODE[code] ?? 'Cổng đã trả khách về. Số tiền chỉ được ghi có khi hệ thống xác nhận khớp đơn.');

  return (
    <div className={pageClass(false)}>
      <h1 className="text-2xl font-bold">Kết quả thanh toán</h1>
      {!session?.account && (
        <InlineBanner tone="warning" title="Cần đăng nhập để xem đơn"
          description="Phiên trình duyệt không còn. Đăng nhập lại bằng đúng tài khoản đã thanh toán, rồi mở đơn để kiểm tra." />
      )}
      {session?.account && session.account.role !== 'customer' && (
        <InlineBanner tone="info" title="Tài khoản này không phải khách hàng"
          description="Kết quả ghi có nằm trên đơn của khách đã thanh toán." />
      )}
      {isZaloReturn ? (
        <>
          {appTransId && <p className="text-sm text-ink-secondary num-tabular">Mã giao dịch ZaloPay: {appTransId}</p>}
          {recordNote && <InlineBanner tone="warning" title="Chưa đồng bộ được" description={recordNote} />}
          {customer && !zaloOrderId && (
            <EmptyStateBox title="Không đọc được đơn từ đường dẫn ZaloPay"
              description="Mở danh sách đơn để kiểm tra đơn vừa thanh toán."
              actionLabel="Đơn hàng của tôi" onAction={() => { window.location.assign('/orders'); }} />
          )}
          {customer && zaloOrderId && (
            <DataPanel {...status}>
              <section className="card-surface p-6 space-y-4">
                {zaloPaid ? <CheckCircle2 className="text-state-success" /> : zaloFailed
                  ? <XCircle className="text-state-danger" /> : <RefreshCw className="text-brand" />}
                <h2 className="text-xl font-semibold">{status.data || !recording ? zaloTitle : 'Đang chờ xác nhận'}</h2>
                <p className="text-sm text-ink-secondary">Đơn {orderCode(zaloOrderId)} · ZaloPay
                  {status.data?.bookingStatus ? ` · Booking ${STATUS_LABEL[status.data.bookingStatus] ?? status.data.bookingStatus}` : ''}
                </p>
                {!zaloPaid && !zaloFailed && (
                  <p className="text-sm text-ink-secondary">
                    {recording ? 'Đang hỏi lại trạng thái thực tế của đơn, cách nhau vài giây.' : 'Khoản thu chưa được ghi có.'}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {zaloPaid && (
                    <>
                      <Link to={`/orders/${zaloOrderId}`} className="inline-flex"><Button>Xem chi tiết đơn</Button></Link>
                      {status.data?.bookingStatus && (
                        <Link to="/bookings" className="inline-flex"><Button variant="secondary">Lịch đặt sân</Button></Link>
                      )}
                    </>
                  )}
                  {!zaloPaid && !zaloFailed && (
                    <Button variant="secondary" loading={checking || recording} onClick={() => void recheckZalo()}>
                      Kiểm tra lại trạng thái
                    </Button>
                  )}
                  {zaloFailed && (
                    <Link to={`/orders/${zaloOrderId}/payment`} className="inline-flex">
                      <Button>Thử thanh toán lại</Button>
                    </Link>
                  )}
                  {!zaloPaid && (
                    <Link to={`/orders/${zaloOrderId}`} className="inline-flex">
                      <Button variant="secondary">Xem chi tiết đơn</Button>
                    </Link>
                  )}
                </div>
              </section>
            </DataPanel>
          )}
        </>
      ) : (
        <>
          {code && (
            <InlineBanner
              tone={collected ? 'success' : recordNote ? 'warning' : code === '00' ? 'info' : 'warning'}
              title={`Mã cổng ${code}`}
              description={gatewayNote} />
          )}
          {txn && <p className="text-sm text-ink-secondary num-tabular">Mã giao dịch cổng: {txn}</p>}
          {customer && !saved && (
            <EmptyStateBox title="Không còn phiên thanh toán trên trình duyệt này"
              description={recorded
                ? 'Kết quả đã gửi về hệ thống. Mở danh sách đơn để xem đơn đã ghi có.'
                : 'Mở danh sách đơn để xem đơn đã được ghi có hay vẫn đang chờ.'}
              actionLabel="Đơn hàng của tôi" onAction={() => { window.location.assign('/orders'); }} />
          )}
          {saved && session?.account?.role === 'customer' && (
            <DataPanel {...status}>
              {status.data && (
                <section className="card-surface p-6 space-y-4">
                  {collected ? <CheckCircle2 className="text-state-success" /> : status.data.attemptStatus === 'failed'
                    ? <XCircle className="text-state-danger" /> : <RefreshCw className="text-brand" />}
                  <h2 className="text-xl font-semibold">
                    {collected ? 'Đã ghi có cho đơn' : ATTEMPT_STATUS[status.data.attemptStatus ?? ''] ?? 'Đang cập nhật'}
                  </h2>
                  <p className="text-sm text-ink-secondary">Đơn {orderCode(saved.orderId)}
                    {status.data.bookingStatus ? ` · Booking ${STATUS_LABEL[status.data.bookingStatus] ?? status.data.bookingStatus}` : ''}
                    {status.data.onlineProvider ? ` · ${paymentChannelLabel(status.data.onlineProvider)}` : ''}
                  </p>
                  {status.data.attemptStatus === 'pending' && (
                    <p className="text-sm text-ink-secondary">
                      {status.pollStopped ? 'Đã theo dõi hơn 2 phút.' : 'Đang hỏi lại máy chủ mỗi 3 giây.'}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/orders/${saved.orderId}`} className="inline-flex"><Button>Xem đơn</Button></Link>
                    {status.data.attemptStatus === 'pending' && (
                      <Link to={`/orders/${saved.orderId}/payment`} className="inline-flex">
                        <Button variant="secondary">Quay lại thanh toán</Button>
                      </Link>
                    )}
                    {status.pollStopped && <Button variant="secondary" onClick={status.pollAgain}>Kiểm tra lại</Button>}
                  </div>
                </section>
              )}
            </DataPanel>
          )}
        </>
      )}
    </div>
  );
}

/* =========================================================
   Thu tại quầy — /ops/orders/:id/collections
========================================================= */
export function OnsiteCollectionPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const scope = useBranchScope();
  const branchId = params.get('branchId') || scope.branchId;
  const { addToast } = useApp();
  const order = useJson<OrderView>(branchId && id ? branchOrderPath(branchId, id) : null);
  const status = useJson<PaymentStatusView>(branchId && id ? branchPaymentStatusPath(branchId, id) : null);
  const save = useWrite();
  const reference = useRef(newRequestId());
  const [channel, setChannel] = useState<'cash' | 'bank_transfer'>('cash');
  const [amount, setAmount] = useState('');
  const [evidence, setEvidence] = useState('');
  const [seeded, setSeeded] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [done, setDone] = useState<PaymentStatusView | null>(null);
  const cancelled = order.data?.orderStatus === 'cancelled' || status.data?.orderStatus === 'cancelled';

  useEffect(() => {
    if (!order.data || seeded === String(order.data.id)) return;
    setAmount(formatMoneyDraft(moneyApi(order.data.amountDue)));
    setSeeded(String(order.data.id));
  }, [order.data, seeded]);

  const parsed = parseMoneyDraft(amount, false);
  const due = order.data ? moneyApi(order.data.amountDue) : '';
  const matches = 'amount' in parsed && parsed.amount === due;

  function submit() {
    if (!('amount' in parsed) || !branchId) return;
    const observedAmount = parsed.amount;
    if (!observedAmount || (channel === 'bank_transfer' && !evidence.trim())) return;
    const proof = evidence.trim();
    void save.write(async () => {
      const view = await recordCollection(branchId, id, {
        requestReference: reference.current,
        channel,
        observedAmount,
        currency: 'VND',
        ...(proof ? { evidenceRef: proof } : {}),
      });
      setDone(view);
      status.refresh();
      order.refresh();
      addToast(view.collectionStatus === 'collected' ? 'Đã ghi thu và ghi có cho đơn' : 'Số tiền chưa khớp. Hãy kiểm tra lại chứng từ.',
        view.collectionStatus === 'collected' ? 'success' : 'warning');
    }, () => undefined);
  }

  return (
    <div className={pageClass(true)}>
      <div>
        <Link to={`/ops/orders/${id}?branchId=${encodeURIComponent(branchId)}`}
          className="text-xs font-semibold text-brand inline-flex items-center gap-1 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Quay lại đơn {orderCode(id)}
        </Link>
        <h1 className="text-2xl font-semibold mt-1">Ghi thu tại sân</h1>
        <p className="text-sm text-ink-secondary">Đơn chỉ được ghi nhận thanh toán khi số tiền khớp.</p>
      </div>
      {!branchId && <InlineBanner tone="warning" title="Chưa có chi nhánh" description="Chọn chi nhánh đang vận hành rồi mở lại đơn." />}
      <Notice error={save.error} />
      <DataPanel {...order} refresh={() => { order.refresh(); status.refresh(); }}>
        {order.data && <section className="card-surface p-5 max-w-2xl space-y-2 text-sm">
        <h2 className="font-semibold text-base">{orderCode(order.data.id)} · {scope.nameOf(String(order.data.branchId))}</h2>
        <p>Khách hàng · <strong>{order.data.customerName || order.data.serviceGuestName || 'Chưa có tên khách'}</strong>
          {order.data.customerPhone && ` · ${order.data.customerPhone}`}</p>
        {order.data.bookingId && <p>Mã đặt sân · {bookingCode(order.data.bookingId)}</p>}
        {order.data.items.filter(item => item.fulfillmentStatus !== 'cancelled').map(item => <div className="flex justify-between gap-3" key={item.id}>
          <span>{item.serviceName || ITEM_KIND[item.itemKind] || 'Dịch vụ'} × {showQty(item.quantity)}</span>
          <span>{showMoney(item.lineAmount)}</span>
        </div>)}
        {discountOf(order.data) > 0 && <p>Giảm voucher · −{showMoney(discountOf(order.data))}</p>}
        <p className="font-semibold">Tổng tiền · {showMoney(order.data.amountDue)}</p>
      </section>}
      {order.data && done && (
          <section className="card-surface p-6 space-y-3">
            <InlineBanner tone={done.collectionStatus === 'collected' ? 'success' : 'warning'}
              title={done.collectionStatus === 'collected' ? 'Đã ghi có cho đơn' : 'Đã lưu chứng từ, chưa ghi có'}
              description={done.collectionStatus === 'collected'
                ? (order.data.bookingId && status.data?.bookingStatus === 'confirmed'
                    ? 'Booking đủ điều kiện có thể check-in.'
                    : 'Đã ghi nhận khoản thu. Bạn có thể in biên lai.')
                : 'Đơn chưa ghi nhận khoản thu. Hãy kiểm tra chứng từ với quản lý trước khi thu thêm.'} />
            <p className="text-sm num-tabular">Mã yêu cầu {reference.current}</p>
            <Button variant="secondary" onClick={() => window.print()}>In biên lai</Button>
          </section>
        )}
        {order.data && !done && (order.data.collection || status.data?.collectionStatus === 'collected') && (
          <InlineBanner tone="success" title="Đơn đã có khoản thu"
            description={`Đã thu ${showMoney(order.data.collection?.collectedAmount ?? order.data.amountDue)}. ` +
              (COLLECTION_LABELS[order.data.collection?.channel ?? ''] ?? '')} />
        )}
        {cancelled && !done && <InlineBanner tone="warning" title="Đơn đã hủy" description="Đơn này đã ngừng nhận thanh toán." />}
        {order.data && !done && !cancelled && !order.data.collection && status.data?.collectionStatus !== 'collected' && (
          <section className="card-surface p-6 space-y-4 max-w-2xl">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-control bg-canvas border border-line">
                <span className="text-ink-secondary block text-xs">Phải thu</span>
                <strong className="num-tabular">{showMoney(order.data.amountDue)}</strong>
              </div>
              <div className="p-3 rounded-control bg-canvas border border-line">
                <span className="text-ink-secondary block text-xs">Trạng thái đơn</span>
                <strong>{ORDER_STATUS[order.data.orderStatus] ?? 'Chưa rõ trạng thái'}</strong>
              </div>
            </div>
            <SelectInput label="Hình thức" value={channel} onChange={(e) => {
              reference.current = newRequestId();
              setChannel(e.target.value === 'bank_transfer' ? 'bank_transfer' : 'cash');
            }} options={[
              { value: 'cash', label: 'Tiền mặt' },
              { value: 'bank_transfer', label: 'Chuyển khoản' },
            ]} />
            <TextInput label="Số tiền thực nhận" value={amount} required
              hint={matches ? 'Khớp số phải thu, sẽ ghi có ngay.' : 'error' in parsed ? undefined : 'Số tiền chưa khớp. Hệ thống chỉ lưu chứng từ.'}
              error={'error' in parsed ? parsed.error : undefined}
              onChange={(e) => { reference.current = newRequestId(); setAmount(e.target.value); }} />
            <TextInput label={channel === 'bank_transfer' ? 'Mã chứng từ chuyển khoản' : 'Mã chứng từ (nếu có)'}
              required={channel === 'bank_transfer'} value={evidence} maxLength={500}
              hint="Với chuyển khoản, mã này là căn cứ đối soát. Hệ thống không lưu file ảnh."
              onChange={(e) => { reference.current = newRequestId(); setEvidence(e.target.value); }} />
            {status.data?.bookingStatus && (
              <p className="text-sm text-ink-secondary">Booking: {STATUS_LABEL[status.data.bookingStatus] ?? status.data.bookingStatus}. Chỉ booking đã xác nhận hoặc đã check-in, thanh toán tại sân, mới thu tại quầy.</p>
            )}
            <div className="flex justify-end">
              <Button size="lg" disabled={'error' in parsed || (channel === 'bank_transfer' && !evidence.trim())}
                onClick={() => setConfirmOpen(true)}>
                Ghi nhận {showMoney('amount' in parsed ? parsed.amount : due)}
              </Button>
            </div>
          </section>
        )}
      </DataPanel>
      <ConfirmModal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Xác nhận khoản thu"
        description={`Ghi nhận ${'amount' in parsed ? showMoney(parsed.amount) : amount} bằng ${channel === 'cash' ? 'tiền mặt' : 'chuyển khoản'} cho đơn ${orderCode(id)}.`}
        consequenceNote={matches ? 'Số tiền khớp nên đơn được ghi có.' : 'Số tiền chưa khớp. Hệ thống chỉ lưu chứng từ và giữ đơn ở trạng thái chờ thu.'}
        confirmLabel="Xác nhận đã thu" onConfirm={submit} />
    </div>
  );
}

/* =========================================================
   Quản lý hoàn tiền và ưu đãi
========================================================= */
function FinanceHeader({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <header className="border-b-2 border-brand pb-4 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold text-ink">{title}</h1>
      <p className="mt-1 text-sm text-ink-secondary">{description}</p></div>
    {action}
  </header>;
}

export function AdminRefundsPage() {
  const rows = useList<RefundView>('/admin/refunds');
  const orders = useRemote('/admin/branches', loadAdminOrders);
  const byOrder = new Map(orders.data?.map(order => [String(order.id), order]));
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [tab, setTab] = useState('all');
  const [create, setCreate] = useState(false);
  const [selected, setSelected] = useState<RefundView>();
  const current = selected;
  const visible = (rows.data ?? []).filter(row => (tab === 'all' || row.outcome === tab) &&
    includesText(`${row.refundId} ${row.reason ?? ""} ${refundSources[row.source ?? ""] ?? ""} ${row.orderId ? orderCode(row.orderId) : ''} ${orderSearchText(byOrder.get(row.orderId ?? ''))}`, query))
    .sort((a, b) => compareFinance(sort, a.refundId, b.refundId, a.requestedAmount, b.requestedAmount));
  const refresh = () => { rows.refresh(); orders.refresh(); };

  return <div className="space-y-5">
    <FinanceHeader title="Quản lý hoàn tiền" description="Chọn yêu cầu để duyệt hoặc xác nhận đã trả tiền."
      action={<Button onClick={() => setCreate(true)}>Tạo yêu cầu hoàn</Button>} />
    <Tabs activeId={tab} onChange={setTab} tabs={[
      { id: 'all', label: 'Tất cả', count: rows.data?.length },
      ...Object.entries(REFUND_OUTCOME).map(([id, label]) => ({ id, label,
        count: rows.data?.filter(row => row.outcome === id).length })),
    ]} />
    <ListControls query={query} onQuery={setQuery} queryLabel="Tìm yêu cầu theo mã đơn, tên, SĐT hoặc chi nhánh"
      sort={sort} onSort={setSort} sorts={financeSortOptions} />
    <Notice error={orders.error} retry={orders.refresh} />
    <DataPanel {...rows}>
      {visible.length ? <div className="card-surface overflow-x-auto">
        <table className={financeTable + " admin-money-table"}>
          <thead className="bg-surface-muted text-ink-secondary"><tr><th>Khách hàng</th><th>Ngày yêu cầu</th><th>Số tiền hoàn</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
          <tbody className="divide-y divide-line">{visible.map(row => {
            const order = byOrder.get(row.orderId ?? '');
            return <tr key={row.refundId}>
              <td><strong>{order?.customerName || order?.serviceGuestName || (order ? 'Khách tại sân' : 'Chưa có tên')}</strong>
                <p className="text-xs text-ink-secondary">{order?.branchName} {row.orderId && orderCode(row.orderId)}</p>
              </td>
              <td>{fmtDateTime(row.requestedAt)}</td>
              <td className="num-tabular"><span className="md:hidden text-ink-secondary font-normal">Số tiền hoàn </span>{showMoney(row.completedAmount ?? row.requestedAmount)}
                <p className="text-xs text-ink-secondary">{payoutLabel(row)}</p></td>
              <td><StatusPill status={row.outcome} labels={REFUND_OUTCOME} /></td>
              <td className="text-right"><Button size="sm" variant="secondary" onClick={() => setSelected(row)}>Chi tiết</Button></td>
            </tr>;
          })}</tbody>
        </table>
      </div> : <EmptyStateBox title="Không có yêu cầu phù hợp" description="Đổi bộ lọc hoặc tạo yêu cầu từ một đơn đã thu." />}
    </DataPanel>
    {create && <CreateRefundModal orders={orders} refunds={rows} close={() => setCreate(false)}
      onCreated={row => { setCreate(false); setTab('all'); setQuery(''); setSelected(row); refresh(); }} />}
    {current && <RefundDetail key={current.refundId} row={current} order={byOrder.get(current.orderId ?? '')}
      close={() => setSelected(undefined)} onChanged={row => { setSelected(row); refresh(); }} />}
  </div>;
}

function CreateRefundModal({ orders, refunds, close, onCreated }: {
  orders: ReturnType<typeof useRemote<AdminOrder[]>>;
  refunds: ReturnType<typeof useList<RefundView>>;
  close: () => void; onCreated: (row: RefundView) => void;
}) {
  const action = useWrite();
  const [query, setQuery] = useState('');
  const [branch, setBranch] = useState('');
  const [orderId, setOrderId] = useState('');
  const [reason, setReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [payout, setPayout] = useState<Payout>({method:'cash'});
  const [partial, setPartial] = useState(false);
  const [amount, setAmount] = useState('');
  const reserved = new Map<string, number>();
  for (const row of refunds.data ?? []) {
    if (!row.orderId || row.outcome === 'rejected' || row.outcome === 'completed') continue;
    reserved.set(row.orderId, (reserved.get(row.orderId) ?? 0) + Number(row.requestedAmount ?? 0));
  }
  const candidates = (orders.data ?? []).flatMap(order => {
    if (!order.collection) return [];
    const remaining = Math.max(0, Math.round((Number(order.collection.collectedAmount) -
      Number(order.collection.refundedAmount) - (reserved.get(String(order.id)) ?? 0)) * 100) / 100);
    return remaining > 0 ? [{ order, remaining }] : [];
  });
  const selected = candidates.find(row => String(row.order.id) === orderId);
  const branches = new Map(orders.data?.map(order => [String(order.branchId), order.branchName]));
  const visible = candidates.filter(({ order }) => (!branch || String(order.branchId) === branch) &&
    includesText(orderSearchText(order), query));
  const parsed = partial && amount ? parseMoneyDraft(amount, false) : null;
  const value = parsed && 'amount' in parsed ? parsed.amount : undefined;
  const ready = refunds.data !== undefined && !refunds.error && !refunds.loading && !orders.loading && !orders.error;
  const reasonText = reason === 'other' ? customReason.trim() : reason;
  const valid = ready && selected && validPayout(payout) && reasonText && (!partial || Boolean(value && Number(value) <= selected.remaining));
  return <Modal open onClose={() => { if (!action.pending) close(); }} title="Tạo yêu cầu hoàn tiền" size="lg"
    footer={<><Button variant="secondary" disabled={action.pending} onClick={close}>Hủy</Button>
      <Button loading={action.pending} disabled={!valid} onClick={() => {
        if (!valid || !selected) return;
        void action.write(async () => onCreated(await requestRefund(String(selected.order.id), reasonText, partial ? value : undefined, payout)), () => {});
      }}>Tạo yêu cầu hoàn</Button></>}>
    {!selected && <DataPanel {...orders}>
      <div className="grid sm:grid-cols-2 gap-3">
        <TextInput label="Tìm đơn đã thu" placeholder="Mã đơn, tên khách hoặc SĐT" value={query} onChange={event => setQuery(event.target.value)} />
        <SelectInput label="Chi nhánh" value={branch} onChange={event => { setBranch(event.target.value); setOrderId(''); }}
          options={[{ value: '', label: 'Tất cả chi nhánh' }, ...Array.from(branches, ([value, label]) => ({ value, label }))]} />
      </div>
      <div className="flex justify-between gap-2 mt-3 px-3 pb-2 text-xs font-semibold text-ink-secondary">
        <span>Đơn đã thu</span><span>Còn có thể hoàn</span>
      </div>
      <div className="max-h-56 overflow-y-auto rounded-control border border-line divide-y divide-line">
        {visible.length ? visible.map(({ order, remaining }) => <label key={order.id}
          className={`flex items-start gap-3 p-3 cursor-pointer ${orderId === String(order.id) ? 'bg-brand-soft' : 'hover:bg-surface-muted'}`}>
          <input className="mt-1 accent-brand" type="radio" name="refund-order" checked={orderId === String(order.id)}
            onChange={() => { setOrderId(String(order.id)); setPartial(false); setAmount(''); setPayout({method:'cash'}); setReason(''); setCustomReason(''); }} />
          <span className="min-w-0 flex-1 text-sm"><strong>{orderCode(order.id)} · {order.customerName || order.serviceGuestName || 'Chưa có tên'}</strong>
            <span className="block text-xs text-ink-secondary">{order.branchName}</span></span>
          <span className="text-sm font-semibold num-tabular shrink-0">{showMoney(remaining)}</span>
        </label>) : <p className="p-3 text-sm text-ink-secondary">Không có đơn đủ điều kiện trong danh sách này.</p>}
      </div>
    </DataPanel>}
    <Notice error={refunds.error} retry={refunds.refresh} />
    {selected && <>
      <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-surface-muted p-3 text-sm">
        <div><strong>{selected.order.customerName || selected.order.serviceGuestName || 'Khách tại sân'} · {showMoney(selected.remaining)}</strong>
          <p>{selected.order.branchName} · {orderCode(selected.order.id)}</p>
        </div>
        <Button variant="secondary" size="sm" disabled={action.pending} onClick={()=>{action.reset(); setOrderId('');}}>Đổi đơn</Button>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <SelectInput label="Lý do hoàn" value={reason} onChange={event => setReason(event.target.value)} options={[
          { value: '', label: 'Chọn lý do' },
          ...['Hủy lượt đặt đủ điều kiện hoàn', 'Thu trùng hoặc thu thừa', 'Dịch vụ không được cung cấp', 'Điều chỉnh theo đối soát'].map(label => ({ value: label, label })),
          { value: 'other', label: 'Lý do khác' },
        ]} />
        <SelectInput label="Số tiền hoàn" value={partial ? 'partial' : 'full'} onChange={event => setPartial(event.target.value === 'partial')}
          options={[{ value: 'full', label: `Hoàn hết · ${showMoney(selected.remaining)}` }, { value: 'partial', label: 'Hoàn một phần' }]} />
      </div>
      {reason === 'other' && <TextInput label="Nội dung lý do" required maxLength={500}
        value={customReason} onChange={event => setCustomReason(event.target.value)} />}
      {partial && <TextInput label="Số tiền hoàn một phần" inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value)}
        error={parsed && 'error' in parsed ? parsed.error : Number(value) > selected.remaining ? 'Vượt số tiền có thể hoàn.' : undefined} />}
      <PayoutFields orderId={String(selected.order.id)} value={payout} onChange={setPayout}/>
    </>}
    <Notice error={action.error} />
  </Modal>;
}

function RefundDetail({ row, order, close, onChanged }: {
  row: RefundView; order?: AdminOrder; close: () => void; onChanged: (row: RefundView) => void;
}) {
  const action = useWrite();
  const [mode, setMode] = useState<'reject' | 'convert'>();
  const [destination, setDestination] = useState<Payout>({method:'cash'});
  const [confirmed, setConfirmed] = useState(false);
  const [reference, setReference] = useState('');
  const [proof, setProof] = useState('');
  const requested = row.outcome === 'requested';
  const active = requested || row.outcome === 'approved' || row.outcome === 'reconciliation';
  const zalo = order?.collection?.channel === 'zalopay' && row.payout?.method === 'legacy_gateway';
  const legacy = row.payout?.method === 'legacy_gateway' && !zalo;
  const transfer = row.payout?.method === 'transfer';
  const recipient = useJson<Payout>(transfer && active ? `/admin/refunds/${row.refundId}/recipient` : null, row.outcome);
  const pickup = useJson<Pickup>(row.orderId && row.payout?.method === 'cash' ? `/orders/${row.orderId}/refund-pickup` : null);
  const canVerify = Boolean(order?.collection?.channel && row.payout?.method);
  const canPay = (legacy || zalo || row.outcome !== 'reconciliation') && (!transfer || !!recipient.data);
  const convertible = legacy && row.outcome === 'reconciliation' && !!row.orderId;
  const conversionReady = convertible && confirmed && reference.trim().length >= 4 && validPayout(destination);
  const cash = row.payout?.method === 'cash';
  const paying = row.outcome === 'approved' && (cash || transfer);
  const customer = order?.customerName || order?.serviceGuestName || 'Khách tại sân';
  const phone = order?.customerPhone || order?.serviceGuestPhone;
  const ready = canVerify && !action.pending && (mode === 'reject' ? !!proof.trim()
    : mode === 'convert' ? conversionReady
    : canPay && (requested || legacy || zalo || (paying && (cash || proof.trim().length >= 3))));
  const label = mode === 'reject' ? 'Xác nhận từ chối' : mode === 'convert' ? 'Chuyển sang thủ công'
    : zalo ? 'Hoàn qua ZaloPay' : legacy ? 'Kiểm tra VNPay' : requested ? 'Duyệt yêu cầu' : 'Xác nhận đã trả tiền';

  function resetForm() {
    setMode(undefined);
    setProof('');
    setReference('');
    setConfirmed(false);
    setDestination({method:'cash'});
    action.reset();
  }

  function run() {
    if (!ready) return;
    void action.write(async () => {
      const updated = mode === 'convert'
        ? await api<RefundView>(`/admin/refunds/${row.refundId}/convert-manual`, 'POST', {
            payout: destination, reference: reference.trim(), confirmedClosedUnpaid: confirmed,
          })
        : mode === 'reject' ? await rejectRefund(row.refundId, proof.trim())
        : zalo ? await recordRefundResult(row.refundId, undefined)
        : requested ? await approveRefund(row.refundId)
        : await recordRefundResult(row.refundId, legacy ? undefined : cash ? { cashPaid: true } : { evidenceRef: proof.trim() });
      onChanged(updated);
    }, resetForm);
  }

  return <Modal open onClose={() => { if (!action.pending) close(); }} size="md"
    title={mode === 'convert' ? 'Chuyển sang hoàn thủ công' : mode === 'reject' ? 'Từ chối hoàn tiền' : 'Hoàn tiền'}
    footer={<div className="flex flex-wrap justify-end gap-2 min-w-0">
      <Button variant="secondary" disabled={action.pending} onClick={mode ? resetForm : close}>{mode ? 'Quay lại' : 'Đóng'}</Button>
      {active && canVerify && <>
        {!mode && requested && (!legacy || zalo) && <Button variant="secondary" disabled={action.pending}
          onClick={() => { resetForm(); setMode('reject'); }}>Từ chối</Button>}
        <Button variant={mode === 'reject' ? 'danger' : 'primary'} disabled={!ready} loading={action.pending}
          onClick={run}>{label}</Button>
      </>}
    </div>}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong className="text-2xl num-tabular">{showMoney(row.completedAmount ?? row.requestedAmount)}</strong>
      <StatusPill status={row.outcome} labels={REFUND_OUTCOME} />
    </div>
    <div className="space-y-1 text-sm break-words">
      <p className="font-semibold text-base">{order ? customer : 'Thông tin khách hàng'}{phone && ` · ${phone}`}</p>
      {order && <p className="text-ink-secondary">{order.branchName} · <Link className="text-brand hover:underline"
        to={`/ops/orders/${order.id}?branchId=${encodeURIComponent(order.branchId)}`}>{orderCode(order.id)}</Link></p>}
      {row.reason && <p>Lý do · {row.reason}</p>}
      {row.payout?.rejectionReason && <p>Lý do từ chối · {row.payout.rejectionReason}</p>}
    </div>
    {active && !canVerify && <p role="status">Đang kiểm tra khoản thu. Nếu chưa thấy thông tin đơn, hãy tải lại trang.</p>}
    {mode === 'convert' && row.orderId && <div className="space-y-3">
      <p className="text-sm">Chỉ chuyển khi VNPay xác nhận lệnh cũ đã kết thúc và khách chưa nhận tiền.</p>
      <TextInput label="Mã xác nhận của VNPay" placeholder="Mã hỗ trợ hoặc biên bản, ít nhất 4 ký tự"
        required maxLength={160} value={reference} onChange={e=>setReference(e.target.value)}/>
      <PayoutFields orderId={row.orderId} value={destination} onChange={setDestination}/>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1 accent-brand" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
        Tôi đã kiểm tra và xác nhận VNPay sẽ không trả tiền cho giao dịch này.
      </label>
    </div>}
    {mode === 'reject' && <TextInput label="Lý do từ chối gửi cho khách" required maxLength={500}
      value={proof} onChange={e=>setProof(e.target.value)} />}
    {!mode && active && zalo && <div className="rounded-lg bg-surface-muted p-4 space-y-2 text-sm" role="status">
      <p className="font-semibold">Hoàn về ZaloPay</p>
      <p>{row.notice ?? 'Tiền trả về ví hoặc thẻ khách đã dùng khi thanh toán. Nếu ZaloPay chưa xác nhận, bấm xác nhận vẫn ghi nhận hoàn tiền trên hệ thống.'}</p>
    </div>}
    {!mode && active && legacy && <div className="rounded-lg bg-surface-muted p-4 space-y-2 text-sm" role="status">
      <p className="font-semibold">Chưa rõ VNPay đã trả tiền hay chưa</p>
      <p>{row.notice ? 'Chưa xác minh được kết quả. Hãy liên hệ VNPay để kiểm tra trước khi trả tiền.' :
        'Kiểm tra giao dịch cũ trước để tránh trả tiền hai lần.'}</p>
      {convertible && canVerify && <button type="button" disabled={action.pending} className="text-brand font-semibold underline"
        onClick={() => { resetForm(); setMode('convert'); }}>Chuyển sang hoàn thủ công</button>}
    </div>}
    {!mode && !legacy && !zalo && <div className="rounded-lg bg-surface-muted p-3 space-y-2 text-sm">
      <p className="font-semibold">{recipient.data ? 'Chuyển khoản' : payoutLabel(row)}</p>
      {active && pickup.data?.address && <p>{pickup.data.address}</p>}
      <Notice error={pickup.error} retry={pickup.refresh}/>
      <Notice error={recipient.error} retry={recipient.refresh}/>
      {recipient.data && <div className="break-words">
        <p>{recipient.data.bank} · {recipient.data.holder}</p>
        <p className="font-semibold num-tabular text-lg">{recipient.data.account}</p>
      </div>}
      {requested && <p>{cash ? 'Sau khi duyệt, hãy trả tiền mặt cho khách tại quầy.' : 'Sau khi duyệt, hãy chuyển tiền và lưu mã giao dịch ngân hàng.'}</p>}
      {paying && cash && <p>Chỉ xác nhận sau khi đã giao tiền mặt cho khách. Hệ thống sẽ tự tạo số phiếu chi và hiển thị tại đây.</p>}
      {paying && transfer && <TextInput label="Mã giao dịch ngân hàng"
        placeholder="Nhập mã trên biên lai chuyển khoản"
        hint="Lấy mã trong chi tiết giao dịch đã chuyển thành công trên ứng dụng ngân hàng."
        required value={proof} maxLength={160} onChange={e=>setProof(e.target.value)}
        error={proof && proof.trim().length < 3 ? 'Nhập ít nhất 3 ký tự.' : undefined} />}
      {row.outcome === 'completed' && row.payout?.proof && <p role="status" className="break-words">
        {cash ? 'Số phiếu chi' : 'Mã giao dịch ngân hàng'} · <strong className="select-all">{row.payout.proof}</strong>
      </p>}
      {row.outcome === 'reconciliation' && <p>Cần kiểm tra lại khoản hoàn trước khi trả tiền.</p>}
    </div>}
    <Notice error={action.error}/>
    {!mode && <details className="border-t border-line pt-3 text-sm text-ink-secondary">
      <summary className="cursor-pointer font-medium">Lịch sử và chứng từ</summary>
      <div className="space-y-1 pt-2 break-words">
        <p>Yêu cầu #{row.refundId} · {refundSources[row.source ?? ''] || 'Hồ sơ cũ'} · {fmtDateTime(row.requestedAt)}</p>
        {order && <p>Giá trị đơn · {showMoney(order.amountDue)} · {COLLECTION_LABELS[order.collection?.channel ?? ''] ?? 'Chưa rõ cách thu'}</p>}
        {row.payout?.approvedAt && <p>Admin #{row.payout.approvedBy} duyệt · {fmtDateTime(row.payout.approvedAt)}</p>}
        {row.payout?.convertedAt && <p>Admin #{row.payout.convertedBy} chuyển thủ công · {fmtDateTime(row.payout.convertedAt)} · {row.payout.conversionReference}</p>}
        {row.payout?.processedAt && <p>Admin #{row.payout.processedBy} xử lý · {fmtDateTime(row.payout.processedAt)}</p>}
        {row.notice && <p>{row.notice}</p>}
      </div>
    </details>}
  </Modal>;
}

/* =========================================================
   Điểm và voucher — /loyalty
========================================================= */
export function CustomerLoyaltyPage() {
  const session = useAccountSession();
  const { addToast } = useApp();
  const loyalty = useJson<LoyaltyView>(session?.account?.role === 'customer' ? '/loyalty' : null);
  const offers = useList<VoucherOfferView>(session?.account?.role === 'customer' ? '/loyalty/voucher-offers' : null);
  const redeem = useWrite();
  const [tab, setTab] = useState('offers');
  const [picked, setPicked] = useState<VoucherOfferView | null>(null);
  const [offerQuery, setOfferQuery] = useState('');
  const [offerFit, setOfferFit] = useState('all');
  const [offerSort, setOfferSort] = useState('points-asc');
  const [voucherQuery, setVoucherQuery] = useState('');
  const [voucherFilter, setVoucherFilter] = useState('all');
  const [voucherSort, setVoucherSort] = useState('usable');
  const [ledgerQuery, setLedgerQuery] = useState('');
  const [ledgerKind, setLedgerKind] = useState('all');
  const [ledgerSort, setLedgerSort] = useState('newest');
  const requestId = useRef('');

  if (session?.loading) return <div className={pageClass(false)}><SkeletonPageBlock /></div>;
  if (session?.account?.role !== 'customer') {
    return <div className={pageClass(false)}><InlineBanner tone="info" title="Điểm thưởng dành cho khách hàng"
      description="Tài khoản nhân viên và quản trị không tích điểm trên phiên này." /></div>;
  }

  const balance = loyalty.data?.pointsBalance ?? 0;
  const usableVouchers = loyalty.data?.vouchers.filter((voucher) => voucher.status === 'available').length ?? 0;
  const visibleOffers = [...(offers.data ?? [])]
    .filter((offer) => !offerQuery.trim() || includesText(offer.title, offerQuery))
    .filter((offer) => offerFit === 'all' || (offerFit === 'enough' ? balance >= offer.pointsCost : balance < offer.pointsCost))
    .sort((a, b) => {
      if (offerSort === 'points-desc') return b.pointsCost - a.pointsCost;
      if (offerSort === 'discount-desc') return Number(moneyApi(b.discountAmount)) - Number(moneyApi(a.discountAmount));
      if (offerSort === 'min-asc') return Number(moneyApi(a.minOrderAmount)) - Number(moneyApi(b.minOrderAmount));
      return a.pointsCost - b.pointsCost;
    });
  const voucherRank: Record<string, number> = { available: 0, held: 1, used: 2, expired: 3 };
  const visibleVouchers = [...(loyalty.data?.vouchers ?? [])]
    .filter((voucher) => voucherFilter === 'all' || voucher.status === voucherFilter)
    .filter((voucher) => !voucherQuery.trim() || includesText(`${voucher.voucherId} ${showMoney(voucher.discountAmount)}`, voucherQuery))
    .sort((a, b) => {
      if (voucherSort === 'expiry-desc') return b.expiresAt.localeCompare(a.expiresAt);
      if (voucherSort === 'discount-desc') return Number(moneyApi(b.discountAmount)) - Number(moneyApi(a.discountAmount));
      if (voucherSort === 'expiry-asc') return a.expiresAt.localeCompare(b.expiresAt);
      return (voucherRank[a.status] ?? 9) - (voucherRank[b.status] ?? 9) || a.expiresAt.localeCompare(b.expiresAt);
    });
  const visibleLedger = [...(loyalty.data?.ledger ?? [])]
    .filter((entry) => ledgerKind === 'all' || entry.kind === ledgerKind)
    .filter((entry) => !ledgerQuery.trim() || includesText(POINT_KIND[entry.kind] ?? entry.kind, ledgerQuery))
    .sort((a, b) => {
      if (ledgerSort === 'oldest') return a.recordedAt.localeCompare(b.recordedAt);
      if (ledgerSort === 'points-desc') return Math.abs(b.points) - Math.abs(a.points);
      return b.recordedAt.localeCompare(a.recordedAt);
    });

  return (
    <div className={pageClass(false)}>
      <div>
        <h1 className="text-2xl font-bold">Điểm thưởng và voucher</h1>
        <p className="text-sm text-ink-secondary">1 điểm cho mỗi 10.000 đồng thực trả sau giảm giá, được cộng khi kết thúc buổi chơi.</p>
      </div>
      <DataPanel {...loyalty} refresh={() => { loyalty.refresh(); offers.refresh(); }}>
        {loyalty.data && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-3 gap-4">
              <StatCard label="Điểm hiện có" value={String(balance)} icon={<Award className="w-5 h-5" />} tone="brand" />
              <StatCard label="Voucher dùng được" value={String(usableVouchers)} icon={<Ticket className="w-5 h-5" />} />
              <StatCard label="Ưu đãi đang mở" value={String(offers.data?.length ?? 0)} />
            </div>
            <Notice error={redeem.error} />
            <Tabs activeId={tab} onChange={setTab} tabs={[
              { id: 'offers', label: 'Đổi điểm', count: offers.data?.length },
              { id: 'vouchers', label: 'Voucher của tôi', count: loyalty.data.vouchers.length },
              { id: 'history', label: 'Lịch sử điểm', count: loyalty.data.ledger.length },
            ]} />
            {tab === 'offers' && (
              offers.loading ? <p className="text-sm text-ink-secondary">Đang tải ưu đãi…</p>
              : offers.error ? <Notice error={offers.error} retry={offers.refresh} />
              : <>
                <ListControls query={offerQuery} onQuery={setOfferQuery} queryLabel="Tìm tên ưu đãi"
                  filter={offerFit} onFilter={setOfferFit} filters={[
                    { value: 'all', label: 'Mọi ưu đãi' },
                    { value: 'enough', label: 'Đủ điểm' },
                    { value: 'short', label: 'Chưa đủ điểm' },
                  ]}
                  sort={offerSort} onSort={setOfferSort} sorts={[
                    { value: 'points-asc', label: 'Điểm thấp đến cao' },
                    { value: 'points-desc', label: 'Điểm cao đến thấp' },
                    { value: 'discount-desc', label: 'Giảm nhiều nhất' },
                    { value: 'min-asc', label: 'Đơn tối thiểu thấp nhất' },
                  ]} />
                {visibleOffers.length ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  {visibleOffers.map((offer) => {
                    const enough = balance >= offer.pointsCost;
                    return (
                      <article key={offer.voucherOfferId} className="card-surface p-5 space-y-3">
                        <h2 className="font-semibold">{offer.title}</h2>
                        <p className="text-sm num-tabular">Giảm {showMoney(offer.discountAmount)} · đơn từ {showMoney(offer.minOrderAmount)}</p>
                        <p className="text-sm text-ink-secondary">{offer.pointsCost} điểm · bạn có {balance}</p>
                        <Button disabled={!enough} loading={redeem.pending} onClick={() => {
                          requestId.current = newRequestId();
                          setPicked(offer);
                        }}>{enough ? 'Đổi voucher' : 'Chưa đủ điểm'}</Button>
                      </article>
                    );
                  })}
                </div>
                ) : <EmptyStateBox title={offers.data?.length ? 'Không khớp bộ lọc' : 'Chưa có ưu đãi'}
                  description={offers.data?.length ? 'Đổi từ khóa, mức điểm hoặc cách sắp xếp.' : 'Khi quản trị mở chương trình đổi điểm, ưu đãi sẽ hiện tại đây.'} />}
              </>
            )}
            {tab === 'vouchers' && (
              loyalty.data.vouchers.length ? (
                <div className="space-y-3">
                  <ListControls query={voucherQuery} onQuery={setVoucherQuery} queryLabel="Tìm mã voucher"
                    filter={voucherFilter} onFilter={setVoucherFilter} filters={[
                      { value: 'all', label: 'Mọi trạng thái' },
                      { value: 'available', label: 'Có thể dùng' },
                      { value: 'held', label: 'Đang giữ' },
                      { value: 'used', label: 'Đã dùng' },
                      { value: 'expired', label: 'Hết hạn' },
                    ]}
                    sort={voucherSort} onSort={setVoucherSort} sorts={[
                      { value: 'usable', label: 'Dùng được trước' },
                      { value: 'expiry-asc', label: 'Sắp hết hạn' },
                      { value: 'expiry-desc', label: 'Hạn xa nhất' },
                      { value: 'discount-desc', label: 'Giảm nhiều nhất' },
                    ]} />
                  {visibleVouchers.length ? visibleVouchers.map((voucher) => {
                    const offer = offers.data?.find((item) => item.voucherOfferId === voucher.voucherOfferId);
                    return (
                    <article key={voucher.voucherId} className="card-surface p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold">{offer?.title ?? `Voucher #${voucher.voucherId}`}</p>
                        <p className="text-sm num-tabular">Giảm {showMoney(voucher.discountAmount)}
                          {offer ? ` · đơn từ ${showMoney(offer.minOrderAmount)}` : ''}</p>
                        <p className="text-sm text-ink-secondary">Hạn {fmtDateTime(voucher.expiresAt)} · mã #{voucher.voucherId}</p>
                      </div>
                      <StatusPill status={voucher.status} labels={VOUCHER_STATUS} />
                    </article>
                    );
                  }) : <EmptyStateBox title="Không khớp bộ lọc" description="Chọn trạng thái khác hoặc xóa từ khóa." />}
                </div>
              ) : <EmptyStateBox title="Bạn chưa có voucher" description="Đổi điểm ở tab Đổi điểm. Voucher đã dùng không được chọn lại khi thanh toán." />
            )}
            {tab === 'history' && (
              loyalty.data.ledger.length ? (
                <div className="space-y-3">
                  <ListControls query={ledgerQuery} onQuery={setLedgerQuery} queryLabel="Tìm loại giao dịch"
                    filter={ledgerKind} onFilter={setLedgerKind} filters={[
                      { value: 'all', label: 'Mọi loại' },
                      { value: 'award', label: 'Cộng điểm' },
                      { value: 'redemption', label: 'Đổi voucher' },
                      { value: 'refund_adjustment', label: 'Điều chỉnh khi hoàn tiền' },
                    ]}
                    sort={ledgerSort} onSort={setLedgerSort} sorts={[
                      { value: 'newest', label: 'Mới nhất' },
                      { value: 'oldest', label: 'Cũ nhất' },
                      { value: 'points-desc', label: 'Số điểm lớn nhất' },
                    ]} />
                  {visibleLedger.length ? (
                  <div className="card-surface divide-y divide-line">
                    {visibleLedger.map((entry) => (
                      <div key={entry.pointTransactionId} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                        <div>
                          <p className="font-medium">{POINT_KIND[entry.kind] ?? entry.kind}</p>
                          <p className="text-ink-secondary">{fmtDateTime(entry.recordedAt)}</p>
                        </div>
                        <span className={`font-semibold num-tabular ${entry.points < 0 ? 'text-state-danger' : 'text-state-success'}`}>
                          {entry.points > 0 ? `+${entry.points}` : entry.points}
                        </span>
                      </div>
                    ))}
                  </div>
                  ) : <EmptyStateBox title="Không khớp bộ lọc" description="Chọn loại giao dịch khác hoặc xóa từ khóa." />}
                </div>
              ) : <EmptyStateBox title="Chưa có giao dịch điểm" description="Điểm được cộng sau khi buổi chơi hoàn tất và đơn đã thu." />
            )}
          </div>
        )}
      </DataPanel>
      <ConfirmModal open={!!picked} onClose={() => setPicked(null)} title="Đổi điểm lấy voucher?"
        confirmLabel={picked ? `Đổi ${picked.pointsCost} điểm` : 'Đổi'}
        description={picked ? `${picked.title}: giảm ${showMoney(picked.discountAmount)} cho đơn từ ${showMoney(picked.minOrderAmount)}.` : ''}
        onConfirm={() => {
          if (!picked) return;
          const offer = picked;
          void redeem.write(() => redeemOffer(offer.voucherOfferId, requestId.current), () => {
            loyalty.refresh();
            offers.refresh();
            addToast('Đã đổi voucher', 'success');
          });
        }} />
    </div>
  );
}

/* =========================================================
   Ưu đãi đổi điểm — /admin/voucher-offers
========================================================= */
export function AdminVoucherOffersPage() {
  const rows = useList<VoucherOfferView>('/admin/voucher-offers');
  const save = useWrite();
  const { addToast } = useApp();
  const [editing, setEditing] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [points, setPoints] = useState('');
  const [discount, setDiscount] = useState('');
  const [minimum, setMinimum] = useState('');
  const [active, setActive] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('open-first');

  const discountParsed = parseMoneyDraft(discount, false);
  const minimumParsed = minimum.trim() ? parseMoneyDraft(minimum, true) : { amount: '0' as const };
  const pointsCost = Number(points);
  const valid = title.trim().length > 0 && title.trim().length <= 160 && Number.isInteger(pointsCost) && pointsCost > 0
    && 'amount' in discountParsed && 'amount' in minimumParsed;
  const visibleOffers = [...(rows.data ?? [])]
    .filter((offer) => !query.trim() || includesText(offer.title, query))
    .filter((offer) => statusFilter === 'all' || (statusFilter === 'open' ? offer.active : !offer.active))
    .sort((a, b) => {
      if (sort === 'points-asc') return a.pointsCost - b.pointsCost;
      if (sort === 'discount-desc') return Number(moneyApi(b.discountAmount)) - Number(moneyApi(a.discountAmount));
      if (sort === 'title') return a.title.localeCompare(b.title, 'vi');
      return Number(b.active) - Number(a.active) || a.pointsCost - b.pointsCost;
    });

  function fill(offer?: VoucherOfferView, duplicate = false) {
    save.reset();
    setEditorOpen(true);
    setEditing(duplicate ? null : offer?.voucherOfferId ?? null);
    setTitle(duplicate && offer ? offer.title.slice(0, 149) + ' (bản sao)' : offer?.title ?? '');
    setPoints(offer ? String(offer.pointsCost) : '');
    setDiscount(offer ? formatMoneyDraft(moneyApi(offer.discountAmount)) : '');
    setMinimum(offer ? formatMoneyDraft(moneyApi(offer.minOrderAmount)) : '');
    setActive(duplicate ? false : offer?.active ?? true);
  }

  function submit() {
    const discountAmount = 'amount' in discountParsed ? discountParsed.amount : undefined;
    const minOrderAmount = 'amount' in minimumParsed ? minimumParsed.amount : undefined;
    if (!valid || !discountAmount || !minOrderAmount) return;
    const body = {
      title: title.trim(),
      pointsCost,
      discountAmount,
      minOrderAmount,
      active,
    };
    void save.write(() => saveOffer(editing, body), () => {
      rows.refresh();
      setEditorOpen(false);
      addToast(editing ? 'Đã cập nhật ưu đãi' : 'Đã tạo ưu đãi', 'success');
    });
  }

  return (
    <div className="space-y-6">
      <FinanceHeader title="Quản lý voucher" description="Quản lý mức giảm, điểm đổi và điều kiện của ưu đãi."
        action={<Button onClick={() => fill()}>Tạo ưu đãi</Button>} />
      {editorOpen && <Modal open title={editing ? 'Chỉnh sửa ưu đãi' : 'Tạo ưu đãi'} size="lg"
        onClose={() => { if (!save.pending) setEditorOpen(false); }}
        footer={<><Button variant="secondary" disabled={save.pending} onClick={() => setEditorOpen(false)}>Hủy</Button>
          <Button loading={save.pending} disabled={!valid} onClick={submit}>{editing ? 'Lưu ưu đãi' : 'Tạo ưu đãi'}</Button></>}>
        <Notice error={save.error} />
        <TextInput label="Tên ưu đãi" required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="grid sm:grid-cols-3 gap-4">
          <TextInput label="Điểm đổi" required inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value)} />
          <TextInput label="Số tiền giảm" required value={discount}
            error={discount.trim() && 'error' in discountParsed ? discountParsed.error : undefined}
            onChange={(e) => setDiscount(e.target.value)} />
          <TextInput label="Đơn tối thiểu" value={minimum}
            hint="Để trống nếu đơn không cần đạt mức tối thiểu."
            error={minimum.trim() && 'error' in minimumParsed ? minimumParsed.error : undefined}
            onChange={(e) => setMinimum(e.target.value)} />
        </div>
        <SwitchToggle checked={active} onChange={setActive}
          label={active ? 'Đang mở cho khách đổi' : 'Đã tạm đóng đổi voucher'} />
        <p className="text-sm text-ink-secondary">Tạm đóng ưu đãi vẫn giữ hiệu lực của voucher đã phát theo điều kiện ban đầu.</p>
      </Modal>}
      <ListControls query={query} onQuery={setQuery} queryLabel="Tìm ưu đãi"
        filter={statusFilter} onFilter={setStatusFilter} filters={[
          { value: 'all', label: 'Mọi trạng thái' },
          { value: 'open', label: 'Đang mở' },
          { value: 'closed', label: 'Đã đóng' },
        ]}
        sort={sort} onSort={setSort} sorts={[
          { value: 'open-first', label: 'Đang mở trước' },
          { value: 'points-asc', label: 'Điểm thấp đến cao' },
          { value: 'discount-desc', label: 'Giảm nhiều nhất' },
          { value: 'title', label: 'Tên A–Z' },
        ]} />
      <DataPanel {...rows}>
        {!rows.data?.length ? (
          <EmptyStateBox title="Chưa có ưu đãi" description="Bấm Tạo ưu đãi để thêm chương trình đổi điểm." />
        ) : !visibleOffers.length ? (
          <EmptyStateBox title="Không khớp bộ lọc" description="Đổi từ khóa hoặc trạng thái." />
        ) : (
          <div className="card-surface overflow-x-auto">
            <table className={financeTable}>
              <thead className="bg-surface-muted text-ink-secondary"><tr><th>Ưu đãi</th><th>Điểm đổi</th><th>Mức giảm</th><th>Đơn tối thiểu</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
              <tbody className="divide-y divide-line">{visibleOffers.map(offer => <tr key={offer.voucherOfferId}>
                <td className="max-w-60 whitespace-normal font-semibold">{offer.title}</td>
                <td className="num-tabular">{offer.pointsCost}</td>
                <td className="font-semibold text-brand num-tabular">{showMoney(offer.discountAmount)}</td>
                <td className="num-tabular">{Number(offer.minOrderAmount) > 0 ? showMoney(offer.minOrderAmount) : 'Không giới hạn'}</td>
                <td><span className={offer.active ? 'text-state-success' : 'text-ink-secondary'}>{offer.active ? 'Đang mở' : 'Đã đóng'}</span></td>
                <td><div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => fill(offer)}>Sửa</Button>
                  <Button size="sm" variant="ghost" onClick={() => fill(offer, true)}>Sao chép</Button>
                </div></td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </DataPanel>
    </div>
  );
}
