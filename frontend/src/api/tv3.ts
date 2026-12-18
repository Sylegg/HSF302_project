import { api } from './tv2';
import type { Id, Money, Page } from './tv2';

/** TV3 – Booking & recurring series API (backend: /api/v1/bookings, /recurring-series, /ops/branches/{id}). */

export type BookingStatus = 'requested' | 'held' | 'confirmed' | 'checked_in' | 'completed'
  | 'cancelled' | 'no_show' | 'expired';
export type CollectionMode = 'online' | 'at_venue';
export type Slot = { date: string; startTime: string; endTime: string };
export type BookingSelection = Slot & { branchId: Id; courtTypeId: Id; courtCount: number };
export type CourtRef = { courtId: Id; courtCode: string; allocationStatus: string };
export type PriceBlock = { startsAt: string; localTime: string; courtQuantity: number; unitPrice: Money; amount: Money };
export type HistoryEntry = { operatorName?: string | null; eventKind: string; happenedAt: string; actorAccountId?: Id | null;
  statusBefore?: string | null; statusAfter?: string | null; startsBefore?: string | null; startsAfter?: string | null;
  endsBefore?: string | null; endsAfter?: string | null; priceBefore?: Money | null; priceAfter?: Money | null;
  reason?: string | null };

export type BookingCoach = {
  samePriceOnly?: boolean;
  endedAt?: string | null; reservationId: Id; coachId: Id; name: string; bio: string | null; specialization: string | null;
  experienceYears: number | null; hourlyPrice: Money | null; fee: Money | null;
  startsAt: string; endsAt: string; status: 'held' | 'confirmed' | 'completed' | 'cancelled' | 'expired';
};
export type Booking = {
  outstandingRentals?: number | null;
  coachSessions?: BookingCoach[] | null;
  payments?: {orderId: Id; transactionId: Id; method: string | null; creditedAt: string; amount: Money | null}[] | null;
  bookingId: Id; branchId: Id; branchName: string; courtTypeId: Id; courtTypeName: string; courtCount: number;
  slot: Slot; startsAt: string; endsAt: string; status: BookingStatus; sourceKind: string;
  collectionMode: CollectionMode; total?: Money | null; currency: string; orderId?: Id | null;
  orderStatus?: string | null; paid: boolean; courtCodes: string[]; courts?: CourtRef[] | null;
  holdExpiresAt?: string | null; customerAccountId?: Id | null; walkInName?: string | null;
  customerName?: string | null; customerPhone?: string | null;
  walkInPhone?: string | null; occurrenceId?: Id | null; seriesId?: Id | null; confirmedAt?: string | null;
  checkedInAt?: string | null; checkedOutAt?: string | null; fullRefundEligible: boolean;
  priceBlocks?: PriceBlock[] | null; history?: HistoryEntry[] | null;
  priceSummary?: { courtFee: Money; coachFee: Money; rentals: Money; sales: Money;
    voucherDiscount: Money; total: Money } | null;
};

export type WeeklySlot = { isoWeekday: number; startTime: string; endTime: string };
export type RecurringRequest = { branchId: Id; courtTypeId: Id; courtCount: number; periodStart: string;
  periodEnd: string; weeklySlots: WeeklySlot[]; bookingRequestId: string };
export type PreviewOccurrence = { originalSlot: Slot; proposedSlot?: Slot | null; available: boolean; quote?: Money | null;
  conflictCode?: string | null; conflictMessage?: string | null; proposedQuote?: Money | null };
export type SeriesPreview = { occurrences: PreviewOccurrence[]; availableCount: number; conflictCount: number;
  availableTotal: Money; currency: string };
export type OccurrenceChoice = { originalDate: string; originalStartTime: string; originalEndTime: string;
  action: 'keep' | 'omit' | 'replace'; replacement?: Slot | null };
export type Occurrence = { occurrenceId: Id; originalSlot: Slot; status: string; bookingId?: Id | null;
  bookingStatus?: BookingStatus | null; actualSlot?: Slot | null; total?: Money | null; orderId?: Id | null; paid: boolean };
export type Series = { seriesId: Id; branchId: Id; branchName: string; courtTypeId: Id; courtTypeName: string;
  courtCount: number; periodStart: string; periodEnd: string; status: string; requestedByAccountId?: Id | null;
  weeklySlots: WeeklySlot[]; occurrences: Occurrence[]; total: Money; currency: string };

export async function page<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const rows: T[] = [];
  const joiner = path.includes('?') ? '&' : '?';
  for (let n = 0; ; n++) {
    const payload = await api<Page<T>>(`${path}${joiner}page=${n}&size=100`, 'GET', undefined, signal);
    rows.push(...payload.items);
    if (rows.length >= payload.totalItems || payload.items.length === 0) return rows;
  }
}

const enc = encodeURIComponent;
export const bookingApi = {
  create: (body: Record<string, unknown>) => api<Booking>('/bookings', 'POST', body),
  pay: (id: Id) => api<Booking>(`/bookings/${enc(id)}/pay`, 'POST'),
  cancel: (id: Id, reason?: string) => api<Booking>(`/bookings/${enc(id)}/cancel`, 'POST', { reason: reason || null }),
  reschedule: (id: Id, slot: Slot) => api<Booking>(`/bookings/${enc(id)}/reschedule`, 'POST', slot),
  previewSeries: (body: RecurringRequest) => api<SeriesPreview>('/recurring-series/preview', 'POST', body),
  confirmSeries: (series: RecurringRequest, choices: OccurrenceChoice[]) =>
    api<Series>('/recurring-series', 'POST', { series, choices }),
  cancelSeries: (id: Id, reason?: string) =>
    api<Series>(`/recurring-series/${enc(id)}/cancel`, 'POST', { reason: reason || null }),
  cancelOccurrence: (id: Id, occurrenceId: Id, reason?: string) =>
    api<Series>(`/recurring-series/${enc(id)}/occurrences/${enc(occurrenceId)}/cancel`, 'POST', { reason: reason || null }),
};

const ops = (branch: Id, id: Id, action: string) => `/ops/branches/${enc(branch)}/bookings/${enc(id)}/${action}`;
export const staffApi = {
  collect: (branch: Id, id: Id, channel: string, observedAmount: string, evidenceRef: string) =>
    api<Booking>(ops(branch, id, 'collect'), 'POST', {channel, observedAmount, evidenceRef}),
  walkIn: (branch: Id, body: Record<string, unknown>) => api<Booking>(`/ops/branches/${enc(branch)}/walk-ins`, 'POST', body),
  action: (branch: Id, id: Id, action: 'collect' | 'check-in' | 'start-use' | 'check-out' | 'no-show') =>
    api<Booking>(ops(branch, id, action), 'POST'),
  replaceCourt: (branch: Id, id: Id, currentCourtId: Id, replacementCourtId: Id) =>
    api<Booking>(ops(branch, id, 'replace-court'), 'POST', { currentCourtId, replacementCourtId }),
};

export function newRequestId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

export const STATUS_LABEL: Record<string, string> = {
  requested: 'Đã gửi yêu cầu', held: 'Đang giữ sân', confirmed: 'Đã xác nhận', checked_in: 'Đã check-in',
  completed: 'Đã hoàn thành', cancelled: 'Đã hủy', no_show: 'Vắng mặt', expired: 'Hết hạn giữ',
};
/** StatusBadge uses hyphenated keys for a couple of booking statuses. */
export const badgeKey = (status: string) => status === 'checked_in' ? 'checked-in' : status === 'no_show' ? 'no-show' : status;

export const WEEKDAYS = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

export function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** 30-minute slots between 05:00 and 23:30 (server rejects times outside branch hours). */
export const HALF_HOURS = Array.from({ length: 38 }, (_, i) => addMinutes('05:00', i * 30));

export function isoWeekday(date: string) {
  const day = new Date(date + 'T00:00:00').getDay();
  return day === 0 ? 7 : day;
}

export function addDays(date: string, days: number) {
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const timeZone = 'Asia/Ho_Chi_Minh';
export const fmtDateTime = (iso?: string | null) => iso
  ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone }).format(new Date(iso)) : '—';
export const fmtDate = (date: string) => {
  const [y, m, d] = date.split('-');
  return `${WEEKDAYS[isoWeekday(date)]}, ${d}/${m}/${y}`;
};
export const slotText = (slot: Slot) => `${slot.startTime}–${slot.endTime} · ${fmtDate(slot.date)}`;
