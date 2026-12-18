import { useVenueClock } from '../../utils/useVenueClock';
import { futureSlot } from '../../utils/inputValidation';
import { bookingCode, seriesCode } from '../../utils/format';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, CheckCircle2, Plus, Repeat, Search, Trash2 } from 'lucide-react';
import { ApiError, bookBranch, localDate, vnd } from '../../api/tv2';
import type { BranchOption, CourtType } from '../../api/tv2';
import { addDays, addMinutes, bookingApi, fmtDate, isoWeekday, slotText, WEEKDAYS } from '../../api/tv3';
import type { OccurrenceChoice, PreviewOccurrence, RecurringRequest, Series, SeriesPreview, Slot, WeeklySlot } from '../../api/tv3';
import { Button, InlineBanner, SelectInput, StatusBadge, TextInput } from '../../components/ui/Primitives';
import { ConfirmModal, Modal } from '../../components/ui/Overlays';
import { useOptionalFoundationSession } from '../../context/foundationSessionContext';
import { bookingDurations, bookingStartTimes, bookingTimes, readBookingSelection } from '../../utils/bookingSelection';
import { Access, BranchSelect, Cell, DataPanel, Heading, Notice, Table, submit, useJson, useList, useWrite } from '../tv2/Shared';
import { BookingStatusBadge, useRequestId } from './Bookings';
import { bookingThrough } from '../tv2/availabilityState';

const CONFLICT_LABEL: Record<string, string> = {
  COURT_UNAVAILABLE: 'Hết sân', OUT_OF_HOURS: 'Ngoài giờ mở cửa', BRANCH_INACTIVE: 'Chi nhánh tạm ngừng',
  NO_PRICE: 'Chưa có bảng giá', PAST: 'Đã qua', OUTSIDE_WINDOW: 'Vượt 30 ngày',
};
const OCC_LABEL: Record<string, string> = { scheduled: 'Đã lên lịch', cancelled: 'Đã hủy', completed: 'Đã hoàn thành' };
const timeOptions = bookingStartTimes.map(t => ({ value: t, label: t }));
const keyOf = (slot: Slot) => `${slot.date}|${slot.startTime}|${slot.endTime}`;
function plusOneMonth(date: string) {
  const d = new Date(date + 'T00:00:00');
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + 1);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type Choice = { action: 'keep' | 'omit' | 'replace'; replacement: Slot };

function usePageContainerClass() {
  const session = useOptionalFoundationSession();
  const role = session?.account?.role;
  const isOpsShell = role === 'admin' || role === 'staff';
  return isOpsShell ? 'space-y-6' : 'max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6';
}

/* ============================== /recurring/new ============================== */

export const RecurringBookingNewPage = () => {
  const containerClass = usePageContainerClass();
  const [params] = useSearchParams();
  return (
    <div className={containerClass}>
      <Access roles={['customer', 'staff', 'admin']}>{account => <RecurringForm
        key={account.accountId + ':' + params.toString()} operator={account.role !== 'customer'}
        staffBranchId={account.role === 'staff' ? account.staffBranchId : undefined} />}</Access>
    </div>
  );
};

function RecurringForm({operator, staffBranchId}: {operator: boolean; staffBranchId?: string}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initial = readBookingSelection(params);
  const branches = useList<BranchOption>('/branches');
  const [branchChoice, setBranch] = useState(staffBranchId ?? initial.branch);
  const selectedBranch = branchChoice ? branches.data?.find(row => row.branchId === branchChoice) : branches.data?.[0];
  const branchId = selectedBranch?.branchId ?? '';
  const types = useList<CourtType>(branchId ? bookBranch(branchId) + '/court-types' : null);
  const [typeChoice, setType] = useState(initial.courtTypeId);
  const selectedType = typeChoice ? types.data?.find(row => row.courtTypeId === typeChoice) : types.data?.[0];
  const courtTypeId = selectedType?.courtTypeId ?? '';
  const {today, now} = useVenueClock();
  const through = bookingThrough(today);
  const firstDate = initial.date >= today && initial.date <= through ? initial.date : addDays(today, 1);
  const [periodStart, setStartDate] = useState(firstDate);
  const [periodEnd, setEndDate] = useState(addDays(firstDate, 27));
  const [courtCount, setCourts] = useState(initial.courtCount);
  const [slots, setSlots] = useState<WeeklySlot[]>([{
    isoWeekday: isoWeekday(firstDate), startTime: initial.startTime || '18:00', endTime: initial.endTime || '19:30',
  }]);
  const [result, setPreview] = useState<{ requestId: string; preview: SeriesPreview }>();
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const series: Omit<RecurringRequest, 'bookingRequestId'> = { branchId, courtTypeId, courtCount: Number(courtCount),
    periodStart, periodEnd, weeklySlots: slots };
  const bookingRequestId = useRequestId(series);
  const preview = result?.requestId === bookingRequestId ? result.preview : undefined;
  const request: RecurringRequest = { ...series, bookingRequestId };
  const check = useWrite();
  const save = useWrite();

  const edit = (update: () => void) => { update(); setPreview(undefined); setChoices({}); };
  const setSlot = (i: number, patch: Partial<WeeklySlot>) => edit(() => setSlots(rows => rows.map((r, j) => j === i ? { ...r, ...patch } : r)));

  const validPeriod = periodStart >= today && periodStart <= through && periodEnd >= periodStart
    && periodEnd <= plusOneMonth(periodStart);
  const overlapping = slots.some((a, i) => slots.slice(i + 1).some(b =>
    a.isoWeekday === b.isoWeekday && a.startTime < b.endTime && b.startTime < a.endTime));
  const validCount = Number.isInteger(series.courtCount) && series.courtCount >= 1 && series.courtCount <= 20;
  const runPreview = () => check.write(async () => {
    if (!validPeriod || periodStart < localDate() || overlapping || !validCount) return;
    const result = await bookingApi.previewSeries(request);
    setPreview({ requestId: bookingRequestId, preview: result });
    setChoices(Object.fromEntries(result.occurrences.map(o => [keyOf(o.originalSlot),
      { action: o.available ? 'keep' : 'omit', replacement: o.proposedSlot ?? o.originalSlot } as Choice])));
  }, () => undefined);

  const kept = preview?.occurrences.filter(o => choices[keyOf(o.originalSlot)]?.action !== 'omit') ?? [];
  const omittedCount = (preview?.occurrences.length ?? 0) - kept.length;
  const unresolved = preview?.occurrences.filter(o => !o.available && choices[keyOf(o.originalSlot)]?.action === 'keep').length ?? 0;
  const lastReplacementDate = periodEnd < through ? periodEnd : through;
  const decisions: OccurrenceChoice[] = (preview?.occurrences ?? []).flatMap(o => {
    const choice = choices[keyOf(o.originalSlot)];
    if (!choice || choice.action === 'keep') return [];
    return [{ originalDate: o.originalSlot.date, originalStartTime: o.originalSlot.startTime,
      originalEndTime: o.originalSlot.endTime, action: choice.action,
      replacement: choice.action === 'replace' ? choice.replacement : null }];
  });
  const invalidReplacementAt = (at: number) => decisions.some(choice => choice.action === 'replace'
    && (!choice.replacement || choice.replacement.date < periodStart || choice.replacement.date > lastReplacementDate
      || !futureSlot(choice.replacement.date, choice.replacement.startTime, at)));
  const invalidReplacement = invalidReplacementAt(now);
  const confirmRequestId = useRequestId({ series, decisions });
  // The server rebuilds the entire preview, including omitted sessions, on confirmation.
  const expiredAt = (at: number) => preview?.occurrences.some(row =>
    !futureSlot(row.originalSlot.date, row.originalSlot.startTime, at));
  const expired = expiredAt(now);
  const canConfirm = validPeriod && validCount && !overlapping && !expired && !operator && Boolean(preview) && unresolved === 0 && kept.length > 0 && !invalidReplacement;
  const confirm = () => {
    const current = Date.now();
    if (!canConfirm || periodStart < localDate(current) || expiredAt(current) || invalidReplacementAt(current)) return;
    void save.write(async () => {
      const created = await bookingApi.confirmSeries({ ...series, bookingRequestId: confirmRequestId }, decisions);
      navigate('/recurring/' + created.seriesId, { replace: true });
    }, () => undefined);
  };

  return <div className="space-y-6">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold text-ink">{operator ? 'Xem trước lịch định kỳ' : 'Đặt lịch cố định hàng tuần'}</h1>
        <p className="text-sm text-ink-secondary mt-1">
          {operator ? 'Kiểm tra sân trống và chi phí dự kiến theo tuần tại chi nhánh.' :
            'Đăng ký khung giờ cố định mỗi tuần (tối đa 1 tháng), kiểm tra sân trống từng buổi và linh hoạt đổi giờ hoặc bỏ buổi trùng.'}
        </p>
      </div>
      <Link to={operator ? `/ops/bookings?branchId=${encodeURIComponent(branchId)}` : '/bookings'}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline shrink-0">
        <ArrowLeft size={16} /> {operator ? 'Booking tại chi nhánh' : 'Lịch đặt của tôi'}
      </Link>
    </div>

    {operator ? <InlineBanner tone="info" title="Chế độ xem trước"
      description="Xem trước tối đa một tháng. Thao tác này không giữ sân hoặc tạo đơn." /> :
      <InlineBanner tone="info" title="Cách hoạt động"
        description="Chọn khung giờ cố định mỗi tuần (tối đa 1 tháng). Hệ thống kiểm tra từng buổi; buổi bị trùng bạn có thể bỏ qua hoặc đổi giờ. Các buổi được xác nhận ngay và thanh toán tại sân từng buổi." />}

    <DataPanel {...branches} empty={!branches.data?.length}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <form onSubmit={submit(runPreview)} className="card-surface p-5 sm:p-6 space-y-5">
            <div className="border-b border-line pb-4">
              <h2 className="text-lg font-semibold text-ink">Thông tin chuỗi lịch</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Chọn chi nhánh, loại sân, khoảng thời gian và các khung giờ cố định hằng tuần.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <BranchSelect branches={branches.data ?? []} value={branchId} onChange={id => edit(() => {
                setBranch(id); setType(''); setCourts('1');
              })} />
              <SelectInput label="Loại sân" value={courtTypeId} onChange={e => edit(() => setType(e.target.value))}
                options={[...(!courtTypeId ? [{ value: '', label: 'Chọn loại sân' }] : []),
                  ...(types.data ?? []).map(t => ({ value: t.courtTypeId, label: t.name }))]} />
              <TextInput label="Số sân mỗi buổi" type="number" min={1} max={20} required value={courtCount}
                onChange={e => edit(() => setCourts(e.target.value))} />
              <TextInput label="Từ ngày" type="date" min={today} max={through} value={periodStart} required
                onChange={e => edit(() => {
                  const start = e.target.value;
                  setStartDate(start);
                  if (start && periodEnd < start) setEndDate(start);
                  else if (start && periodEnd > plusOneMonth(start)) setEndDate(plusOneMonth(start));
                })} />
              <TextInput label="Đến ngày" type="date" min={periodStart > today ? periodStart : today} max={periodStart ? plusOneMonth(periodStart) : undefined}
                value={periodEnd} onChange={e => edit(() => setEndDate(e.target.value))} hint="Tối đa 1 tháng" required />
            </div>
            {!selectedBranch && <InlineBanner tone="warning" title="Chi nhánh đã chọn không khả dụng" description="Vui lòng chọn lại chi nhánh." />}
            {types.data && !selectedType && <InlineBanner tone="warning" title="Loại sân không khả dụng" description="Chọn một loại sân đang mở đặt tại chi nhánh này." />}
            <Notice error={types.error} retry={types.refresh} />

            <div className="space-y-3 pt-2 border-t border-line">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-ink">Khung giờ hằng tuần</h3>
                  <p className="text-xs text-ink-secondary">Có thể thêm tối đa 14 khung giờ mỗi tuần.</p>
                </div>
                <Button variant="secondary" size="sm" leftIcon={<Plus size={14} />} disabled={slots.length >= 14}
                  onClick={() => edit(() => setSlots(rows => [...rows, { isoWeekday: rows.length % 7 + 1,
                    startTime: rows.length < 7 ? '18:00' : '20:00', endTime: rows.length < 7 ? '19:30' : '21:30' }]))}>
                  Thêm khung giờ
                </Button>
              </div>
              <div className="space-y-2.5">
                {slots.map((slot, i) => (
                  <div key={i} className="p-3 rounded-control border border-line bg-canvas grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
                    <SelectInput label="Thứ" value={String(slot.isoWeekday)} onChange={e => setSlot(i, { isoWeekday: Number(e.target.value) })}
                      options={WEEKDAYS.slice(1).map((label, n) => ({ value: String(n + 1), label }))} />
                    <SelectInput label="Bắt đầu" value={slot.startTime} onChange={e => setSlot(i, {
                      startTime: e.target.value, endTime: slot.endTime < addMinutes(e.target.value, 60) ? addMinutes(e.target.value, 60) : slot.endTime })}
                      options={timeOptions} />
                    <SelectInput label="Kết thúc" value={slot.endTime} onChange={e => setSlot(i, { endTime: e.target.value })}
                      options={bookingTimes.filter(t => t >= addMinutes(slot.startTime, 60)).map(t => ({ value: t, label: t }))} />
                    <Button variant="ghost" aria-label="Xóa khung giờ" disabled={slots.length === 1}
                      onClick={() => edit(() => setSlots(rows => rows.filter((_, j) => j !== i)))}><Trash2 size={16} /></Button>
                  </div>
                ))}
              </div>
            </div>

            {!validPeriod && <p role="alert">Chọn ngày bắt đầu từ hôm nay và ngày kết thúc trong vòng một tháng.</p>}
            {overlapping && <p role="alert">Các khung giờ cùng thứ không được trùng nhau.</p>}
            {expired && <p role="alert">Có buổi đã bắt đầu. Hãy kiểm tra lại lịch.</p>}
            {invalidReplacement && <p role="alert">Chọn giờ thay thế chưa qua trong kỳ đặt sân.</p>}
            <Notice error={check.error} />
            <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-ink-secondary num-tabular">
                Đang chọn <strong className="text-ink">{slots.length}</strong> khung giờ/tuần
              </span>
              <Button type="submit" size="lg" loading={check.pending} leftIcon={<Search size={16} />} disabled={!branchId || !courtTypeId || !validPeriod || !validCount || overlapping}>
                Kiểm tra lịch
              </Button>
            </div>
          </form>

          {preview && (
            <section className="card-surface p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap gap-3 items-center justify-between border-b border-line pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-ink">Xem trước {preview.occurrences.length} buổi</h2>
                  <p className="text-xs text-ink-secondary mt-0.5 num-tabular">
                    {preview.availableCount} buổi trống · {preview.conflictCount} buổi trùng · tạm tính các buổi trống{' '}
                    <strong className="text-ink">{vnd(preview.availableTotal)}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs num-tabular">
                  <span className="px-2.5 py-1 rounded-full bg-brand-soft text-brand font-semibold">
                    Trống: {preview.availableCount}
                  </span>
                  {preview.conflictCount > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-state-warning-bg text-state-warning font-semibold">
                      Trùng: {preview.conflictCount}
                    </span>
                  )}
                </div>
              </div>

              <Table headings={['Buổi', 'Tình trạng', 'Giá', 'Lựa chọn']}>
                {preview.occurrences.map(o => <PreviewRow key={keyOf(o.originalSlot)} row={o} choice={choices[keyOf(o.originalSlot)]}
                  earliest={periodStart > today ? periodStart : today} latest={lastReplacementDate}
                  onChange={c => setChoices(all => ({ ...all, [keyOf(o.originalSlot)]: c }))} />)}
              </Table>

              {unresolved > 0 && <InlineBanner tone="warning" title={`Còn ${unresolved} buổi trùng lịch`}
                description="Hãy chọn Bỏ buổi này hoặc Đổi giờ cho các buổi bị trùng trước khi xác nhận." />}
              <Notice error={save.error} />
            </section>
          )}
        </div>

        <aside className="lg:col-span-4 lg:sticky lg:top-[88px]">
          <div className="card-surface p-6 space-y-5">
            <div className="flex items-start justify-between gap-2 border-b border-line pb-4">
              <div>
                <h2 className="text-lg font-semibold text-ink inline-flex items-center gap-2">
                  <Repeat size={18} className="text-brand" /> Tóm tắt lịch cố định
                </h2>
                {selectedBranch && <p className="text-xs text-ink-secondary mt-0.5">{selectedBranch.name}</p>}
              </div>
              <span className="px-2.5 py-1 rounded-full bg-surface-muted text-xs font-semibold text-ink num-tabular shrink-0">
                {courtCount || 1} sân/buổi
              </span>
            </div>

            <div className="space-y-2.5 text-sm border-b border-line pb-4">
              <div className="flex justify-between gap-2">
                <span className="text-ink-secondary">Loại sân</span>
                <span className="font-semibold text-ink text-right">{selectedType?.name ?? '—'}</span>
              </div>
              <div className="flex justify-between gap-2 num-tabular">
                <span className="text-ink-secondary">Thời gian</span>
                <span className="font-semibold text-ink text-right">
                  {periodStart ? fmtDate(periodStart) : '—'} → {periodEnd ? fmtDate(periodEnd) : '—'}
                </span>
              </div>
              <div className="space-y-1.5 pt-1">
                <span className="text-xs font-medium text-ink-secondary block">Khung giờ hằng tuần</span>
                <div className="flex flex-wrap gap-1.5">
                  {slots.map((s, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded-control bg-canvas border border-line text-xs font-medium text-ink num-tabular">
                      {WEEKDAYS[s.isoWeekday]} · {s.startTime}–{s.endTime}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {!preview ? (
              <div className="rounded-control border border-line bg-canvas p-4 flex items-start gap-3 text-xs text-ink-secondary">
                <CalendarClock className="w-4 h-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Hoàn tất thông tin bên trái và nhấn <strong className="text-ink">Kiểm tra lịch</strong> để xem danh sách các buổi và báo giá chi tiết.
                </span>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2 text-xs num-tabular">
                  <div className="flex justify-between text-ink-secondary">
                    <span>Tổng số buổi dự kiến</span>
                    <span className="font-semibold text-ink">{preview.occurrences.length} buổi</span>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span>Buổi giữ lại</span>
                    <span className="font-semibold text-state-success">{kept.length} buổi</span>
                  </div>
                  {omittedCount > 0 && (
                    <div className="flex justify-between text-ink-secondary">
                      <span>Buổi bỏ qua</span>
                      <span className="font-medium text-ink">{omittedCount} buổi</span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-line space-y-1">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium text-ink-secondary">Tạm tính các buổi trống</span>
                    <span className="text-2xl font-bold text-brand num-tabular">{vnd(preview.availableTotal)}</span>
                  </div>
                  {!operator && <p className="text-[11px] text-ink-secondary">Thanh toán tại sân theo từng buổi khi đến chơi.</p>}
                </div>

                {!operator && <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  leftIcon={<CheckCircle2 size={16} />}
                  loading={save.pending}
                  disabled={!canConfirm}
                  onClick={confirm}
                >
                  Xác nhận {kept.length} buổi
                </Button>}
              </div>
            )}
          </div>
        </aside>
      </div>
    </DataPanel>
  </div>;
}

function PreviewRow({ row, choice, earliest, latest, onChange }: {
  row: PreviewOccurrence; choice?: Choice; earliest: string; latest: string; onChange: (c: Choice) => void;
}) {
  const c = choice ?? { action: 'keep', replacement: row.originalSlot };
  const r = c.replacement;
  const duration = minutesBetween(row.originalSlot);
  const suggestion = row.proposedSlot;
  return <tr className={c.action === 'omit' ? 'opacity-60' : ''}>
    <Cell>{slotText(row.originalSlot)}</Cell>
    <Cell>{row.available ? <StatusBadge status="available" customLabel="Còn sân" />
      : <StatusBadge status="mismatch" customLabel={CONFLICT_LABEL[row.conflictCode ?? ''] ?? row.conflictCode ?? 'Trùng'} />}
      {row.conflictMessage && <p className="mt-1 text-xs text-ink-secondary">{row.conflictMessage}</p>}</Cell>
    <Cell>{row.quote ? vnd(row.quote) : '—'}</Cell>
    <Cell>
      <div className="flex flex-wrap gap-2 items-end">
        <select aria-label="Lựa chọn" className="h-9 rounded-control border border-line px-2 text-sm bg-surface" value={c.action}
          onChange={e => onChange({ ...c, action: e.target.value as Choice['action'] })}>
          <option value="keep" disabled={!row.available}>Giữ buổi này</option>
          <option value="omit">Bỏ buổi này</option>
          <option value="replace">Đổi giờ</option>
        </select>
        {c.action === 'replace' && <>
          <input aria-label="Ngày thay thế" type="date" min={earliest} max={latest}
            className="h-9 rounded-control border border-line px-2 text-sm" value={r.date}
            onChange={e => onChange({ ...c, replacement: { ...r, date: e.target.value } })} />
          <select aria-label="Giờ bắt đầu thay thế" className="h-9 rounded-control border border-line px-2 text-sm" value={r.startTime}
            onChange={e => onChange({ ...c, replacement: { ...r, startTime: e.target.value,
              endTime: addMinutes(e.target.value, duration) } })}>
            {bookingStartTimes.filter(time => bookingDurations(time).includes(duration)).map(t => <option key={t} disabled={!futureSlot(r.date, t)}>{t}</option>)}
          </select>
          <span className="text-sm text-ink-secondary">→ {r.endTime}</span>
        </>}
      </div>
      {suggestion && <button type="button" className="mt-2 text-left text-xs font-semibold text-brand hover:underline"
        onClick={() => onChange({ action: 'replace', replacement: suggestion })}>
        Dùng giờ gợi ý {suggestion.startTime}–{suggestion.endTime}{row.proposedQuote ? ` · ${vnd(row.proposedQuote)}` : ''}
      </button>}
    </Cell>
  </tr>;
}

function minutesBetween(slot: Slot) {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m(slot.endTime) - m(slot.startTime);
}

/* ============================== POPUP /recurring/:id ============================== */

export function RecurringSeriesDetailModal({
  seriesId,
  onClose,
  onChanged,
  onOpenBooking,
}: {
  seriesId: string;
  onClose: () => void;
  onChanged?: () => void;
  onOpenBooking?: (bookingId: string) => void;
}) {
  const series = useJson<Series>('/recurring-series/' + encodeURIComponent(seriesId));
  const action = useWrite();
  const [target, setTarget] = useState<{ occurrenceId?: string; label: string }>();
  const s = series.data;
  const active = s && (s.status === 'confirmed' || s.status === 'requested');
  const customer = useOptionalFoundationSession()?.account?.role === 'customer';
  const paidUpcoming = customer && s?.occurrences.some(o => o.paid && o.status === 'scheduled' &&
    o.actualSlot && Date.parse(`${o.actualSlot.date}T${o.actualSlot.startTime}+07:00`) > Date.now());
  useEffect(() => {
    if (action.error instanceof ApiError && action.error.problem?.code === 'VENUE_PAYMENT_COLLECTED') {
      setTarget(undefined);
      series.refresh();
    }
  }, [action.error, series.refresh]);

  return <>
    <Modal
      open
      onClose={onClose}
      size="xl" height="tall"
      title={`Chi tiết lịch định kỳ ${seriesCode(seriesId)}`}
      description={s ? `${s.branchName} · ${s.courtTypeName} · ${fmtDate(s.periodStart)} → ${fmtDate(s.periodEnd)}` : undefined}
      footer={<Button variant="secondary" onClick={onClose}>Đóng</Button>}
    >
      <DataPanel {...series}>
        {s && <div className="space-y-5">
          <section className="card-surface p-5 flex flex-wrap gap-6 justify-between items-start">
            <div className="space-y-1">
              <p className="font-semibold">{s.branchName} · {s.courtTypeName} · {s.courtCount} sân</p>
              <p className="text-sm text-ink-secondary">{fmtDate(s.periodStart)} → {fmtDate(s.periodEnd)}</p>
              <p className="text-sm">{s.weeklySlots.map(w => `${WEEKDAYS[w.isoWeekday]} ${w.startTime}–${w.endTime}`).join(' · ')}</p>
              <p className="text-sm">Tổng các buổi còn hiệu lực: <b>{vnd(s.total)}</b> (thanh toán tại sân từng buổi)</p>
            </div>
            <div className="flex flex-col items-end gap-3">
              <StatusBadge status={s.status} />
              {active && paidUpcoming && <p className="max-w-xs text-sm text-ink-secondary">
                Có buổi đã thu tiền tại sân. Bạn có thể hủy riêng từng buổi chưa thanh toán.
              </p>}
              {active && !paidUpcoming && <Button variant="danger" size="sm" onClick={() => setTarget({ label: 'toàn bộ các buổi còn lại của chuỗi' })}>
                Hủy cả chuỗi</Button>}
            </div>
          </section>
          <Notice error={action.error} />
          <Table headings={['Buổi', 'Giờ thực tế', 'Booking', 'Giá', 'Trạng thái', '']}>
            {s.occurrences.map(o => {
              const future = o.actualSlot ? new Date(`${o.actualSlot.date}T${o.actualSlot.startTime}:00+07:00`).getTime() > Date.now() : false;
              return <tr key={o.occurrenceId}>
                <Cell>{slotText(o.originalSlot)}</Cell>
                <Cell>{o.actualSlot && keyOf(o.actualSlot) !== keyOf(o.originalSlot) ? slotText(o.actualSlot) : '—'}</Cell>
                <Cell>
                  {o.bookingId ? (
                    onOpenBooking ? (
                      <button
                        type="button"
                        onClick={() => onOpenBooking(o.bookingId!)}
                        className="text-brand font-semibold hover:underline cursor-pointer"
                      >
                        {bookingCode(o.bookingId)}
                      </button>
                    ) : (
                      <Link className="text-brand font-semibold hover:underline" to={'/bookings/' + o.bookingId}>{bookingCode(o.bookingId)}</Link>
                    )
                  ) : '—'}
                </Cell>
                <Cell>{o.total ? vnd(o.total) : '—'}{o.paid && <span className="block text-xs text-state-success">Đã thanh toán</span>}</Cell>
                <Cell>{o.bookingStatus ? <BookingStatusBadge status={o.bookingStatus} /> : <StatusBadge status={o.status} customLabel={OCC_LABEL[o.status]} />}</Cell>
                <Cell>{o.status === 'scheduled' && future && o.bookingStatus !== 'checked_in' && !(customer && o.paid) &&
                  <Button size="sm" variant="secondary" onClick={() => setTarget({ occurrenceId: o.occurrenceId,
                    label: `buổi ${slotText(o.actualSlot ?? o.originalSlot)}` })}>Hủy buổi</Button>}</Cell>
              </tr>;
            })}
          </Table>
        </div>}
      </DataPanel>
    </Modal>
    {s && (
      <ConfirmModal open={!!target} onClose={() => setTarget(undefined)} danger title="Xác nhận hủy"
        description={`Bạn sắp hủy ${target?.label ?? ''}.`} confirmLabel="Hủy" cancelLabel="Giữ lại"
        consequenceNote={customer ? 'Khung giờ đã hủy sẽ được mở lại cho người khác đặt.'
          : 'Hủy trước giờ chơi ít nhất 24 giờ được hoàn 100% với buổi đã thanh toán.'}
        onConfirm={() => action.write(() => target?.occurrenceId
          ? bookingApi.cancelOccurrence(s.seriesId, target.occurrenceId) : bookingApi.cancelSeries(s.seriesId),
          () => { series.refresh(); onChanged?.(); })} />
    )}
  </>;
}
