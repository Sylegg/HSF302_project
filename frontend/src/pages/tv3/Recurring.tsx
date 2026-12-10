import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, CheckCircle2, Plus, Repeat, Search, Trash2 } from 'lucide-react';
import { bookBranch, localDate, vnd } from '../../api/tv2';
import type { BranchOption, CourtType } from '../../api/tv2';
import { addDays, addMinutes, bookingApi, fmtDate, HALF_HOURS, isoWeekday, slotText, WEEKDAYS } from '../../api/tv3';
import type { OccurrenceChoice, PreviewOccurrence, RecurringRequest, Series, SeriesPreview, Slot, WeeklySlot } from '../../api/tv3';
import { Button, InlineBanner, SelectInput, StatusBadge, TextInput } from '../../components/ui/Primitives';
import { ConfirmModal } from '../../components/ui/Overlays';
import { useOptionalFoundationSession } from '../../context/foundationSessionContext';
import { Access, Cell, DataPanel, Heading, Notice, Table, submit, useJson, useList, useWrite } from '../tv2/Shared';
import { BookingStatusBadge, useRequestId } from './Bookings';

const CONFLICT_LABEL: Record<string, string> = {
  COURT_UNAVAILABLE: 'Hết sân', OUT_OF_HOURS: 'Ngoài giờ mở cửa', BRANCH_INACTIVE: 'Chi nhánh tạm ngừng',
  NO_PRICE: 'Chưa có bảng giá', PAST: 'Đã qua',
};
const OCC_LABEL: Record<string, string> = { scheduled: 'Đã lên lịch', cancelled: 'Đã hủy', completed: 'Đã hoàn thành' };
const timeOptions = HALF_HOURS.map(t => ({ value: t, label: t }));
const keyOf = (slot: Slot) => `${slot.date}|${slot.startTime}|${slot.endTime}`;
function plusOneMonth(date: string) {
  const d = new Date(date + 'T00:00:00');
  d.setMonth(d.getMonth() + 1);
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
  return (
    <div className={containerClass}>
      <Access roles={['customer']}>{() => <RecurringForm />}</Access>
    </div>
  );
};

function RecurringForm() {
  const navigate = useNavigate();
  const branches = useList<BranchOption>('/branches');
  const [branchChoice, setBranch] = useState('');
  const branchId = branchChoice || branches.data?.[0]?.branchId || '';
  const selectedBranch = branches.data?.find(b => b.branchId === branchId);
  const types = useList<CourtType>(branchId ? bookBranch(branchId) + '/court-types' : null);
  const [typeChoice, setType] = useState('');
  const courtTypeId = types.data?.some(t => t.courtTypeId === typeChoice) ? typeChoice : types.data?.[0]?.courtTypeId ?? '';
  const selectedType = types.data?.find(t => t.courtTypeId === courtTypeId);
  const tomorrow = addDays(localDate(), 1);
  const [periodStart, setStartDate] = useState(tomorrow);
  const [periodEnd, setEndDate] = useState(addDays(tomorrow, 27));
  const [courtCount, setCourts] = useState('1');
  const [slots, setSlots] = useState<WeeklySlot[]>([{ isoWeekday: isoWeekday(tomorrow), startTime: '18:00', endTime: '19:30' }]);
  const [preview, setPreview] = useState<SeriesPreview>();
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const series: Omit<RecurringRequest, 'bookingRequestId'> = { branchId, courtTypeId, courtCount: Number(courtCount),
    periodStart, periodEnd, weeklySlots: slots };
  const bookingRequestId = useRequestId(series);
  const request: RecurringRequest = { ...series, bookingRequestId };
  const check = useWrite();
  const save = useWrite();

  const edit = (update: () => void) => { update(); setPreview(undefined); setChoices({}); };
  const setSlot = (i: number, patch: Partial<WeeklySlot>) => edit(() => setSlots(rows => rows.map((r, j) => j === i ? { ...r, ...patch } : r)));

  const runPreview = () => check.write(async () => {
    const result = await bookingApi.previewSeries(request);
    setPreview(result);
    setChoices(Object.fromEntries(result.occurrences.map(o => [keyOf(o.originalSlot),
      { action: o.available ? 'keep' : 'omit', replacement: o.originalSlot } as Choice])));
  }, () => undefined);

  const confirm = () => save.write(async () => {
    const list: OccurrenceChoice[] = (preview?.occurrences ?? []).map(o => {
      const c = choices[keyOf(o.originalSlot)];
      return { originalDate: o.originalSlot.date, originalStartTime: o.originalSlot.startTime,
        originalEndTime: o.originalSlot.endTime, action: c?.action ?? 'keep',
        replacement: c?.action === 'replace' ? c.replacement : null };
    }).filter(c => c.action !== 'keep');
    const created = await bookingApi.confirmSeries(request, list);
    navigate('/recurring/' + created.seriesId, { replace: true });
  }, () => undefined);

  const kept = preview?.occurrences.filter(o => choices[keyOf(o.originalSlot)]?.action !== 'omit') ?? [];
  const omittedCount = (preview?.occurrences.length ?? 0) - kept.length;
  const unresolved = preview?.occurrences.filter(o => !o.available && choices[keyOf(o.originalSlot)]?.action === 'keep').length ?? 0;

  return <div className="space-y-6">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold text-ink">Đặt lịch cố định hàng tuần</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Đăng ký khung giờ cố định mỗi tuần (tối đa 1 tháng), kiểm tra sân trống từng buổi và linh hoạt đổi giờ hoặc bỏ buổi trùng.
        </p>
      </div>
      <Link to="/bookings" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline shrink-0">
        <ArrowLeft size={16} /> Lịch đặt của tôi
      </Link>
    </div>

    <InlineBanner tone="info" title="Cách hoạt động"
      description="Chọn khung giờ cố định mỗi tuần (tối đa 1 tháng). Hệ thống kiểm tra từng buổi; buổi bị trùng bạn có thể bỏ qua hoặc đổi giờ. Các buổi được xác nhận ngay và thanh toán tại sân từng buổi." />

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
              <SelectInput label="Chi nhánh" value={branchId} onChange={e => edit(() => setBranch(e.target.value))}
                options={(branches.data ?? []).map(b => ({ value: b.branchId, label: b.name }))} />
              <SelectInput label="Loại sân" value={courtTypeId} onChange={e => edit(() => setType(e.target.value))}
                options={(types.data ?? []).map(t => ({ value: t.courtTypeId, label: t.name }))} />
              <TextInput label="Số sân mỗi buổi" type="number" min={1} max={20} value={courtCount}
                onChange={e => edit(() => setCourts(e.target.value))} />
              <TextInput label="Từ ngày" type="date" min={localDate()} value={periodStart}
                onChange={e => edit(() => { setStartDate(e.target.value); if (e.target.value && periodEnd > plusOneMonth(e.target.value)) setEndDate(plusOneMonth(e.target.value)); })} />
              <TextInput label="Đến ngày" type="date" min={periodStart} max={periodStart ? plusOneMonth(periodStart) : undefined}
                value={periodEnd} onChange={e => edit(() => setEndDate(e.target.value))} hint="Tối đa 1 tháng" />
            </div>

            <div className="space-y-3 pt-2 border-t border-line">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-ink">Khung giờ hằng tuần</h3>
                  <p className="text-xs text-ink-secondary">Có thể thêm nhiều buổi trong tuần (tối đa 7 khung giờ).</p>
                </div>
                <Button variant="secondary" size="sm" leftIcon={<Plus size={14} />} disabled={slots.length >= 7}
                  onClick={() => edit(() => setSlots(rows => [...rows, { isoWeekday: rows.length % 7 + 1, startTime: '18:00', endTime: '19:30' }]))}>
                  Thêm khung giờ
                </Button>
              </div>
              <div className="space-y-2.5">
                {slots.map((slot, i) => (
                  <div key={i} className="p-3 rounded-control border border-line bg-canvas grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
                    <SelectInput label="Thứ" value={String(slot.isoWeekday)} onChange={e => setSlot(i, { isoWeekday: Number(e.target.value) })}
                      options={WEEKDAYS.slice(1).map((label, n) => ({ value: String(n + 1), label }))} />
                    <SelectInput label="Bắt đầu" value={slot.startTime} onChange={e => setSlot(i, {
                      startTime: e.target.value, endTime: slot.endTime <= e.target.value ? addMinutes(e.target.value, 60) : slot.endTime })}
                      options={timeOptions} />
                    <SelectInput label="Kết thúc" value={slot.endTime} onChange={e => setSlot(i, { endTime: e.target.value })}
                      options={HALF_HOURS.filter(t => t > slot.startTime).map(t => ({ value: t, label: t }))} />
                    <Button variant="ghost" aria-label="Xóa khung giờ" disabled={slots.length === 1}
                      onClick={() => edit(() => setSlots(rows => rows.filter((_, j) => j !== i)))}><Trash2 size={16} /></Button>
                  </div>
                ))}
              </div>
            </div>

            <Notice error={check.error} />
            <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-ink-secondary num-tabular">
                Đang chọn <strong className="text-ink">{slots.length}</strong> khung giờ/tuần
              </span>
              <Button type="submit" size="lg" loading={check.pending} leftIcon={<Search size={16} />} disabled={!branchId || !courtTypeId}>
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
                  <p className="text-[11px] text-ink-secondary">Thanh toán tại sân theo từng buổi khi đến chơi.</p>
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  leftIcon={<CheckCircle2 size={16} />}
                  loading={save.pending}
                  disabled={unresolved > 0 || kept.length === 0}
                  onClick={confirm}
                >
                  Xác nhận {kept.length} buổi
                </Button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </DataPanel>
  </div>;
}

function PreviewRow({ row, choice, onChange }: { row: PreviewOccurrence; choice?: Choice; onChange: (c: Choice) => void }) {
  const c = choice ?? { action: 'keep', replacement: row.originalSlot };
  const r = c.replacement;
  return <tr className={c.action === 'omit' ? 'opacity-60' : ''}>
    <Cell>{slotText(row.originalSlot)}</Cell>
    <Cell>{row.available ? <StatusBadge status="available" customLabel="Còn sân" />
      : <span title={row.conflictMessage ?? ''}><StatusBadge status="mismatch" customLabel={CONFLICT_LABEL[row.conflictCode ?? ''] ?? row.conflictCode ?? 'Trùng'} /></span>}</Cell>
    <Cell>{row.quote ? vnd(row.quote) : '—'}</Cell>
    <Cell>
      <div className="flex flex-wrap gap-2 items-end">
        <select aria-label="Lựa chọn" className="h-9 rounded-control border border-line px-2 text-sm bg-surface" value={c.action}
          onChange={e => onChange({ ...c, action: e.target.value as Choice['action'] })}>
          <option value="keep">Giữ buổi này</option>
          <option value="omit">Bỏ buổi này</option>
          <option value="replace">Đổi giờ</option>
        </select>
        {c.action === 'replace' && <>
          <input aria-label="Ngày thay thế" type="date" className="h-9 rounded-control border border-line px-2 text-sm" value={r.date}
            onChange={e => onChange({ ...c, replacement: { ...r, date: e.target.value } })} />
          <select aria-label="Giờ bắt đầu thay thế" className="h-9 rounded-control border border-line px-2 text-sm" value={r.startTime}
            onChange={e => onChange({ ...c, replacement: { ...r, startTime: e.target.value,
              endTime: addMinutes(e.target.value, minutesBetween(row.originalSlot)) } })}>
            {HALF_HOURS.map(t => <option key={t}>{t}</option>)}
          </select>
          <span className="text-sm text-ink-secondary">→ {r.endTime}</span>
        </>}
      </div>
    </Cell>
  </tr>;
}

function minutesBetween(slot: Slot) {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m(slot.endTime) - m(slot.startTime);
}

/* ============================== /recurring/:id ============================== */

export const RecurringSeriesDetailPage = () => {
  const containerClass = usePageContainerClass();
  return (
    <div className={containerClass}>
      <Access roles={['customer', 'staff', 'admin']}>{() => <SeriesDetail />}</Access>
    </div>
  );
};

function SeriesDetail() {
  const { id = '' } = useParams();
  const series = useJson<Series>('/recurring-series/' + encodeURIComponent(id));
  const action = useWrite();
  const [target, setTarget] = useState<{ occurrenceId?: string; label: string }>();
  const s = series.data;
  const active = s && (s.status === 'confirmed' || s.status === 'requested');
  return <div className="space-y-6">
    <Heading title={`Lịch định kỳ #${id}`}>
      <Link to="/bookings" className="text-sm font-semibold text-brand">← Lịch đặt sân</Link>
    </Heading>
    <DataPanel {...series}>
      {s && <>
        <section className="card-surface p-5 flex flex-wrap gap-6 justify-between items-start">
          <div className="space-y-1">
            <p className="font-semibold">{s.branchName} · {s.courtTypeName} · {s.courtCount} sân</p>
            <p className="text-sm text-ink-secondary">{fmtDate(s.periodStart)} → {fmtDate(s.periodEnd)}</p>
            <p className="text-sm">{s.weeklySlots.map(w => `${WEEKDAYS[w.isoWeekday]} ${w.startTime}–${w.endTime}`).join(' · ')}</p>
            <p className="text-sm">Tổng các buổi còn hiệu lực: <b>{vnd(s.total)}</b> (thanh toán tại sân từng buổi)</p>
          </div>
          <div className="flex flex-col items-end gap-3">
            <StatusBadge status={s.status} />
            {active && <Button variant="danger" size="sm" onClick={() => setTarget({ label: 'toàn bộ các buổi còn lại của chuỗi' })}>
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
              <Cell>{o.bookingId ? <Link className="text-brand font-semibold" to={'/bookings/' + o.bookingId}>#{o.bookingId}</Link> : '—'}</Cell>
              <Cell>{o.total ? vnd(o.total) : '—'}{o.paid && <span className="block text-xs text-state-success">Đã thanh toán</span>}</Cell>
              <Cell>{o.bookingStatus ? <BookingStatusBadge status={o.bookingStatus} /> : <StatusBadge status={o.status} customLabel={OCC_LABEL[o.status]} />}</Cell>
              <Cell>{o.status === 'scheduled' && future && o.bookingStatus !== 'checked_in' &&
                <Button size="sm" variant="secondary" onClick={() => setTarget({ occurrenceId: o.occurrenceId,
                  label: `buổi ${slotText(o.actualSlot ?? o.originalSlot)}` })}>Hủy buổi</Button>}</Cell>
            </tr>;
          })}
        </Table>
        <ConfirmModal open={!!target} onClose={() => setTarget(undefined)} danger title="Xác nhận hủy"
          description={`Bạn sắp hủy ${target?.label ?? ''}.`} confirmLabel="Hủy" cancelLabel="Giữ lại"
          consequenceNote="Hủy trước giờ chơi ít nhất 24 giờ được hoàn 100% với buổi đã thanh toán."
          onConfirm={() => action.write(() => target?.occurrenceId
            ? bookingApi.cancelOccurrence(s.seriesId, target.occurrenceId) : bookingApi.cancelSeries(s.seriesId), series.refresh)} />
      </>}
    </DataPanel>
  </div>;
}
