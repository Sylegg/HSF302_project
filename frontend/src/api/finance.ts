import { api, vnd } from './tv2';

export type MoneyValue = string | number;

export type OrderItemView = {
  id: number | string;
  itemKind: string;
  fulfillmentStatus?: string;
  serviceName?: string | null;
  quantity: MoneyValue;
  unitPrice: MoneyValue;
  lineAmount: MoneyValue;
};

export type OrderCollectionView = {
  financialTransactionId: string;
  collectedAmount: MoneyValue;
  currency: string;
  recordedAt: string;
  channel?: string | null;
  refundedAmount: MoneyValue;
};

export type OrderView = {
  id: number | string;
  branchId: number | string;
  bookingId?: number | string | null;
  customerAccountId?: number | string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  voucherDiscount?: number | string | null;
  serviceGuestName?: string | null;
  orderKind: string;
  orderStatus: string;
  amountDue: MoneyValue;
  currency: string;
  createdAt: string;
  items: OrderItemView[];
  collection?: OrderCollectionView | null;
};

export type PaymentStartView = {
  attemptId: string;
  orderId: string;
  attemptStatus: string;
  redirectUrl?: string | null;
};

export type PaymentStatusView = {
  orderId: string;
  orderStatus: string;
  collectionStatus: 'collected' | 'uncollected' | string;
  attemptStatus?: string | null;
  bookingStatus?: string | null;
  holdExpiresAt?: string | null;
  onlineProvider?: 'vnpay' | 'zalopay' | string | null;
};

export const PAYMENT_CHANNEL_LABELS: Record<string, string> = {
  bank_transfer: 'Chuyển khoản',
  online: 'Thanh toán trực tuyến',
  vnpay: 'VNPay',
  zalopay: 'ZaloPay',
  cash: 'Tiền mặt',
};

export function paymentChannelLabel(channel?: string | null) {
  if (!channel) return '';
  return PAYMENT_CHANNEL_LABELS[channel] ?? channel;
}

export const refundSources: Record<string, string> = {
  customer: 'Khách hàng', booking: 'Hủy lịch', admin: 'Quản trị viên',
};

export const refundOutcomes: Record<string, string> = {
  requested: 'Chờ duyệt', approved: 'Chờ trả tiền', reconciliation: 'Đang kiểm tra',
  completed: 'Đã hoàn', rejected: 'Đã từ chối',
};

export type Payout = { method: 'cash' | 'transfer'; bank?: string; holder?: string; account?: string };
export type Pickup = { branch: string; address?: string; transferAvailable: boolean };
export type RefundView = {
  payout?: { method: string; suffix?: string; rejectionReason?: string; processedAt?: string;
    conversionReference?: string; convertedAt?: string; convertedBy?: number;
    processedBy?: number; proof?: string; approvedAt?: string; approvedBy?: number };
  notice?: string | null;
  source?: string | null;
  reason?: string | null;
  requestedAt?: string | null;
  refundId: string;
  orderId?: string | null;
  requestedAmount?: string | null;
  completedAmount?: string | null;
  currency?: string | null;
  outcome: string;
};

export type VoucherOfferView = {
  voucherOfferId: string;
  title: string;
  pointsCost: number;
  discountAmount: string;
  minOrderAmount: string;
  active: boolean;
};

export type VoucherView = {
  voucherId: string;
  voucherOfferId: string;
  discountAmount: string;
  expiresAt: string;
  status: string;
};

export type LedgerEntry = {
  pointTransactionId: string;
  kind: string;
  points: number;
  recordedAt: string;
};

export type LoyaltyView = {
  pointsBalance: number;
  ledger: LedgerEntry[];
  vouchers: VoucherView[];
};

const PAY_KEY = 'courtline:vnpay-return';

export type SandboxCard = 'NCB' | 'INTCARD';

export type OnlineProvider = 'vnpay' | 'zalopay';

export type PendingOnlinePayment = {
  orderId: string;
  requestReference: string;
  attemptId: string;
  redirectUrl: string;
  bankCode?: SandboxCard;
  provider?: OnlineProvider;
};

export type ZaloPayConfig = { enabled: boolean };

export function rememberOnlinePayment(value: PendingOnlinePayment) {
  sessionStorage.setItem(PAY_KEY, JSON.stringify(value));
}

export function readOnlinePayment(): PendingOnlinePayment | null {
  try {
    const raw = sessionStorage.getItem(PAY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingOnlinePayment;
    if (!parsed?.orderId || !parsed.requestReference) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearOnlinePayment() {
  sessionStorage.removeItem(PAY_KEY);
}

/** Decimal string accepted by the payment and loyalty APIs. */
export function moneyApi(value: MoneyValue | null | undefined) {
  if (value == null || value === '') return '0';
  const text = typeof value === 'number' ? value.toFixed(4) : String(value).trim();
  const negative = text.startsWith('-');
  const body = negative ? text.slice(1) : text;
  const [integer = '0', fraction] = body.split('.');
  const frac = fraction?.replace(/0+$/, '') ?? '';
  const whole = integer.replace(/^0+(?=\d)/, '') || '0';
  return `${negative ? '-' : ''}${frac ? `${whole}.${frac}` : whole}`;
}

export function showMoney(value: MoneyValue | null | undefined) {
  if (value == null || value === '') return '—';
  return vnd(moneyApi(value));
}

/** Null when this voucher can be applied to an order of amountDue. */
export function voucherUnusableReason(
  voucher: { status: string; voucherOfferId: string; discountAmount: string },
  offers: { voucherOfferId: string; minOrderAmount: string }[],
  amountDue: number,
  requireListedOffer = false,
) {
  if (voucher.status === 'used') return 'Đã dùng cho đơn trước';
  if (voucher.status === 'held') return 'Đang giữ cho đơn khác';
  if (voucher.status === 'expired') return 'Đã hết hạn';
  if (voucher.status !== 'available') return 'Không còn dùng được';
  const discount = Number(moneyApi(voucher.discountAmount));
  if (!(amountDue > discount)) return 'Số phải trả sau giảm phải lớn hơn 0';
  const offer = offers.find((item) => item.voucherOfferId === voucher.voucherOfferId);
  if (!offer) return requireListedOffer ? 'Ưu đãi không còn mở cho đơn này' : null;
  if (Number(moneyApi(offer.minOrderAmount)) > amountDue) {
    return `Đơn chưa đạt ${showMoney(offer.minOrderAmount)}`;
  }
  return null;
}

export function showQty(value: MoneyValue) {
  return moneyApi(value);
}

export function linesTotal(items: OrderItemView[]) {
  return items.reduce((sum, item) => sum + (item.fulfillmentStatus === 'cancelled' ? 0 : Number(moneyApi(item.lineAmount))), 0);
}

export const myOrderPath = (orderId: string) => `/orders/me/${encodeURIComponent(orderId)}`;
export const paymentStatusPath = (orderId: string) => `/orders/${encodeURIComponent(orderId)}/payment-status`;
export const branchOrderPath = (branchId: string, orderId: string) =>
  `/ops/branches/${encodeURIComponent(branchId)}/orders/${encodeURIComponent(orderId)}`;
export const branchPaymentStatusPath = (branchId: string, orderId: string) =>
  `${branchOrderPath(branchId, orderId)}/payment-status`;

export function startOnlinePayment(orderId: string, requestReference: string, bankCode?: SandboxCard) {
  return api<PaymentStartView>(`/orders/${encodeURIComponent(orderId)}/payment-attempts`, 'POST',
    bankCode ? { requestReference, bankCode } : { requestReference });
}

export function zaloPayConfig(signal?: AbortSignal) {
  return api<ZaloPayConfig>('/payments/zalopay/config', 'GET', undefined, signal);
}

export function startZaloPayPayment(orderId: string, requestReference: string) {
  return api<PaymentStartView>(`/orders/${encodeURIComponent(orderId)}/zalopay-payment-attempts`, 'POST',
    { requestReference });
}

/** {@code app_trans_id} embeds the order id as {@code o{orderId}a} when it fits in 40 characters. */
export function orderIdFromZaloPayTrans(appTransId?: string | null) {
  const match = appTransId?.match(/o(\d+)a/);
  return match?.[1] ?? '';
}

export function applyMyVoucher(orderId: string, voucherId: string) {
  return api<OrderView>(`/orders/${encodeURIComponent(orderId)}/voucher`, 'POST', { voucherId });
}

export function recordCollection(branchId: string, orderId: string, body: {
  requestReference: string; channel: 'cash' | 'bank_transfer'; observedAmount: string; currency: 'VND'; evidenceRef?: string;
}) {
  return api<PaymentStatusView>(`${branchOrderPath(branchId, orderId)}/collections`, 'POST', body);
}

export function requestRefund(orderId: string, reason: string, requestedAmount?: string, payout?: Payout) {
  return api<RefundView>(`/admin/orders/${encodeURIComponent(orderId)}/refunds`, 'POST', {
    reason, payout, ...(requestedAmount ? { requestedAmount } : {}),
  });
}

export function approveRefund(refundId: string) {
  return api<RefundView>(`/admin/refunds/${encodeURIComponent(refundId)}/approve`, 'POST');
}

export function rejectRefund(refundId: string, evidenceRef: string) {
  return api<RefundView>(`/admin/refunds/${encodeURIComponent(refundId)}/reject`, 'POST', { evidenceRef });
}

export function recordRefundResult(refundId: string, result: { cashPaid: true } | { evidenceRef: string } | undefined) {
  return api<RefundView>(`/admin/refunds/${encodeURIComponent(refundId)}/record-result`, 'POST', result ?? {});
}

export function redeemOffer(voucherOfferId: string, redemptionRequestId: string) {
  return api<VoucherView>('/loyalty/redemptions', 'POST', { redemptionRequestId, voucherOfferId });
}

export type VnpayCallbackResult = {
  RspCode: string;
  Message: string;
};

/** Forwards the browser return query unchanged. Rebuilding it would break the VNPay signature. */
export function confirmVnpayReturn(search: string) {
  const query = search.startsWith('?') ? search : `?${search}`;
  return api<VnpayCallbackResult>(`/integrations/payments/vnpay/callback${query}`);
}

export function syncMyPayment(orderId: string, signal?: AbortSignal) {
  return api<PaymentStatusView>(`${paymentStatusPath(orderId)}?sync=true`, 'GET', undefined, signal);
}

export function syncBranchPayment(branchId: string, orderId: string, signal?: AbortSignal) {
  return api<PaymentStatusView>(`${branchPaymentStatusPath(branchId, orderId)}?sync=true`, 'GET', undefined, signal);
}

export function saveOffer(offerId: string | null, body: {
  title: string; pointsCost: number; discountAmount: string; minOrderAmount: string; active: boolean;
}) {
  return offerId
    ? api<VoucherOfferView>(`/admin/voucher-offers/${encodeURIComponent(offerId)}`, 'PUT', body)
    : api<VoucherOfferView>('/admin/voucher-offers', 'POST', body);
}

