import { bookingCode, orderCode } from '../utils/format';
import type { Branch, Order, OrderLineItem, ServiceCatalogItem, UserAccount } from '../types/domain';
import { list, type Id } from './tv2';

export type AccountRecord = {
  id: Id | number;
  name?: string | null;
  role: 'admin' | 'staff' | 'customer' | 'coach';
  staffBranchId?: Id | number | null;
  phone?: string | null;
  email?: string | null;
  status: 'active' | 'pending_verification' | 'locked';
  loyaltyPoints?: number;
  totalBookings?: number;
  emailVerifiedAt?: string | null;
};

export type BranchRecord = {
  branchId: Id;
  name: string;
  operatingStatus: 'active' | 'inactive';
  slots: {isoWeekday: number; openTime: string; closeTime: string}[];
};

export type OfferingRecord = {
  offeringId: Id;
  branchId: Id;
  serviceId: Id;
  unitPrice: string;
  availabilityStatus: 'available' | 'unavailable';
  serviceName: string;
  serviceKind: 'rental' | 'sale';
  unitLabel: string;
  imageUrl?: string | null;
};

export type OrderItemRecord = {
  coachReservationId?: Id | number | null;
  id: Id | number;
  itemKind: string;
  serviceName?: string | null;
  branchServiceOfferingId?: Id | number | null;
  quantity: number | string;
  unitPrice: number | string;
  lineAmount: number | string;
  fulfillmentStatus: string;
  returnedQuantity?: number | string | null;
  imageUrl?: string | null;
};

export type OrderRecord = {
  canRequestServices?: boolean;
  id: Id | number;
  branchId: Id | number;
  bookingId?: Id | number | null;
  customerAccountId?: Id | number | null;
  customerName?: string | null;
  customerPhone?: string | null;
  voucherDiscount?: number | string | null;
  serviceGuestName?: string | null;
  serviceGuestPhone?: string | null;
  orderKind: string;
  orderStatus: string;
  amountDue: number | string;
  createdAt: string;
  items: OrderItemRecord[];
  collection?: {
    financialTransactionId: string;
    collectedAmount: number | string;
    currency: string;
    recordedAt: string;
    channel?: string;
    refundedAmount: number | string;
  };
};

export type LiveOrder = Order & {
  canRequestServices?: boolean;
  orderStatus: string;
  collection?: OrderRecord['collection'];
  collectionUnverified: boolean;
};

export function toManagedAccount(account: AccountRecord): UserAccount {
  return {
    id: String(account.id),
    name: account.name?.trim() || account.email || account.phone || `Tài khoản #${account.id}`,
    phone: account.phone || '',
    email: account.email || '',
    role: account.role === 'admin' ? 'Admin' : account.role === 'staff' ? 'Staff' : account.role === 'coach' ? 'Coach' : 'Customer',
    branchId: account.staffBranchId == null ? undefined : String(account.staffBranchId),
    status: account.status === 'pending_verification' ? 'pending_verify' : account.status,
    createdAt: '—',
    emailVerifiedAt: account.emailVerifiedAt,
    loyaltyPoints: account.loyaltyPoints ?? 0,
    totalBookings: account.totalBookings ?? 0,
    recentLogins: [],
  };
}

export function toBranch(branch: BranchRecord): Branch {
  const weeklyHours = Array.from({ length: 7 }, (_, index) => {
    const weekday = index + 1;
    const slot = branch.slots.find(hour => hour.isoWeekday === weekday);
    return {
      dayIndex: weekday,
      label: weekday === 7 ? 'CN' : `Thứ ${weekday + 1}`,
      isOpen: Boolean(slot),
      ranges: slot ? [{ open: slot.openTime, close: slot.closeTime }] : [],
    };
  });
  return {
    id: branch.branchId,
    code: `#${branch.branchId}`,
    name: branch.name,
    district: '',
    address: '',
    phone: '',
    isActive: branch.operatingStatus === 'active',
    openTime: branch.slots[0]?.openTime || '',
    closeTime: branch.slots[0]?.closeTime || '',
    minPricePerHour: 0,
    description: '',
    weeklyHours,
  };
}

export function toService(offering: OfferingRecord): ServiceCatalogItem {
  return {
    id: offering.offeringId,
    name: offering.serviceName,
    category: offering.serviceKind === 'rental' ? 'rent' : 'sale',
    unit: offering.unitLabel,
    defaultPrice: Number(offering.unitPrice),
    imageUrl: offering.imageUrl ?? undefined,
    description: '',
    branchConfigs: {
      [offering.branchId]: {
        enabled: offering.availabilityStatus === 'available',
        price: Number(offering.unitPrice),
      },
    },
  };
}

export function toOrder(order: OrderRecord, offerings: OfferingRecord[] = []): LiveOrder {
  const byOfferingId = new Map(offerings.map(offering => [offering.offeringId, offering]));
  const nonNegativeAmount = (value: number | string, label: string) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new Error(`Dữ liệu ${label} của Order không hợp lệ.`);
    }
    return parsed;
  };
  const items: OrderLineItem[] = order.items.map(item => {
    const offeringId = item.branchServiceOfferingId == null ? undefined : String(item.branchServiceOfferingId);
    const offering = offeringId ? byOfferingId.get(offeringId) : undefined;
    const quantity = nonNegativeAmount(item.quantity, 'số lượng');
    const returnedQuantity = nonNegativeAmount(item.returnedQuantity ?? 0, 'số lượng trả');
    if (quantity <= 0 || returnedQuantity > quantity) {
      throw new Error('Dữ liệu số lượng của Order không hợp lệ.');
    }
    const itemType = item.itemKind === 'rental' ? 'rent'
      : item.itemKind === 'sale' ? 'sale'
      : item.itemKind === 'court_fee' ? 'court' : 'coach';
    const fulfillmentStatus = item.fulfillmentStatus === 'pending' ? 'pending_confirm'
      : item.fulfillmentStatus === 'confirmed' ? 'confirmed_available'
      : item.fulfillmentStatus === 'fulfilled'
        ? itemType === 'rent' && returnedQuantity >= quantity ? 'returned'
          : itemType === 'rent' && returnedQuantity > 0 ? 'partially_returned' : 'delivered'
      : item.fulfillmentStatus === 'partially_returned' ? 'partially_returned'
      : item.fulfillmentStatus === 'returned' ? 'returned'
      : item.fulfillmentStatus === 'cancelled' ? 'cancelled' : 'included';
    return {
      id: String(item.id),
      name: item.serviceName || offering?.serviceName || ({
        court_fee: 'Phí thuê sân', coach_fee: 'Phí huấn luyện viên', rental: 'Đồ thuê', sale: 'Hàng bán',
      } as Record<string, string>)[item.itemKind] || 'Dịch vụ',
      type: itemType,
      serviceId: offeringId,
      coachReservationId: item.coachReservationId == null ? undefined : String(item.coachReservationId),
      quantity,
      returnedQuantity: itemType === 'rent' ? returnedQuantity : undefined,
      unit: itemType === 'court' ? 'lượt sân' : itemType === 'coach' ? 'lượt dạy' : offering?.unitLabel || 'đơn vị',
      unitPrice: nonNegativeAmount(item.unitPrice, 'đơn giá'),
      subtotal: nonNegativeAmount(item.lineAmount, 'thành tiền'),
      fulfillmentStatus,
      imageUrl: item.imageUrl ?? undefined,
    };
  });
  const orderStatus = order.orderStatus.toLowerCase();
  const collection = order.collection;
  const paidAmount = collection ? nonNegativeAmount(collection.collectedAmount, 'số tiền đã thu') : 0;
  const refundedAmount = collection ? nonNegativeAmount(collection.refundedAmount, 'số tiền đã hoàn') : 0;
  const amountDue = nonNegativeAmount(order.amountDue, 'tổng tiền');
  return {
    id: String(order.id),
    code: orderCode(order.id),
    orderStatus,
    canRequestServices: order.canRequestServices,
    branchId: String(order.branchId),
    type: order.orderKind === 'principal' ? 'main'
      : order.orderKind === 'additional' ? 'supplementary' : 'standalone',
    bookingId: order.bookingId == null ? undefined : String(order.bookingId),
    bookingCode: order.bookingId == null ? undefined : bookingCode(order.bookingId),
    customerId: order.customerAccountId == null ? undefined : String(order.customerAccountId),
    customerName: order.customerName?.trim() || order.serviceGuestName?.trim() ||
      (order.customerAccountId == null ? 'Khách tại sân' : 'Chưa có tên khách'),
    customerPhone: order.customerPhone || order.serviceGuestPhone || '',
    createdAt: new Date(/(Z|[+-]\d\d:\d\d)$/.test(order.createdAt) ? order.createdAt : order.createdAt + 'Z')
      .toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hourCycle: 'h23' }),
    items,
    subtotal: items.reduce((sum, item) => sum + (item.fulfillmentStatus === 'cancelled' ? 0 : item.subtotal), 0),
    voucherDiscount: nonNegativeAmount(order.voucherDiscount ?? 0, 'giảm giá voucher'),
    totalDue: amountDue,
    collection,
    collectionUnverified: !collection && (orderStatus === 'collected' || orderStatus === 'completed'),
    paidAmount,
    refundedAmount,
    paymentStatus: collection
      ? refundedAmount >= paidAmount ? 'refunded' : refundedAmount > 0 ? 'partially_refunded' : 'paid'
      : orderStatus === 'cancelled' ? 'cancelled' : 'unpaid',
    events: [],
  };
}

export function orderWork(order: LiveOrder) {
  const unpaid = order.orderStatus === 'awaiting_collection' && !order.collection && order.totalDue > 0;
  const rentals = order.items.filter(item => item.type === 'rent' &&
    (item.fulfillmentStatus === 'delivered' || item.fulfillmentStatus === 'partially_returned'))
    .map(item => ({ name: item.name, remaining: item.quantity - (item.returnedQuantity ?? 0) }))
    .filter(item => item.remaining > 0);
  return { order, unpaid, rentals };
}

export const branchOrdersPath = (branchId: Id) => `/ops/branches/${encodeURIComponent(branchId)}/orders`;
export const branchOfferingsPath = (branchId: Id) => `/ops/branches/${encodeURIComponent(branchId)}/service-offerings`;
export const customerOrderOfferingsPath = (orderId: Id) =>
  `/orders/me/${encodeURIComponent(orderId)}/service-offerings`;
export const customerAdditionalOrderPath = (orderId: Id) =>
  `/orders/me/${encodeURIComponent(orderId)}/additional`;
export const listBranches = (signal: AbortSignal) => list<BranchRecord>('/admin/branches', signal);
