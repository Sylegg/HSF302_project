import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock3,
  RefreshCw,
} from 'lucide-react';
import type { Hour } from '../api/tv2';
import { Button } from '../components/ui/Primitives';
import { VenueDateInput } from './tv2/Fields';
import { formatDateVN } from '../utils/format';
import {
  CoachEmptyState,
  CoachPageHeader,
  CoachPagination,
  CoachRowsSkeleton,
  CoachSessionCard,
  PAGE_SIZE,
  addDays,
  dayMetadata,
  durationMinutes,
  formatDuration,
  formatHourRange,
  isoDateInZone,
  type CoachProfile,
  type CoachSession,
} from './CoachPortalShared';

type CoachScheduleSectionProps = {
  today: string;
  date: string;
  onDateChange: (next: string) => void;
  week: boolean;
  onWeekChange: (next: boolean) => void;
  page: number;
  onPageChange: (next: number) => void;
  profile?: CoachProfile;
  sessions?: { items: CoachSession[]; totalItems: number };
  loading: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  availabilitySlots?: Hour[];
  availabilityLoading?: boolean;
};

export function CoachScheduleSection({
  today,
  date,
  onDateChange,
  week,
  onWeekChange,
  page,
  onPageChange,
  profile,
  sessions,
  loading,
  refreshing,
  onRefresh,
  availabilitySlots,
  availabilityLoading,
}: CoachScheduleSectionProps) {
  const [focusedDay, setFocusedDay] = useState<string | null>(null);
  const activeDate = date || today;

  const rangeDays = useMemo(() => {
    const count = week ? 7 : 1;
    return Array.from({ length: count }, (_, idx) => addDays(activeDate, idx));
  }, [activeDate, week]);

  const endDate = rangeDays[rangeDays.length - 1];

  const availabilityByWeekday = useMemo(() => {
    const map = new Map<number, Hour[]>();
    for (const slot of availabilitySlots ?? []) {
      const list = map.get(slot.isoWeekday) ?? [];
      list.push(slot);
      map.set(slot.isoWeekday, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.openTime.localeCompare(b.openTime));
    }
    return map;
  }, [availabilitySlots]);

  const allItems = sessions?.items ?? [];
  const totalItems = sessions?.totalItems ?? 0;
  const isPaginated = totalItems > PAGE_SIZE;

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, CoachSession[]>();
    for (const item of allItems) {
      const key = isoDateInZone(item.startsAt);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  }, [allItems]);

  const effectiveFocusedDay =
    week && !isPaginated && focusedDay && rangeDays.includes(focusedDay) ? focusedDay : null;

  const visibleItems = useMemo(() => {
    if (!effectiveFocusedDay) return allItems;
    return sessionsByDay.get(effectiveFocusedDay) ?? [];
  }, [allItems, effectiveFocusedDay, sessionsByDay]);

  const groupedVisibleDays = useMemo(() => {
    const map = new Map<string, CoachSession[]>();
    for (const item of visibleItems) {
      const key = isoDateInZone(item.startsAt);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [visibleItems]);

  const totalMinutesOnPage = useMemo(
    () => allItems.reduce((sum, item) => sum + durationMinutes(item.startsAt, item.endsAt), 0),
    [allItems]
  );

  const selectedDayMeta = dayMetadata(activeDate);
  const selectedDaySlots = availabilityByWeekday.get(selectedDayMeta.isoWeekday) ?? [];
  const openDaysInRange = useMemo(
    () => rangeDays.filter((d) => (availabilityByWeekday.get(dayMetadata(d).isoWeekday) ?? []).length > 0).length,
    [rangeDays, availabilityByWeekday]
  );

  const rangeLabel = week
    ? `${formatDateVN(activeDate)} – ${formatDateVN(endDate)}`
    : `${selectedDayMeta.fullWeekday}, ${formatDateVN(activeDate)}`;

  const shiftRange = (direction: -1 | 1) => {
    setFocusedDay(null);
    onDateChange(addDays(activeDate, direction * (week ? 7 : 1)));
  };

  const handleSelectWeekMode = (nextWeek: boolean) => {
    if (nextWeek === week) return;
    setFocusedDay(null);
    onWeekChange(nextWeek);
  };

  const handleDayPillClick = (dayIso: string) => {
    if (isPaginated) {
      setFocusedDay(null);
      onDateChange(dayIso);
      onWeekChange(false);
      return;
    }
    setFocusedDay((prev) => (prev === dayIso ? null : dayIso));
  };

  const nowMs = Date.now();

  return (
    <div className="space-y-5">
      <CoachPageHeader
        branchName={profile?.branchName}
        title="Lịch dạy"
        description="Theo dõi các buổi huấn luyện đã xác nhận theo ngày hoặc 7 ngày và đối chiếu khung giờ rảnh."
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
              to="/coach/availability"
              className="inline-flex items-center justify-center gap-2 h-9 px-3.5 text-[13px] font-medium rounded-control bg-surface text-ink border border-line hover:bg-surface-muted hover:border-line-strong transition-colors"
            >
              <CalendarRange className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
              <span>Quản lý lịch rảnh</span>
            </Link>
          </>
        }
      />

      {/* Filter & Navigation Toolbar */}
      <section aria-label="Bộ lọc thời gian lịch dạy" className="cp-panel">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-ink-secondary">Chế độ xem</span>
              <div
                role="group"
                aria-label="Chế độ xem lịch"
                className="inline-flex items-center p-1 rounded-control bg-surface-muted border border-line h-10"
              >
                <button
                  type="button"
                  aria-pressed={!week}
                  onClick={() => handleSelectWeekMode(false)}
                  className={`cp-compact-btn px-3 h-8 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer ${
                    !week ? 'bg-surface text-ink shadow-card' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Theo ngày
                </button>
                <button
                  type="button"
                  aria-pressed={week}
                  onClick={() => handleSelectWeekMode(true)}
                  className={`cp-compact-btn px-3 h-8 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer ${
                    week ? 'bg-surface text-ink shadow-card' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Xem 7 ngày
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <button
                type="button"
                onClick={() => shiftRange(-1)}
                aria-label={week ? '7 ngày trước' : 'Ngày trước'}
                title={week ? 'Lùi 7 ngày' : 'Ngày trước'}
                className="h-10 w-10 inline-flex items-center justify-center rounded-control border border-line bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted hover:border-line-strong transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="w-44 max-w-full">
                <VenueDateInput
                  label={week ? 'Ngày bắt đầu' : 'Ngày xem'}
                  value={date}
                  required={false}
                  onChange={(next) => {
                    setFocusedDay(null);
                    onDateChange(next);
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => shiftRange(1)}
                aria-label={week ? '7 ngày tiếp theo' : 'Ngày kế tiếp'}
                title={week ? 'Tiến 7 ngày' : 'Ngày kế tiếp'}
                className="h-10 w-10 inline-flex items-center justify-center rounded-control border border-line bg-surface text-ink-secondary hover:text-ink hover:bg-surface-muted hover:border-line-strong transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <Button
                variant={activeDate === today ? 'primary' : 'secondary'}
                size="md"
                onClick={() => {
                  setFocusedDay(null);
                  onDateChange(today);
                }}
              >
                Hôm nay
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary bg-surface-muted/80 border border-line rounded-control px-3 py-2 self-start xl:self-end">
            <CalendarDays className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <span className="font-medium text-ink num-tabular">{rangeLabel}</span>
            {activeDate === today && !week && (
              <span className="px-1.5 py-0.5 rounded bg-brand-soft text-brand font-semibold text-[11px]">
                Hôm nay
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Summary KPI Cards */}
      <section aria-label="Tóm tắt lịch dạy" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="cp-panel flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-ink-secondary">Buổi dạy trong khoảng</p>
            <p className="text-2xl font-bold text-ink num-tabular tracking-tight">
              {sessions ? `${totalItems} buổi` : '—'}
            </p>
            <p className="text-xs text-ink-secondary">
              {week ? 'Tổng trong 7 ngày đã chọn' : activeDate === today ? 'Trong hôm nay' : 'Trong ngày đã chọn'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-control bg-brand-soft text-brand flex items-center justify-center shrink-0">
            <CalendarCheck className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="cp-panel flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-ink-secondary">Tổng thời lượng</p>
            <p className="text-2xl font-bold text-ink num-tabular tracking-tight">
              {sessions ? formatDuration(totalMinutesOnPage) : '—'}
            </p>
            <p className="text-xs text-ink-secondary">
              {isPaginated ? `Tính trên ${allItems.length} buổi ở trang này` : 'Theo các buổi đã xác nhận'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-control bg-surface-muted text-ink-secondary flex items-center justify-center shrink-0">
            <Clock3 className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="cp-panel flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-ink-secondary">
              {week ? 'Lịch rảnh trong 7 ngày' : `Lịch rảnh ${selectedDayMeta.fullWeekday.toLowerCase()}`}
            </p>
            {availabilityLoading ? (
              <p className="text-sm font-medium text-ink-muted py-1">Đang tải lịch rảnh…</p>
            ) : week ? (
              <>
                <p className="text-2xl font-bold text-ink num-tabular tracking-tight">
                  {openDaysInRange}/7 ngày
                </p>
                <p className="text-xs text-ink-secondary">
                  {openDaysInRange > 0 ? 'Có khung giờ mở nhận học viên' : 'Chưa mở khung giờ rảnh'}
                </p>
              </>
            ) : (
              <>
                <p className="text-base sm:text-lg font-bold text-ink num-tabular leading-snug pt-0.5">
                  {selectedDaySlots.length > 0
                    ? selectedDaySlots.map(formatHourRange).join(' · ')
                    : 'Chưa mở lịch rảnh'}
                </p>
                <Link
                  to="/coach/availability"
                  className="inline-block text-xs font-semibold text-brand hover:underline"
                >
                  Chỉnh sửa lịch rảnh
                </Link>
              </>
            )}
          </div>
          <div className="w-10 h-10 rounded-control bg-brand-soft text-brand flex items-center justify-center shrink-0">
            <CalendarRange className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* Interactive 7-Day Strip */}
      {week && (
        <section aria-label="Tổng quan 7 ngày" className="cp-panel space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink mb-0">Chọn nhanh theo ngày</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                {isPaginated
                  ? 'Bấm vào một ngày để xem toàn bộ buổi dạy của riêng ngày đó.'
                  : 'Bấm vào một ngày để lọc nhanh danh sách bên dưới; bấm lại để xem cả 7 ngày.'}
              </p>
            </div>
            {effectiveFocusedDay && (
              <Button variant="ghost" size="sm" onClick={() => setFocusedDay(null)}>
                Hiện cả 7 ngày
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {rangeDays.map((dayIso) => {
              const meta = dayMetadata(dayIso);
              const count = sessionsByDay.get(dayIso)?.length ?? 0;
              const slots = availabilityByWeekday.get(meta.isoWeekday) ?? [];
              const isToday = dayIso === today;
              const isFocused = effectiveFocusedDay === dayIso;
              return (
                <button
                  key={dayIso}
                  type="button"
                  aria-pressed={isFocused}
                  onClick={() => handleDayPillClick(dayIso)}
                  className={`cp-compact-btn text-left p-2.5 rounded-card border transition-colors cursor-pointer flex flex-col justify-between gap-2 min-h-[78px] ${
                    isFocused
                      ? 'bg-brand text-white border-brand shadow-card'
                      : isToday
                      ? 'bg-brand-soft/60 border-[#9AD1BA] hover:bg-brand-soft'
                      : 'bg-surface border-line hover:border-line-strong hover:bg-surface-muted/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <span
                      className={`text-xs font-semibold ${
                        isFocused ? 'text-white/90' : isToday ? 'text-brand' : 'text-ink-secondary'
                      }`}
                    >
                      {meta.shortWeekday} · {meta.shortDate}
                    </span>
                    <span
                      title={slots.length > 0 ? `Rảnh: ${slots.map(formatHourRange).join(', ')}` : 'Không có lịch rảnh'}
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isFocused
                          ? slots.length > 0
                            ? 'bg-lime-ball'
                            : 'bg-white/40'
                          : slots.length > 0
                          ? 'bg-brand'
                          : 'bg-line-strong'
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-xs font-semibold num-tabular px-2 py-0.5 rounded-control ${
                        isFocused
                          ? 'bg-white/20 text-white'
                          : count > 0
                          ? 'bg-brand-soft text-brand'
                          : 'bg-surface-muted text-ink-muted'
                      }`}
                    >
                      {count > 0 ? `${count} buổi` : 'Trống'}
                    </span>
                    {isToday && (
                      <span className={`text-[10px] font-semibold ${isFocused ? 'text-lime-ball' : 'text-brand'}`}>
                        Hôm nay
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Schedule Agenda Panel */}
      <section className="cp-panel space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-line">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-ink mb-0">Lịch dạy cá nhân</h2>
            {sessions && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-control text-xs font-semibold num-tabular bg-surface-muted text-ink-secondary border border-line">
                {effectiveFocusedDay
                  ? `${visibleItems.length} buổi ngày ${dayMetadata(effectiveFocusedDay).shortDate}`
                  : `${totalItems} buổi`}
              </span>
            )}
            {refreshing && (
              <span role="status" className="text-xs text-ink-secondary">
                Đang cập nhật…
              </span>
            )}
          </div>

          {!week && !availabilityLoading && (
            <div className="flex items-center gap-2 text-xs text-ink-secondary">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  selectedDaySlots.length > 0 ? 'bg-brand' : 'bg-line-strong'
                }`}
                aria-hidden="true"
              />
              <span>
                {selectedDaySlots.length > 0
                  ? `Khung giờ rảnh: ${selectedDaySlots.map(formatHourRange).join(', ')}`
                  : 'Ngày này chưa đăng ký khung giờ rảnh'}
              </span>
            </div>
          )}
        </div>

        {loading && !sessions ? (
          <CoachRowsSkeleton rows={3} />
        ) : !date ? (
          <CoachEmptyState
            title="Chưa chọn ngày hợp lệ"
            description="Nhập ngày theo dạng dd/MM/yyyy hoặc bấm Hôm nay để xem lịch dạy."
            actions={
              <Button variant="secondary" size="sm" onClick={() => onDateChange(today)}>
                Về hôm nay
              </Button>
            }
          />
        ) : visibleItems.length === 0 ? (
          <CoachEmptyState
            title={
              effectiveFocusedDay
                ? `Không có buổi dạy vào ${dayMetadata(effectiveFocusedDay).fullWeekday}, ${formatDateVN(effectiveFocusedDay)}`
                : week
                ? `Không có buổi dạy trong khoảng ${formatDateVN(activeDate)} – ${formatDateVN(endDate)}`
                : `Không có buổi dạy vào ${selectedDayMeta.fullWeekday}, ${formatDateVN(activeDate)}`
            }
            description={
              !week && selectedDaySlots.length > 0
                ? `Bạn đã mở lịch rảnh khung ${selectedDaySlots.map(formatHourRange).join(', ')}. Các lượt đặt sân kèm huấn luyện viên mới sẽ tự động hiển thị tại đây.`
                : !week && selectedDaySlots.length === 0 && !availabilityLoading
                ? 'Bạn chưa đăng ký khung giờ rảnh cho ngày này. Hãy cập nhật lịch rảnh để học viên có thể đặt lịch với bạn.'
                : 'Chưa có buổi huấn luyện nào được xếp lịch trong khoảng thời gian đang chọn.'
            }
            actions={
              <>
                {effectiveFocusedDay && (
                  <Button variant="primary" size="sm" onClick={() => setFocusedDay(null)}>
                    Xem cả 7 ngày
                  </Button>
                )}
                {!week && (
                  <Button variant="primary" size="sm" onClick={() => handleSelectWeekMode(true)}>
                    Xem 7 ngày tới
                  </Button>
                )}
                {activeDate !== today && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setFocusedDay(null);
                      onDateChange(today);
                    }}
                  >
                    Về hôm nay
                  </Button>
                )}
                <Link
                  to="/coach/availability"
                  className="inline-flex items-center justify-center h-9 px-3.5 text-[13px] font-medium rounded-control bg-surface text-ink border border-line hover:bg-surface-muted hover:border-line-strong transition-colors"
                >
                  Cập nhật lịch rảnh
                </Link>
              </>
            }
          />
        ) : (
          <div className="space-y-5">
            {groupedVisibleDays.map(([dayIso, dayItems]) => {
              const meta = dayMetadata(dayIso);
              const isToday = dayIso === today;
              const daySlots = availabilityByWeekday.get(meta.isoWeekday) ?? [];
              const dayMinutes = dayItems.reduce((sum, s) => sum + durationMinutes(s.startsAt, s.endsAt), 0);

              return (
                <div key={dayIso} className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-control bg-surface-muted/80 border border-line">
                    <div className="flex flex-wrap items-center gap-2">
                      {isToday && (
                        <span className="px-2 py-0.5 rounded-control text-[11px] font-semibold bg-brand text-white">
                          Hôm nay
                        </span>
                      )}
                      <h3 className="text-sm font-semibold text-ink">
                        {meta.fullWeekday}, {formatDateVN(dayIso)}
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary num-tabular">
                      <span>
                        {dayItems.length} buổi · {formatDuration(dayMinutes)}
                      </span>
                      {daySlots.length > 0 && (
                        <span className="hidden sm:inline text-brand font-medium">
                          Rảnh: {daySlots.map(formatHourRange).join(', ')}
                        </span>
                      )}
                    </div>
                  </div>

                  <ul className="space-y-2.5">
                    {dayItems.map((session) => (
                      <CoachSessionCard key={session.reservationId} session={session} nowMs={nowMs} />
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}

        {sessions && (
          <CoachPagination page={page} totalItems={totalItems} onPageChange={onPageChange} />
        )}
      </section>
    </div>
  );
}
