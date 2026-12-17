import { DayGroup, PriceRule } from '../types/domain';

const vndFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

export const orderCode = (id: string | number) => 'ORD-' + String(id).padStart(6, '0');
export const transactionCode = (id: string | number) => 'GD-' + String(id).padStart(6, '0');
export const orderStatusLabels: Record<string, string> = {
  draft: 'Nháp', awaiting_collection: 'Chờ thu', collected: 'Đã thu',
  completed: 'Hoàn tất', cancelled: 'Đã hủy',
};

export const bookingCode = (id: string | number) => 'BK-' + String(id).padStart(6, '0');
export const seriesCode = (id: string | number) => 'LD-' + String(id).padStart(6, '0');

export function formatVND(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${vndFormatter.format(safe)}\u00A0đ`;
}

export function formatNumber(val: number): string {
  return vndFormatter.format(val);
}

export function formatDateVN(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(dt);
  }
  return isoDate;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutesToTime(hhmm: string, deltaMinutes: number): string {
  return minutesToTime(timeToMinutes(hhmm) + deltaMinutes);
}

export function getDayGroup(isoDate: string): DayGroup {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return 'weekday';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = dt.getDay(); // 0 = Sun, 6 = Sat
  return day === 0 || day === 6 ? 'weekend' : 'weekday';
}

export function getVietnameseWeekday(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return '';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const map = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  return map[dt.getDay()] || '';
}

export interface HalfHourBlockQuote {
  startTime: string;
  endTime: string;
  hourlyRate: number;
  blockPricePerCourt: number;
  blockTotal: number;
  isPeak: boolean;
}

export function generateHalfHourSlots(start = '06:00', end = '22:00'): string[] {
  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  const slots: string[] = [];
  for (let m = startMin; m < endMin; m += 30) {
    slots.push(minutesToTime(m));
  }
  return slots;
}

export function calculateDetailedQuote(params: {
  branchId: string;
  courtTypeId: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  courtCount: number;
  priceRules: PriceRule[];
}): {
  blocks: HalfHourBlockQuote[];
  totalCourtFee: number;
  hasMultiRateTransition: boolean;
} {
  const { branchId, courtTypeId, date, startTime, durationMinutes, courtCount, priceRules } = params;
  const dayGroup = getDayGroup(date);
  const startMin = timeToMinutes(startTime);
  const blockCount = Math.max(1, Math.floor(durationMinutes / 30));
  const blocks: HalfHourBlockQuote[] = [];
  const seenRates = new Set<number>();

  for (let i = 0; i < blockCount; i++) {
    const blockStartMin = startMin + i * 30;
    const blockEndMin = blockStartMin + 30;
    const rule = priceRules.find(
      (r) =>
        r.branchId === branchId &&
        r.courtTypeId === courtTypeId &&
        r.dayGroup === dayGroup &&
        timeToMinutes(r.startTime) <= blockStartMin &&
        timeToMinutes(r.endTime) >= blockEndMin
    );

    const hourlyRate = rule ? rule.pricePerHour : courtTypeId === 'ct-vip' ? 180000 : 110000;
    seenRates.add(hourlyRate);
    const blockPricePerCourt = Math.round(hourlyRate / 2);
    const blockTotal = blockPricePerCourt * courtCount;

    blocks.push({
      startTime: minutesToTime(blockStartMin),
      endTime: minutesToTime(blockEndMin),
      hourlyRate,
      blockPricePerCourt,
      blockTotal,
      isPeak: blockStartMin >= 17 * 60,
    });
  }

  const totalCourtFee = blocks.reduce((acc, b) => acc + b.blockTotal, 0);
  return {
    blocks,
    totalCourtFee,
    hasMultiRateTransition: seenRates.size > 1,
  };
}
