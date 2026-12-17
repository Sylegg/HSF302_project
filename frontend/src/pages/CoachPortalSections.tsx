import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock3,
  History,
  Mail,
  Phone,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { api, type Hour } from '../api/tv2';
import { Button, InlineBanner, TextInput } from '../components/ui/Primitives';
import { Time24Input } from '../components/ui/Time24Input';
import { formatDateVN, timeToMinutes } from '../utils/format';
import { VenueDateInput } from './tv2/Fields';
import { Notice, useWrite } from './tv2/Shared';
import {
  CoachEmptyState,
  CoachPageHeader,
  CoachPagination,
  CoachRowsSkeleton,
  CoachSessionCard,
  ZONE,
  addDays,
  formatDuration,
  formatFee,
  formatPeriodLabel,
  type CoachPeriod,
  type CoachProfile,
  type CoachSession,
} from './CoachPortalShared';
import { weekdays } from './WeeklyAvailabilityEditor';

/* =========================================================
   1. DASHBOARD (/coach)
========================================================= */
export function CoachDashboardSection({
  today,
  profile,
  stats,
  statsLoading,
  todaySessions,
  todayLoading,
  todayRefreshing,
  nextSessions,
  nextLoading,
  page,
  onPageChange,
  onRefresh,
}: {
  today: string;
  profile?: CoachProfile;
  stats?: CoachPeriod[];
  statsLoading: boolean;
  todaySessions?: { items: CoachSession[]; totalItems: number };
  todayLoading: boolean;
  todayRefreshing: boolean;
  nextSessions?: CoachSession[];
  nextLoading: boolean;
  page: number;
  onPageChange: (next: number) => void;
  onRefresh: () => void;
}) {
  const totalSessionsMonth = stats?.reduce((n, row) => n + row.sessions, 0) ?? 0;
  const totalMinutesMonth = stats?.reduce((n, row) => n + row.minutes, 0) ?? 0;
  const nowMs = Date.now();
  const nextSession = nextSessions?.[0];

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <header className="cp-hero">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-control text-xs font-semibold bg-white/10 text-[#B8E8C5] border border-white/15">
              {profile?.branchName ?? 'Không gian HLV'}
            </span>
            {profile?.experienceYears != null && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-control text-xs font-medium bg-white/10 text-white/90">
                {profile.experienceYears} năm kinh nghiệm
              </span>
            )}
          </div>
          <h1>{profile ? `Chào ${profile.displayName}` : 'Tổng quan'}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#CEE9DD]">
            <time dateTime={today}>
              {new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: ZONE }).format(new Date())}
            </time>
            {profile?.specialization && <span>· {profile.specialization}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Link
              to="/coach/schedule"
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-control bg-lime-ball text-ink text-[13px] font-semibold hover:bg-[#b8e722] transition-colors"
            >
              <CalendarDays className="w-4 h-4" aria-hidden="true" />
              <span>Xem lịch dạy</span>
            </Link>
            <Link
              to="/coach/availability"
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-control bg-white/10 text-white border border-white/20 text-[13px] font-medium hover:bg-white/15 transition-colors"
            >
              <CalendarRange className="w-4 h-4" aria-hidden="true" />
              <span>Cập nhật lịch rảnh</span>
            </Link>
          </div>
        </div>

        {profile && (
          <div className="cp-avatar">
            <UserRound aria-hidden="true" size={32} />
            <img
              alt={profile.displayName}
              src={`/api/v1/coach-avatars/${profile.coachId}`}
              onError={(e) => {
                e.currentTarget.hidden = true;
              }}
            />
          </div>
        )}
      </header>

      {/* Monthly KPI Metrics */}
      {statsLoading && !stats ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-pulse" role="status" aria-label="Đang tải thống kê…">
          {[1, 2, 3].map((n) => (
            <div key={n} className="cp-panel h-28 bg-surface-muted/60" />
          ))}
        </div>
      ) : (
        stats && (
          <section aria-label="Tháng hiện tại" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="cp-panel flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-ink-secondary">Buổi hoàn tất tháng này</p>
                <p className="text-2xl font-bold text-ink num-tabular tracking-tight">{totalSessionsMonth} buổi</p>
                <p className="text-xs text-ink-secondary">Tính từ đầu tháng đến hôm nay</p>
              </div>
              <div className="w-10 h-10 rounded-control bg-brand-soft text-brand flex items-center justify-center shrink-0">
                <CalendarDays className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>

            <div className="cp-panel flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-ink-secondary">Giờ đã huấn luyện</p>
                <p className="text-2xl font-bold text-ink num-tabular tracking-tight">
                  {formatDuration(totalMinutesMonth)}
                </p>
                <p className="text-xs text-ink-secondary">Theo thời gian dạy thực tế</p>
              </div>
              <div className="w-10 h-10 rounded-control bg-surface-muted text-ink-secondary flex items-center justify-center shrink-0">
                <Clock3 className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>

            <div className="cp-panel flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-ink-secondary">Phí khách thuê HLV</p>
                {stats.length ? (
                  stats.map((row) => (
                    <p
                      key={String(row.period) + String(row.currency)}
                      className="text-2xl font-bold text-ink num-tabular tracking-tight"
                    >
                      {formatFee(row.knownFeeTotal, row.currency)}
                      {row.missingFeeCount > 0 ? ' *' : ''}
                    </p>
                  ))
                ) : (
                  <p className="text-2xl font-bold text-ink num-tabular tracking-tight">0 ₫</p>
                )}
                <Link to="/coach/statistics" className="inline-block text-xs font-semibold text-brand hover:underline">
                  Xem chi tiết thống kê
                </Link>
              </div>
              <div className="w-10 h-10 rounded-control bg-brand-soft text-brand flex items-center justify-center shrink-0">
                <ReceiptText className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>
          </section>
        )
      )}

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_minmax(0,1fr)] gap-4 items-start">
        {/* Today's Schedule */}
        <section className="cp-panel space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-ink mb-0">Lịch hôm nay</h2>
              {todaySessions && (
                <span className="px-2 py-0.5 rounded-control text-xs font-semibold num-tabular bg-surface-muted text-ink-secondary border border-line">
                  {todaySessions.totalItems} buổi
                </span>
              )}
              {todayRefreshing && <span className="text-xs text-ink-secondary">Đang cập nhật…</span>}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={onRefresh}
                disabled={todayLoading || todayRefreshing}
                leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${todayRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />}
              >
                Làm mới
              </Button>
              <Link to="/coach/schedule" className="text-xs font-semibold text-brand hover:underline">
                Mở lịch dạy
              </Link>
            </div>
          </div>

          {todayLoading && !todaySessions ? (
            <CoachRowsSkeleton rows={2} />
          ) : todaySessions && todaySessions.items.length > 0 ? (
            <>
              <ul className="space-y-2.5">
                {todaySessions.items.map((session) => (
                  <CoachSessionCard key={session.reservationId} session={session} nowMs={nowMs} />
                ))}
              </ul>
              <CoachPagination page={page} totalItems={todaySessions.totalItems} onPageChange={onPageChange} />
            </>
          ) : (
            <CoachEmptyState
              title="Hôm nay chưa có buổi dạy nào"
              description="Xem lịch tuần hoặc cập nhật giờ rảnh."
              actions={
                <Link
                  to="/coach/schedule"
                  className="inline-flex items-center justify-center h-9 px-3.5 text-[13px] font-medium rounded-control bg-brand text-white hover:bg-brand-hover transition-colors"
                >
                  Xem lịch 7 ngày
                </Link>
              }
            />
          )}
        </section>

        {/* Next Session & Quick Profile Card */}
        <div className="space-y-4">
          <section className="cp-panel space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-line">
              <h2 className="text-base font-bold text-ink mb-0">Buổi tiếp theo</h2>
              <Link to="/coach/schedule" className="text-xs font-semibold text-brand hover:underline">
                Tất cả lịch sắp tới
              </Link>
            </div>

            {nextLoading && !nextSessions ? (
              <CoachRowsSkeleton rows={1} />
            ) : nextSession ? (
              <ul className="space-y-2">
                <CoachSessionCard session={nextSession} nowMs={nowMs} showDate />
              </ul>
            ) : (
              <div className="rounded-control bg-surface-muted/70 border border-line p-4 text-center space-y-1.5">
                <p className="text-sm font-medium text-ink">Chưa có buổi dạy sắp tới</p>

              </div>
            )}
          </section>

          {profile && (
            <section className="cp-panel space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-line">
                <h2 className="text-base font-bold text-ink mb-0">Thông tin giảng dạy</h2>
                <Link to="/coach/profile" className="text-xs font-semibold text-brand hover:underline">
                  Chỉnh sửa
                </Link>
              </div>
              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-secondary">Chi nhánh</dt>
                  <dd className="font-medium text-ink text-right">{profile.branchName}</dd>
                </div>
                {profile.hourlyPrice != null && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink-secondary">Phí chuẩn / giờ</dt>
                    <dd className="font-semibold text-brand num-tabular">
                      {Number(profile.hourlyPrice).toLocaleString('vi-VN')} ₫
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-secondary">Chuyên môn</dt>
                  <dd className="font-medium text-ink text-right truncate max-w-[14rem]">
                    {profile.specialization || 'Chưa cập nhật'}
                  </dd>
                </div>
              </dl>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   2. AVAILABILITY (/coach/availability)
========================================================= */
function nextSuggestedSlot(daySlots: Hour[], isoWeekday: number): Hour {
  if (daySlots.length === 0) {
    return { isoWeekday, openTime: '08:00', closeTime: '12:00' };
  }
  const sorted = [...daySlots].sort((a, b) => a.closeTime.localeCompare(b.closeTime));
  const lastCloseMin = timeToMinutes(sorted[sorted.length - 1].closeTime.slice(0, 5));
  if (lastCloseMin <= 18 * 60) {
    const startMin = Math.min(lastCloseMin + 60, 20 * 60);
    const endMin = Math.min(startMin + 180, 22 * 60);
    const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    if (endMin > startMin) {
      return { isoWeekday, openTime: fmt(startMin), closeTime: fmt(endMin) };
    }
  }
  return { isoWeekday, openTime: '08:00', closeTime: '12:00' };
}

export function CoachAvailabilitySection({
  profile,
  initialSlots,
  loading,
  refreshing,
  onRefresh,
  onSaved,
}: {
  profile?: CoachProfile;
  initialSlots?: Hour[];
  loading: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onSaved: () => void;
}) {
  const [slots, setSlots] = useState<Hour[]>(initialSlots ?? []);
  const [saved, setSaved] = useState(false);
  const save = useWrite();

  useEffect(() => {
    if (initialSlots) {
      setSlots(initialSlots);
    }
  }, [initialSlots]);

  const sorted = useMemo(
    () => [...slots].sort((a, b) => a.isoWeekday - b.isoWeekday || a.openTime.localeCompare(b.openTime)),
    [slots]
  );

  const invalid = sorted.find(
    (slot) => slot.openTime && slot.closeTime && slot.openTime.padEnd(8, ':00') >= slot.closeTime.padEnd(8, ':00')
  );
  const overlap = sorted.find(
    (slot, i) =>
      i > 0 &&
      sorted[i - 1].isoWeekday === slot.isoWeekday &&
      sorted[i - 1].closeTime.padEnd(8, ':00') > slot.openTime.padEnd(8, ':00')
  );
  const validationError = invalid
    ? `${weekdays[invalid.isoWeekday - 1]} cần giờ kết thúc sau giờ bắt đầu.`
    : overlap
    ? `Các khung giờ ${weekdays[overlap.isoWeekday - 1].toLowerCase()} đang bị trùng nhau.`
    : '';

  const isDirty = useMemo(() => {
    if (!initialSlots) return false;
    return JSON.stringify(slots) !== JSON.stringify(initialSlots);
  }, [slots, initialSlots]);

  const openDaysCount = useMemo(() => new Set(slots.map((s) => s.isoWeekday)).size, [slots]);
  const totalWeeklyMinutes = useMemo(
    () =>
      slots.reduce((sum, s) => {
        const diff = timeToMinutes(s.closeTime.slice(0, 5)) - timeToMinutes(s.openTime.slice(0, 5));
        return sum + Math.max(0, diff);
      }, 0),
    [slots]
  );

  const updateSlot = (index: number, next: Hour) => {
    setSaved(false);
    setSlots((prev) => prev.map((item, i) => (i === index ? next : item)));
  };

  const removeSlot = (index: number) => {
    setSaved(false);
    setSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const addSlotForDay = (dayNumber: number) => {
    setSaved(false);
    const daySlots = slots.filter((s) => s.isoWeekday === dayNumber);
    setSlots((prev) => [...prev, nextSuggestedSlot(daySlots, dayNumber)]);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (validationError) return;
    setSaved(false);
    void save.write(
      () => api('/coach/me/availability', 'PUT', { slots }),
      () => {
        setSaved(true);
        onSaved();
      }
    );
  };

  return (
    <div className="space-y-5">
      <CoachPageHeader
        branchName={profile?.branchName}
        title="Lịch rảnh"
        description="Chọn giờ nhận lịch mỗi tuần."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={onRefresh}
              disabled={loading || refreshing}
              leftIcon={<RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />}
            >
              Làm mới
            </Button>
            <Link
              to="/coach/schedule"
              className="inline-flex items-center justify-center gap-2 h-9 px-3.5 text-[13px] font-medium rounded-control bg-surface text-ink border border-line hover:bg-surface-muted hover:border-line-strong transition-colors"
            >
              <CalendarDays className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
              <span>Xem lịch dạy</span>
            </Link>
          </>
        }
      />

      {/* Weekly Summary KPIs */}
      <section aria-label="Tóm tắt lịch rảnh" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="cp-panel flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-secondary">Ngày mở lịch trong tuần</p>
            <p className="text-2xl font-bold text-ink num-tabular">{openDaysCount}/7 ngày</p>
            <p className="text-xs text-ink-secondary">
              {openDaysCount === 0 ? 'Chưa có ngày nào mở nhận lịch' : 'Sẵn sàng nhận đặt lịch'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-control bg-brand-soft text-brand flex items-center justify-center shrink-0">
            <CalendarRange className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="cp-panel flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-secondary">Số khung giờ đang cấu hình</p>
            <p className="text-2xl font-bold text-ink num-tabular">{slots.length} khung</p>
            <p className="text-xs text-ink-secondary">Tối đa nhiều khung mỗi ngày</p>
          </div>
          <div className="w-10 h-10 rounded-control bg-surface-muted text-ink-secondary flex items-center justify-center shrink-0">
            <CalendarCheck className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="cp-panel flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-secondary">Tổng quỹ giờ mỗi tuần</p>
            <p className="text-2xl font-bold text-ink num-tabular">{formatDuration(totalWeeklyMinutes)}</p>
            <p className="text-xs text-ink-secondary">Phải nằm trong giờ mở cửa chi nhánh</p>
          </div>
          <div className="w-10 h-10 rounded-control bg-brand-soft text-brand flex items-center justify-center shrink-0">
            <Clock3 className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </section>

      {loading && !initialSlots ? (
        <div className="cp-panel">
          <CoachRowsSkeleton rows={5} />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="cp-panel space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
            <div>
              <h2 className="text-base font-bold text-ink mb-0">Lịch rảnh hằng tuần</h2>

            </div>
            {isDirty && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-control text-xs font-semibold bg-state-warning-bg text-state-warning border border-state-warning-border">
                Có thay đổi chưa lưu
              </span>
            )}
          </div>

          <fieldset disabled={save.pending} className="min-w-0 divide-y divide-line">
            {weekdays.map((dayLabel, index) => {
              const dayNumber = index + 1;
              const dayEntries = slots
                .map((slot, slotIndex) => ({ slot, slotIndex }))
                .filter(({ slot }) => slot.isoWeekday === dayNumber);
              const isOpen = dayEntries.length > 0;

              return (
                <div
                  key={dayLabel}
                  className="py-3.5 first:pt-1 last:pb-1 grid grid-cols-1 md:grid-cols-[9.5rem_minmax(0,1fr)_auto] gap-3 md:items-start"
                >
                  <div className="flex items-center justify-between md:block space-y-1 pt-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${isOpen ? 'bg-brand' : 'bg-line-strong'}`}
                        aria-hidden="true"
                      />
                      <strong className="text-sm font-semibold text-ink">{dayLabel}</strong>
                    </div>
                    <p className="text-xs text-ink-secondary md:pl-4">
                      {isOpen ? `${dayEntries.length} khung giờ` : 'Nghỉ'}
                    </p>
                  </div>

                  <div className="min-w-0 space-y-2">
                    {dayEntries.length === 0 ? (
                      <div className="min-h-10 flex items-center text-xs text-ink-muted italic">
                        Chưa đăng ký khung giờ rảnh cho ngày này
                      </div>
                    ) : (
                      dayEntries.map(({ slot, slotIndex }) => {
                        const mins =
                          timeToMinutes(slot.closeTime.slice(0, 5)) - timeToMinutes(slot.openTime.slice(0, 5));
                        return (
                          <div
                            key={slotIndex}
                            className="flex flex-wrap items-center gap-2 p-2 rounded-control bg-surface-muted/50 border border-line"
                          >
                            <div className="flex items-center gap-2 flex-1 min-w-[14rem]">
                              <Time24Input
                                compact
                                label={`${dayLabel} bắt đầu`}
                                value={slot.openTime}
                                onChange={(time) => updateSlot(slotIndex, { ...slot, openTime: time })}
                              />
                              <span className="text-xs text-ink-secondary font-medium">đến</span>
                              <Time24Input
                                compact
                                label={`${dayLabel} kết thúc`}
                                value={slot.closeTime}
                                onChange={(time) => updateSlot(slotIndex, { ...slot, closeTime: time })}
                              />
                            </div>
                            <div className="flex items-center gap-2 ml-auto">
                              {mins > 0 && (
                                <span className="px-2 py-1 rounded bg-brand-soft text-brand text-xs font-semibold num-tabular">
                                  {formatDuration(mins)}
                                </span>
                              )}
                              <button
                                type="button"
                                aria-label={`Bỏ khung ${dayLabel} ${slot.openTime}`}
                                title="Xóa khung giờ"
                                onClick={() => removeSlot(slotIndex)}
                                className="cp-compact-btn h-9 w-9 inline-flex items-center justify-center rounded-control text-ink-secondary hover:bg-state-danger-bg hover:text-state-danger transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="flex items-center justify-end md:pt-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
                      disabled={slots.length >= 336}
                      onClick={() => addSlotForDay(dayNumber)}
                    >
                      Thêm giờ
                    </Button>
                  </div>
                </div>
              );
            })}
          </fieldset>

          {validationError && <InlineBanner tone="danger" title="Khung giờ chưa hợp lệ" description={validationError} />}
          <Notice error={save.error} />
          {saved && !isDirty && (
            <InlineBanner
              tone="success"
              title="Đã lưu lịch rảnh"
              description="Đã cập nhật lịch tuần."
            />
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-line">
            {isDirty && initialSlots && (
              <Button
                type="button"
                variant="ghost"
                size="md"
                disabled={save.pending}
                leftIcon={<RotateCcw className="w-4 h-4" aria-hidden="true" />}
                onClick={() => {
                  setSaved(false);
                  setSlots(initialSlots);
                }}
              >
                Khôi phục
              </Button>
            )}
            <Button type="submit" variant="primary" size="md" disabled={!!validationError} loading={save.pending}>
              Lưu lịch rảnh
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/* =========================================================
   4. STATISTICS (/coach/statistics)
========================================================= */
export function CoachStatisticsSection({
  today,
  from,
  to,
  onFromChange,
  onToChange,
  group,
  onGroupChange,
  profile,
  stats,
  loading,
  refreshing,
  onRefresh,
}: {
  today: string;
  from: string;
  to: string;
  onFromChange: (next: string) => void;
  onToChange: (next: string) => void;
  group: string;
  onGroupChange: (next: string) => void;
  profile?: CoachProfile;
  stats?: CoachPeriod[];
  loading: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const totalSessions = stats?.reduce((n, r) => n + r.sessions, 0) ?? 0;
  const totalMinutes = stats?.reduce((n, r) => n + r.minutes, 0) ?? 0;
  const maxMinutes = Math.max(1, ...(stats ?? []).map((r) => r.minutes));
  const missingCount = stats?.reduce((n, r) => n + r.missingFeeCount, 0) ?? 0;

  const feeTotalsByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stats ?? []) {
      if (!row.currency) continue;
      map.set(row.currency, (map.get(row.currency) ?? 0) + Number(row.knownFeeTotal || 0));
    }
    return Array.from(map.entries());
  }, [stats]);

  const monthStart = today.slice(0, 7) + '-01';
  const prevMonthEnd = addDays(monthStart, -1);
  const prevMonthStart = prevMonthEnd.slice(0, 7) + '-01';
  const yearStart = today.slice(0, 4) + '-01-01';

  const applyPreset = (nextFrom: string, nextTo: string, nextGroup?: string) => {
    onFromChange(nextFrom);
    onToChange(nextTo);
    if (nextGroup) onGroupChange(nextGroup);
  };

  return (
    <div className="space-y-5">
      <CoachPageHeader
        branchName={profile?.branchName}
        title="Thống kê"
        description="Buổi hoàn tất, giờ dạy và phí thuê."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={onRefresh}
              disabled={loading || refreshing}
              leftIcon={<RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />}
            >
              Làm mới
            </Button>
            <Link
              to={`/coach/income?history=1&from=${from}&to=${to}`}
              className="inline-flex items-center justify-center gap-2 h-9 px-3.5 text-[13px] font-medium rounded-control bg-surface text-ink border border-line hover:bg-surface-muted hover:border-line-strong transition-colors"
            >
              <History className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
              <span>Xem lịch sử</span>
            </Link>
          </>
        }
      />

      {/* Filter Toolbar */}
      <section aria-label="Bộ lọc thống kê" className="cp-panel space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-ink-secondary">Nhóm theo</span>
              <div
                role="group"
                aria-label="Nhóm thống kê"
                className="inline-flex items-center p-1 rounded-control bg-surface-muted border border-line h-10"
              >
                <button
                  type="button"
                  aria-pressed={group === 'day'}
                  onClick={() => onGroupChange('day')}
                  className={`cp-compact-btn px-3 h-8 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer ${
                    group === 'day' ? 'bg-surface text-ink shadow-card' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Theo ngày
                </button>
                <button
                  type="button"
                  aria-pressed={group === 'month'}
                  onClick={() => onGroupChange('month')}
                  className={`cp-compact-btn px-3 h-8 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer ${
                    group === 'month' ? 'bg-surface text-ink shadow-card' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Theo tháng
                </button>
              </div>
            </div>

            <div className="w-44 max-w-full">
              <VenueDateInput label="Từ ngày" value={from} max={to || undefined} required={false} onChange={onFromChange} />
            </div>
            <div className="w-44 max-w-full">
              <VenueDateInput label="Đến ngày" value={to} min={from || undefined} required={false} onChange={onToChange} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-ink-secondary mr-1">Kỳ nhanh:</span>
            <Button size="sm" variant="secondary" onClick={() => applyPreset(monthStart, today, 'day')}>
              Tháng này
            </Button>
            <Button size="sm" variant="secondary" onClick={() => applyPreset(prevMonthStart, prevMonthEnd, 'day')}>
              Tháng trước
            </Button>
            <Button size="sm" variant="secondary" onClick={() => applyPreset(addDays(today, -89), today, 'month')}>
              90 ngày
            </Button>
            <Button size="sm" variant="secondary" onClick={() => applyPreset(yearStart, today, 'month')}>
              Từ đầu năm
            </Button>
          </div>
        </div>
      </section>

      {/* Summary KPIs */}
      <section aria-label="Tổng hợp thống kê" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="cp-panel flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-secondary">Tổng buổi hoàn tất</p>
            <p className="text-2xl font-bold text-ink num-tabular">{stats ? `${totalSessions} buổi` : '—'}</p>
            <p className="text-xs text-ink-secondary num-tabular">
              {from && to ? `${formatDateVN(from)} – ${formatDateVN(to)}` : 'Chưa đủ mốc ngày'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-control bg-brand-soft text-brand flex items-center justify-center shrink-0">
            <CalendarCheck className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="cp-panel flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-secondary">Tổng thời lượng giảng dạy</p>
            <p className="text-2xl font-bold text-ink num-tabular">{stats ? formatDuration(totalMinutes) : '—'}</p>
            <p className="text-xs text-ink-secondary">
              {totalSessions > 0
                ? `Trung bình ${Math.round(totalMinutes / totalSessions)} phút/buổi`
                : 'Chưa có dữ liệu hoàn tất'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-control bg-surface-muted text-ink-secondary flex items-center justify-center shrink-0">
            <Clock3 className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="cp-panel flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-secondary">Phí khách thuê HLV</p>
            {feeTotalsByCurrency.length > 0 ? (
              feeTotalsByCurrency.map(([currency, amount]) => (
                <p key={currency} className="text-2xl font-bold text-ink num-tabular">
                  {amount.toLocaleString('vi-VN')} {currency}
                </p>
              ))
            ) : (
              <p className="text-2xl font-bold text-ink num-tabular">{stats ? '0 ₫' : '—'}</p>
            )}
            <p className="text-xs text-ink-secondary">
              {missingCount > 0 ? `${missingCount} buổi chưa có dữ liệu phí` : 'Phí trước khi chia thù lao'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-control bg-brand-soft text-brand flex items-center justify-center shrink-0">
            <ReceiptText className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* Chart + Breakdown */}
      <section className="cp-panel space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
          <div>
            <h2 className="text-base font-bold text-ink mb-0">Giờ theo lịch đã hoàn tất và phí phát sinh</h2>
            {from && to && (
              <p className="text-xs text-ink-secondary mt-0.5 num-tabular">
                Khoảng {formatDateVN(from)} – {formatDateVN(to)} · Nhóm theo {group === 'day' ? 'ngày' : 'tháng'}
              </p>
            )}
          </div>
          {refreshing && <span className="text-xs text-ink-secondary">Đang cập nhật…</span>}
        </div>

        {loading && !stats ? (
          <CoachRowsSkeleton rows={3} />
        ) : !from || !to ? (
          <CoachEmptyState
            title="Chọn khoảng ngày hợp lệ"
            description="Chọn ngày bắt đầu và kết thúc."
            actions={
              <Button size="sm" variant="secondary" onClick={() => applyPreset(monthStart, today, 'month')}>
                Xem tháng này
              </Button>
            }
          />
        ) : !stats || stats.length === 0 ? (
          <CoachEmptyState
            icon={<BarChart3 className="w-6 h-6" aria-hidden="true" />}
            title="Chưa có dữ liệu hoàn tất trong khoảng này"
            description="Thử chọn khoảng ngày khác."
            actions={
              <Button size="sm" variant="primary" onClick={() => applyPreset(yearStart, today, 'month')}>
                Xem từ đầu năm
              </Button>
            }
          />
        ) : (
          <>
            {/* Visual Horizontal Bar Chart */}
            <div className="space-y-3" aria-label="So sánh thời lượng theo kỳ">
              {stats.map((row) => (
                <div
                  key={`${row.period}:${row.currency}`}
                  className="grid grid-cols-1 sm:grid-cols-[9rem_minmax(0,1fr)_8.5rem] items-center gap-2 sm:gap-4 text-sm"
                >
                  <div className="flex items-center justify-between sm:block">
                    <span className="font-semibold text-ink num-tabular">{formatPeriodLabel(row.period)}</span>
                    <span className="sm:hidden text-xs text-ink-secondary num-tabular">{row.sessions} buổi</span>
                  </div>
                  <div className="h-3 rounded-control bg-surface-muted overflow-hidden border border-line/60">
                    <div
                      className="h-full rounded-control bg-brand transition-[width] duration-300"
                      style={{ width: `${Math.max(4, (100 * row.minutes) / maxMinutes)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-2 text-xs num-tabular">
                    <span className="hidden sm:inline text-ink-secondary">{row.sessions} buổi ·</span>
                    <strong className="text-ink font-semibold">{formatDuration(row.minutes)}</strong>
                  </div>
                </div>
              ))}
            </div>

            {/* Detailed Table */}
            <div className="overflow-x-auto rounded-card border border-line">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                    <th className="px-4 py-2.5">Kỳ</th>
                    <th className="px-4 py-2.5 text-right">Số buổi</th>
                    <th className="px-4 py-2.5 text-right">Thời lượng</th>
                    <th className="px-4 py-2.5 text-right">Phí phát sinh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {stats.map((row) => (
                    <tr key={`${row.period}:${row.currency}`} className="hover:bg-surface-muted/40">
                      <td className="px-4 py-3 font-semibold text-ink num-tabular">
                        {formatPeriodLabel(row.period)}
                      </td>
                      <td className="px-4 py-3 text-right num-tabular text-ink">{row.sessions} buổi</td>
                      <td className="px-4 py-3 text-right num-tabular text-ink">{formatDuration(row.minutes)}</td>
                      <td className="px-4 py-3 text-right num-tabular">
                        <span className="font-semibold text-ink">
                          {formatFee(row.knownFeeTotal, row.currency)}
                        </span>
                        {row.missingFeeCount > 0 && (
                          <span className="ml-2 inline-flex px-1.5 py-0.5 rounded text-[11px] font-medium bg-state-warning-bg text-state-warning border border-state-warning-border">
                            thiếu {row.missingFeeCount}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <p className="text-xs text-ink-secondary border-t border-line pt-3">
          Phí thuê trước đối soát.
        </p>
      </section>
    </div>
  );
}

/* =========================================================
   5. PROFILE (/coach/profile)
========================================================= */
export function CoachProfileSection({
  profile,
  loading,
  onProfileSaved,
}: {
  profile?: CoachProfile;
  loading: boolean;
  onProfileSaved: () => void;
}) {
  const avatarSave = useWrite();
  const profileSave = useWrite();
  const [avatarRevision, setAvatarRevision] = useState(0);
  const [avatarSaved, setAvatarSaved] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [experienceYears, setExperienceYears] = useState(
    profile?.experienceYears != null ? String(profile.experienceYears) : ''
  );
  const [specialization, setSpecialization] = useState(profile?.specialization ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setExperienceYears(profile.experienceYears != null ? String(profile.experienceYears) : '');
    setSpecialization(profile.specialization ?? '');
    setBio(profile.bio ?? '');
  }, [profile]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileSaved(false);
    void profileSave.write(
      () =>
        api('/coach/me/profile', 'PUT', {
          displayName,
          bio,
          specialization,
          experienceYears: experienceYears === '' ? null : Number(experienceYears),
        }),
      () => {
        onProfileSaved();
        setProfileSaved(true);
      }
    );
  };

  return (
    <div className="space-y-5">
      <CoachPageHeader
        branchName={profile?.branchName}
        title="Hồ sơ"
        description="Hồ sơ hiển thị khi đặt HLV."
      />

      {loading && !profile ? (
        <div className="cp-panel">
          <CoachRowsSkeleton rows={3} />
        </div>
      ) : (
        profile && (
          <div className="grid grid-cols-1 lg:grid-cols-[20rem_minmax(0,1fr)] gap-5 items-start">
            {/* Left Card: Avatar & Read-only Identity */}
            <aside className="cp-panel space-y-5">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="relative w-24 h-24 rounded-full bg-brand-soft border-2 border-[#B8DFCE] flex items-center justify-center overflow-hidden text-brand">
                  <UserRound className="w-10 h-10" aria-hidden="true" />
                  <img
                    key={`${profile.coachId}:${avatarRevision}`}
                    src={`/api/v1/coach-avatars/${profile.coachId}?v=${avatarRevision}`}
                    alt="Ảnh HLV"
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                </div>

                <div>
                  <h2 className="text-base font-bold text-ink mb-0">{profile.displayName}</h2>
                  <p className="text-xs text-ink-secondary mt-0.5">{profile.coachName}</p>
                </div>

                <label className="inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-control bg-surface border border-line text-[13px] font-medium text-ink hover:bg-surface-muted hover:border-line-strong transition-colors cursor-pointer">
                  <Upload className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                  <span>{avatarSave.pending ? 'Đang tải ảnh…' : 'Đổi ảnh đại diện'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    disabled={avatarSave.pending}
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setAvatarSaved(false);
                      void avatarSave.write(
                        async () => {
                          if (file.size > 1048576 || !['image/jpeg', 'image/png'].includes(file.type)) {
                            throw Error('Chọn ảnh PNG hoặc JPEG dưới 1 MB.');
                          }
                          const data = new FormData();
                          data.append('file', file);
                          await api('/coach/me/avatar', 'PUT', data);
                        },
                        () => {
                          setAvatarRevision((v) => v + 1);
                          setAvatarSaved(true);
                        }
                      );
                    }}
                  />
                </label>
                <p className="text-[11px] text-ink-muted">Định dạng PNG hoặc JPEG, tối đa 1 MB.</p>
                <Notice error={avatarSave.error} />
                {avatarSaved && (
                  <p role="status" className="inline-flex items-center gap-1 text-xs font-semibold text-state-success">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Đã cập nhật ảnh
                  </p>
                )}
              </div>

              <div className="border-t border-line pt-4 space-y-2.5 text-sm">
                <div className="flex items-start gap-2.5">
                  <Building2 className="w-4 h-4 text-ink-secondary shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-[11px] text-ink-muted">Chi nhánh công tác</span>
                    <span className="text-ink font-medium">{profile.branchName}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-ink-secondary shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-[11px] text-ink-muted">Email</span>
                    <span className="text-ink font-medium break-all">{profile.email}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-ink-secondary shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-[11px] text-ink-muted">Số điện thoại</span>
                    <span className="text-ink font-medium num-tabular">{profile.phone}</span>
                  </div>
                </div>

                {profile.hourlyPrice != null && (
                  <div className="flex items-start gap-2.5">
                    <Briefcase className="w-4 h-4 text-ink-secondary shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="block text-[11px] text-ink-muted">Mức phí giảng dạy</span>
                      <span className="text-brand font-semibold num-tabular">
                        {Number(profile.hourlyPrice).toLocaleString('vi-VN')} ₫/giờ
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </aside>

            {/* Right Card: Editable Profile Form */}
            <section className="cp-panel">
              <div className="pb-3 mb-4 border-b border-line flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink mb-0">Thông tin hiển thị</h2>

                </div>
                <Award className="w-5 h-5 text-brand shrink-0 hidden sm:block" aria-hidden="true" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <TextInput
                    name="displayName"
                    label="Tên hiển thị"
                    required
                    minLength={2}
                    maxLength={100}
                    value={displayName}
                    onChange={(e) => {
                      setProfileSaved(false);
                      setDisplayName(e.target.value);
                    }}
                  />
                  <TextInput
                    name="experienceYears"
                    label="Kinh nghiệm (năm)"
                    type="number"
                    min={0}
                    max={80}
                    value={experienceYears}
                    onChange={(e) => {
                      setProfileSaved(false);
                      setExperienceYears(e.target.value);
                    }}
                  />
                </div>

                <TextInput
                  name="specialization"
                  label="Chuyên môn"
                  maxLength={160}
                  placeholder="Ví dụ: Kỹ thuật cơ bản, chiến thuật đánh đôi, nâng cao phản xạ…"
                  value={specialization}
                  onChange={(e) => {
                    setProfileSaved(false);
                    setSpecialization(e.target.value);
                  }}
                />

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="coach-bio" className="block text-sm font-medium text-ink">
                      Giới thiệu bản thân
                    </label>
                    <span className="text-xs text-ink-muted num-tabular">{bio.length}/1000</span>
                  </div>
                  <textarea
                    id="coach-bio"
                    name="bio"
                    rows={4}
                    maxLength={1000}
                    placeholder="Chia sẻ kinh nghiệm thi đấu, chứng chỉ hoặc phong cách huấn luyện của bạn…"
                    value={bio}
                    onChange={(e) => {
                      setProfileSaved(false);
                      setBio(e.target.value);
                    }}
                    className="w-full rounded-control bg-surface border border-line hover:border-line-strong focus:border-brand px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted transition-colors resize-y"
                  />
                </div>

                <Notice error={profileSave.error} />
                {profileSaved && (
                  <InlineBanner
                    tone="success"
                    title="Đã lưu hồ sơ"
                    description="Đã cập nhật hồ sơ."
                  />
                )}

                <div className="flex items-center justify-end gap-3 pt-2 border-t border-line">
                  <Button type="submit" variant="primary" size="md" loading={profileSave.pending}>
                    Lưu hồ sơ
                  </Button>
                </div>
              </form>
            </section>
          </div>
        )
      )}
    </div>
  );
}
