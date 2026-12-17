import type { ReactNode } from 'react';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Layers,
  MapPin,
} from 'lucide-react';
import type { Hour } from '../api/tv2';
import { Button, StatusBadge } from '../components/ui/Primitives';
import { bookingCode, formatDateVN } from '../utils/format';

export type CoachProfile = {
  coachId: string;
  coachName: string;
  displayName: string;
  branchName: string;
  bio: string | null;
  specialization: string | null;
  experienceYears: number | null;
  phone: string;
  email: string;
  lastPayout?: string;
  lastReply?: string;
  hourlyPrice?: string | number | null;
};

export type CoachSession = {
  reservationId: string;
  bookingId: string;
  branchName: string;
  startsAt: string;
  endsAt: string;
  courts: string | null;
  status: string;
  hourlyPrice: string | null;
  confirmedFee: string | null;
  currency: string | null;
};

export type CoachPeriod = {
  period: string;
  currency: string | null;
  sessions: number;
  minutes: number;
  knownFeeTotal: string;
  missingFeeCount: number;
};

export const ZONE = 'Asia/Ho_Chi_Minh';
export const PAGE_SIZE = 20;

export const SHORT_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const FULL_WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

export const STATUS_LABELS: Record<string, string> = {
  confirmed: 'Đã xác nhận',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
  no_show: 'Vắng mặt',
};

export function isoDateInZone(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  return new Intl.DateTimeFormat('sv-SE', { timeZone: ZONE }).format(date);
}

export function timeInZone(isoTimestamp: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(isoTimestamp));
}

export function addDays(isoDate: string, offset: number): string {
  const dt = new Date(`${isoDate}T12:00:00+07:00`);
  dt.setUTCDate(dt.getUTCDate() + offset);
  return isoDateInZone(dt);
}

export function dayMetadata(isoDate: string) {
  const dt = new Date(`${isoDate}T12:00:00+07:00`);
  const jsDay = dt.getUTCDay();
  const isoWeekday = jsDay === 0 ? 7 : jsDay;
  return {
    jsDay,
    isoWeekday,
    shortWeekday: SHORT_WEEKDAYS[jsDay],
    fullWeekday: FULL_WEEKDAYS[jsDay],
    shortDate: isoDate.slice(8, 10) + '/' + isoDate.slice(5, 7),
  };
}

export function durationMinutes(startsAt: string, endsAt: string): number {
  return Math.max(0, Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000));
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0 phút';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (!hours) return `${mins} phút`;
  if (!mins) return `${hours} giờ`;
  return `${hours} giờ ${mins} phút`;
}

export function formatFee(value: string | number | null | undefined, currency: string | null | undefined): string {
  if (value == null || !currency) return 'Chưa xác định';
  return `${Number(value).toLocaleString('vi-VN')} ${currency}`;
}

export function formatHourRange(slot: Hour): string {
  return `${slot.openTime.slice(0, 5)}–${slot.closeTime.slice(0, 5)}`;
}

export function statusBadgeKey(status: string): string {
  return status === 'no_show' ? 'no-show' : status;
}

export function formatPeriodLabel(period: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(period)) {
    return formatDateVN(period);
  }
  if (/^\d{4}-\d{2}$/.test(period)) {
    const [year, month] = period.split('-');
    return `Tháng ${Number(month)}/${year}`;
  }
  return period;
}

export function CoachPageHeader({
  branchName,
  title,
  description,
  actions,
}: {
  branchName?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
      <div className="min-w-0 space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-control bg-brand-soft text-brand text-xs font-semibold border border-[#B8DFCE]">
          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{branchName ?? 'Không gian HLV'}</span>
        </div>
        <h1 className="text-2xl sm:text-[28px] font-bold text-ink tracking-tight">{title}</h1>
        <p className="text-sm text-ink-secondary">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}

export function CoachSessionCard({
  session,
  nowMs,
  showDate = false,
}: {
  session: CoachSession;
  nowMs?: number;
  showDate?: boolean;
}) {
  const startMs = Date.parse(session.startsAt);
  const endMs = Date.parse(session.endsAt);
  const mins = durationMinutes(session.startsAt, session.endsAt);
  const currentMs = nowMs ?? Date.now();
  const isLiveNow = session.status === 'confirmed' && currentMs >= startMs && currentMs < endMs;
  const isUpcomingSoon =
    session.status === 'confirmed' && startMs > currentMs && startMs - currentMs <= 60 * 60_000;
  const sessionDate = isoDateInZone(session.startsAt);

  return (
    <li
      className={`rounded-card border p-3.5 sm:p-4 transition-colors grid grid-cols-1 md:grid-cols-[minmax(9.5rem,auto)_minmax(0,1fr)_minmax(9rem,auto)] gap-3 md:items-center ${
        isLiveNow
          ? 'border-state-info-border bg-state-info-bg/35'
          : 'border-line bg-surface hover:border-line-strong hover:bg-surface-muted/25'
      }`}
    >
      <div className="space-y-1">
        {showDate && (
          <p className="text-xs font-semibold text-brand num-tabular">
            {dayMetadata(sessionDate).fullWeekday}, {formatDateVN(sessionDate)}
          </p>
        )}
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-ink num-tabular">
            {timeInZone(session.startsAt)} – {timeInZone(session.endsAt)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs text-ink-secondary num-tabular">
            <Clock3 className="w-3.5 h-3.5" aria-hidden="true" />
            {formatDuration(mins)}
          </span>
          {isLiveNow && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-state-info-bg text-state-info border border-state-info-border">
              Đang diễn ra
            </span>
          )}
          {isUpcomingSoon && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-brand-soft text-brand border border-[#B8DFCE]">
              Sắp bắt đầu
            </span>
          )}
        </div>
      </div>

      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-sm font-semibold text-ink num-tabular">
            Booking {bookingCode(session.bookingId)}
          </strong>
          <span className="text-xs text-ink-muted num-tabular">#{session.bookingId}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {session.branchName}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-ink">
            <Layers className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
            {session.courts ? `Sân ${session.courts}` : 'Chưa xếp sân'}
          </span>
        </div>
      </div>

      <div className="flex md:flex-col items-center md:items-end justify-between gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-line">
        <StatusBadge
          status={statusBadgeKey(session.status)}
          customLabel={STATUS_LABELS[session.status] ?? session.status}
          size="sm"
        />
        <div className="text-right">
          {session.confirmedFee != null && session.currency ? (
            <p className="text-sm font-bold text-ink num-tabular">
              {formatFee(session.confirmedFee, session.currency)}
            </p>
          ) : session.hourlyPrice != null ? (
            <p className="text-xs font-medium text-ink-secondary num-tabular">
              Đơn giá {Number(session.hourlyPrice).toLocaleString('vi-VN')} ₫/giờ
            </p>
          ) : (
            <p className="text-xs text-ink-muted">Chưa xác định phí</p>
          )}
        </div>
      </div>
    </li>
  );
}

export function CoachPagination({
  page,
  totalItems,
  onPageChange,
}: {
  page: number;
  totalItems: number;
  onPageChange: (next: number) => void;
}) {
  if (totalItems <= PAGE_SIZE && page === 0) return null;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const start = totalItems === 0 ? 0 : page * PAGE_SIZE + 1;
  const end = Math.min((page + 1) * PAGE_SIZE, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
      <p className="text-xs text-ink-secondary num-tabular">
        Hiển thị {start}–{end} trên {totalItems} buổi
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={!page}
          onClick={() => onPageChange(page - 1)}
          leftIcon={<ChevronLeft className="w-4 h-4" aria-hidden="true" />}
        >
          Trước
        </Button>
        <span className="px-2 text-xs font-semibold text-ink num-tabular">
          Trang {page + 1} / {totalPages}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={(page + 1) * PAGE_SIZE >= totalItems}
          onClick={() => onPageChange(page + 1)}
          rightIcon={<ChevronRight className="w-4 h-4" aria-hidden="true" />}
        >
          Sau
        </Button>
      </div>
    </div>
  );
}

export function CoachEmptyState({
  icon,
  title,
  description,
  actions,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="py-10 px-4 text-center flex flex-col items-center justify-center max-w-lg mx-auto">
      <div className="w-12 h-12 rounded-card bg-brand-soft text-brand flex items-center justify-center mb-3.5 border border-[#B8DFCE]">
        {icon ?? <CalendarCheck className="w-6 h-6" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="text-sm text-ink-secondary mt-1.5 leading-relaxed">{description}</p>
      {actions && <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">{actions}</div>}
    </div>
  );
}

export function CoachRowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse" role="status" aria-label="Đang tải dữ liệu…">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-20 rounded-card bg-surface-muted border border-line/60" />
      ))}
    </div>
  );
}
