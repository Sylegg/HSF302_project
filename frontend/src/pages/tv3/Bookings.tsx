import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarClock, CalendarPlus, Repeat } from 'lucide-react';
import { api, bookBranch, localDate, opsBranch, quotePath, vnd } from '../../api/tv2';
import type { Availability, BranchOption, CourtType } from '../../api/tv2';
import { badgeKey, bookingApi, fmtDate, fmtDateTime, HALF_HOURS, addMinutes, newRequestId, page, slotText,
  STATUS_LABEL } from '../../api/tv3';
import type { Booking, CollectionMode, Series } from '../../api/tv3';
import { Button, HoldCountdown, InlineBanner, SelectInput, StatusBadge, Tabs, TextInput, Timeline } from '../../components/ui/Primitives';
import { ConfirmModal, EmptyStateBox, Modal } from '../../components/ui/Overlays';
import { useOptionalFoundationSession } from '../../context/foundationSessionContext';
import { Access, BranchSelect, Cell, DataPanel, Heading, Notice, Table, submit, useJson, useList, useRemote, useWrite } from '../tv2/Shared';

const DURATIONS = [60, 90, 120, 150, 180, 240];
type CoachOption = { coachId: string; name: string };

function usePageContainerClass() {
  const session = useOptionalFoundationSession();
  const role = session?.account?.role;
  const isOpsShell = role === 'admin' || role === 'staff';
  return isOpsShell ? 'space-y-6' : 'max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6';
}

export function BookingStatusBadge({ status }: { status: string }) {
  return <StatusBadge status={badgeKey(status)} customLabel={STATUS_LABEL[status]} />;
}

/** Keeps one booking_request_id per distinct payload, so a retry of the same form is idempotent. */
export function useRequestId(payload: unknown) {
  const ref = useRef<{ key: string; id: string }>();
  const key = JSON.stringify(payload);
  if (!ref.current || ref.current.key !== key) ref.current = { key, id: newRequestId() };
  return ref.current.id;
}

/* ============================== /bookings/new ============================== */

export const NewBookingPage = () => {
  const containerClass = usePageContainerClass();
  return (
    <div className={containerClass}>
      <Access roles={['customer']}>{() => <NewBookingForm />}</Access>
    </div>
  );
};

/** Gửi một yêu cầu đặt sân có thể kèm HLV trong cùng khung chơi. */
function NewBookingForm() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const branches = useList<BranchOption>('/branches');
  const [branchChoice, setBranch] = useState(params.get('branch') ?? '');
  const [coachChoice, setCoach] = useState('');
  const branchId = branchChoice || branches.data?.[0]?.branchId || '';
  const coaches = useJson<CoachOption[]>(branchId ? bookBranch(branchId) + '/bookable-coaches' : null);
  const coachId = coaches.data?.some(coach => coach.coachId === coachChoice) ? coachChoice : '';
  const types = useList<CourtType>(branchId ? bookBranch(branchId) + '/court-types' : null);
  const [typeChoice, setType] = useState(params.get('type') ?? '');
  const courtTypeId = types.data?.some(t => t.courtTypeId === typeChoice) ? typeChoice : types.data?.[0]?.courtTypeId ?? '';
  const today = localDate();
  const [date, setDate] = useState(params.get('date') ?? today);
  const [startTime, setStart] = useState(params.get('time') ?? '18:00');
  const [duration, setDuration] = useState(Number(params.get('duration')) || 60);
  const [courtCount, setCourts] = useState(params.get('courts') ?? '1');
  const [mode, setMode] = useState<CollectionMode>('online');
  const endTime = addMinutes(startTime, duration);
  const ready = branchId && courtTypeId && date && startTime;
  const quote = useJson<Availability>(ready ? quotePath(branchId, { courtTypeId, date, startTime, endTime, courtCount }) : null);
  const payload = { branchId, courtTypeId, date, startTime, endTime, courtCount: Number(courtCount), collectionMode: mode,
    coachSlot: coachId ? { coachId, startTime, endTime } : undefined };
  const bookingRequestId = useRequestId(payload);
  const save = useWrite();

  const book = () => save.write(async () => {
    const created = await bookingApi.create({ ...payload, bookingRequestId });
    navigate('/bookings/' + created.bookingId, { replace: true });
  }, () => undefined);

  return <div className="space-y-6">
    <Heading title="Đặt sân mới">
      <Link to="/recurring/new" className="text-sm font-semibold text-brand inline-flex items-center gap-1.5">
        <Repeat size={16} /> Đặt lặp theo tuần</Link>
    </Heading>
    <DataPanel {...branches} empty={!branches.data?.length}>
      <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
        <form onSubmit={submit(book)} className="card-surface p-5 space-y-5">
          <BranchSelect branches={branches.data ?? []} value={branchId} onChange={setBranch} />
          <SelectInput label="HLV cho cả buổi" value={coachId} onChange={event => setCoach(event.target.value)}
            options={[{ value: '', label: 'Không thuê HLV' }, ...(coaches.data ?? []).map(coach =>
              ({ value: coach.coachId, label: coach.name }))]} />
          <Notice error={coaches.error} />
          <div className="grid sm:grid-cols-2 gap-4">
            <SelectInput label="Loại sân" value={courtTypeId} onChange={e => setType(e.target.value)}
              options={(types.data ?? []).map(t => ({ value: t.courtTypeId, label: t.name }))} />
            <TextInput label="Ngày chơi" type="date" min={today} value={date} onChange={e => setDate(e.target.value)} required />
            <SelectInput label="Giờ bắt đầu" value={startTime} onChange={e => setStart(e.target.value)}
              options={HALF_HOURS.map(t => ({ value: t, label: t }))} />
            <SelectInput label="Thời lượng" value={String(duration)} onChange={e => setDuration(Number(e.target.value))}
              options={DURATIONS.map(m => ({ value: String(m), label: `${m / 60} giờ (kết thúc ${addMinutes(startTime, m)})` }))} />
            <TextInput label="Số sân" type="number" min={1} max={20} value={courtCount}
              onChange={e => setCourts(e.target.value)} required />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">Hình thức thanh toán</legend>
            {([['online', 'Thanh toán online', 'Giữ sân 15 phút, cần thanh toán để xác nhận.'],
               ['at_venue', 'Trả tại sân', 'Xác nhận ngay, thanh toán tại quầy trước khi check-in.']] as const).map(([value, label, hint]) =>
              <label key={value} className={`flex gap-3 p-3 rounded-control border cursor-pointer ${mode === value ? 'border-brand bg-brand-soft' : 'border-line'}`}>
                <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} />
                <span><span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-xs text-ink-secondary">{hint}</span></span>
              </label>)}
          </fieldset>
          <Notice error={save.error} />
          <Button type="submit" size="lg" fullWidth loading={save.pending} leftIcon={<CalendarPlus size={16} />}
            disabled={!ready || quote.data?.available === false}>
            {mode === 'online' ? 'Giữ sân & thanh toán' : 'Xác nhận đặt sân'}
          </Button>
        </form>
        <aside className="card-surface p-5 space-y-3">
          <h2 className="font-semibold">Tóm tắt</h2>
          <p className="text-sm text-ink-secondary">{startTime}–{endTime} · {date && fmtDate(date)}</p>
          {quote.loading && <p className="text-sm text-ink-secondary">Đang kiểm tra sân trống…</p>}
          <Notice error={quote.error} />
          {quote.data && <>
            <InlineBanner tone={quote.data.available ? 'success' : 'warning'}
              title={quote.data.available ? 'Còn sân theo yêu cầu' : 'Không đủ sân trống'}
              description={`Số sân trống: ${quote.data.availableCourtCount}`} />
            {quote.data.quote && <div className="flex items-baseline justify-between pt-2 border-t border-line">
              <span className="text-sm text-ink-secondary">Tạm tính</span>
              <span className="text-2xl font-bold text-brand num-tabular">{vnd(quote.data.quote.total)}</span>
            </div>}
          </>}
        </aside>
      </div>
    </DataPanel>
  </div>;
}

/* ============================== /bookings ============================== */

const TABS = [
  { id: 'upcoming', label: 'Sắp tới', status: 'requested,held,confirmed,checked_in' },
  { id: 'past', label: 'Đã chơi', status: 'completed,no_show' },
  { id: 'cancelled', label: 'Đã hủy / hết hạn', status: 'cancelled,expired' },
  { id: 'series', label: 'Lịch định kỳ', status: '' },
];

export const CustomerBookingsPage = () => {
  const containerClass = usePageContainerClass();
  return (
    <div className={containerClass}>
      <Access roles={['customer']}>{() => <MyBookings />}</Access>
    </div>
  );
};

function MyBookings() {
  const [tab, setTab] = useState('upcoming');
  const current = TABS.find(t => t.id === tab)!;
  return <div className="space-y-6">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-semibold text-ink">Lịch đặt sân của tôi</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Theo dõi lịch đặt sân sắp tới, lịch sử các buổi đã chơi và chuỗi lịch cố định hằng tuần.
        </p>
      </div>
      <div className="flex flex-wrap gap-2.5 shrink-0">
        <Link to="/recurring/new"><Button variant="secondary" leftIcon={<Repeat size={16} />}>Đặt lặp tuần</Button></Link>
        <Link to="/bookings/new"><Button variant="primary" leftIcon={<CalendarPlus size={16} />}>Đặt sân mới</Button></Link>
      </div>
    </div>
    <Tabs tabs={TABS} activeId={tab} onChange={setTab} />
    {tab === 'series' ? <MySeries /> : <BookingList key={tab} status={current.status} tabId={tab} />}
  </div>;
}

const EMPTY_COPY: Record<string, { title: string; description: string }> = {
  upcoming: {
    title: 'Chưa có lịch đặt sân sắp tới',
    description: 'Bạn chưa có booking nào đang giữ chỗ hoặc đã xác nhận. Hãy tra cứu sân trống và đặt lịch ngay.',
  },
  past: {
    title: 'Chưa có lịch sử buổi chơi',
    description: 'Các booking đã hoàn thành hoặc kết thúc sẽ được lưu lại tại đây để bạn tiện theo dõi.',
  },
  cancelled: {
    title: 'Không có lịch đặt đã hủy',
    description: 'Các booking đã hủy hoặc hết hạn giữ chỗ sẽ hiển thị tại mục này.',
  },
};

function BookingList({ status, tabId }: { status: string; tabId: string }) {
  const navigate = useNavigate();
  const rows = useRemote<Booking[]>(`/bookings?status=${status}`, page);
  const upcoming = status.includes('held');
  const sorted = [...(rows.data ?? [])].sort((a, b) =>
    (upcoming ? 1 : -1) * (Date.parse(a.startsAt) - Date.parse(b.startsAt)));
  const emptyMeta = EMPTY_COPY[tabId] ?? EMPTY_COPY.upcoming;

  return <DataPanel {...rows}>
    {!sorted.length ? (
      <EmptyStateBox
        title={emptyMeta.title}
        description={emptyMeta.description}
        actionLabel={tabId === 'upcoming' ? 'Đặt sân ngay' : undefined}
        onAction={tabId === 'upcoming' ? () => navigate('/bookings/new') : undefined}
      />
    ) : (
      <Table headings={['Mã', 'Khung giờ', 'Chi nhánh / loại sân', 'Sân', 'Tổng tiền', 'Trạng thái', '']}>
        {sorted.map(b => <tr key={b.bookingId} className="hover:bg-surface-muted/40 transition-colors">
          <Cell><span className="font-semibold text-ink num-tabular">#{b.bookingId}</span></Cell>
          <Cell><span className="font-medium text-ink num-tabular">{slotText(b.slot)}</span></Cell>
          <Cell>
            <span className="font-medium text-ink">{b.branchName}</span>
            <span className="block text-xs text-ink-secondary">{b.courtTypeName} · {b.courtCount} sân</span>
          </Cell>
          <Cell><span className="num-tabular">{b.courtCodes.join(', ') || '—'}</span></Cell>
          <Cell>
            <span className="font-semibold text-ink num-tabular">{b.total ? vnd(b.total) : '—'}</span>
            {b.paid ? (
              <span className="block text-xs text-state-success font-medium">Đã thanh toán</span>
            ) : (
              <span className="block text-xs text-ink-secondary">
                {b.collectionMode === 'at_venue' ? 'Trả tại sân' : 'Chưa thanh toán'}
              </span>
            )}
          </Cell>
          <Cell><BookingStatusBadge status={b.status} /></Cell>
          <Cell>
            <Link className="inline-flex items-center gap-1 text-brand font-semibold hover:underline whitespace-nowrap" to={'/bookings/' + b.bookingId}>
              Chi tiết <ArrowRight size={14} />
            </Link>
          </Cell>
        </tr>)}
      </Table>
    )}
  </DataPanel>;
}

function MySeries() {
  const navigate = useNavigate();
  const rows = useRemote<Series[]>('/recurring-series', page);
  const list = rows.data ?? [];
  return <DataPanel {...rows}>
    {!list.length ? (
      <EmptyStateBox
        title="Chưa có lịch định kỳ nào"
        description="Đăng ký lịch cố định hàng tuần giúp bạn giữ khung giờ quen thuộc mà không cần đặt lại từng buổi."
        actionLabel="Đặt lịch cố định"
        onAction={() => navigate('/recurring/new')}
      />
    ) : (
      <Table headings={['Mã', 'Giai đoạn', 'Chi nhánh', 'Số buổi', 'Tổng', 'Trạng thái', '']}>
        {list.map(s => <tr key={s.seriesId} className="hover:bg-surface-muted/40 transition-colors">
          <Cell><span className="font-semibold text-ink num-tabular">#{s.seriesId}</span></Cell>
          <Cell><span className="num-tabular">{fmtDate(s.periodStart)} → {fmtDate(s.periodEnd)}</span></Cell>
          <Cell>
            <span className="font-medium text-ink">{s.branchName}</span>
            <span className="block text-xs text-ink-secondary">{s.courtTypeName}</span>
          </Cell>
          <Cell><span className="num-tabular">{s.occurrences.filter(o => o.status !== 'cancelled').length}/{s.occurrences.length} buổi</span></Cell>
          <Cell><span className="font-semibold text-ink num-tabular">{vnd(s.total)}</span></Cell>
          <Cell><StatusBadge status={s.status} /></Cell>
          <Cell>
            <Link className="inline-flex items-center gap-1 text-brand font-semibold hover:underline whitespace-nowrap" to={'/recurring/' + s.seriesId}>
              Chi tiết <ArrowRight size={14} />
            </Link>
          </Cell>
        </tr>)}
      </Table>
    )}
  </DataPanel>;
}

/* ============================== /bookings/:id ============================== */

export const BookingDetailPage = () => {
  const containerClass = usePageContainerClass();
  return (
    <div className={containerClass}>
      <Access roles={['customer', 'staff', 'admin']}>{() => <BookingDetail />}</Access>
    </div>
  );
};

const EVENT_LABEL: Record<string, string> = {
  created: 'Tạo booking', confirmed: 'Xác nhận', cancelled: 'Hủy', rescheduled: 'Đổi lịch', checked_in: 'Check-in',
  checked_out: 'Check-out', no_show: 'Vắng mặt', expired: 'Hết hạn giữ', court_replaced: 'Đổi sân',
  collected: 'Thu tiền tại quầy', refund_requested: 'Yêu cầu hoàn tiền',
};

/** Đọc Booking và hiển thị các thao tác có thể thực hiện trước buổi. */
function BookingDetail() {
  const { id = '' } = useParams();
  const booking = useJson<Booking>('/bookings/' + encodeURIComponent(id));
  const action = useWrite();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [moveOpen, setMoveOpen] = useState(false);
  const b = booking.data;
  const role = useOptionalFoundationSession()?.account?.role;
  const future = b ? Date.parse(b.startsAt) > Date.now() : false;
  const cancellable = !!b && future && ['requested', 'held', 'confirmed'].includes(b.status);
  const run = (op: () => Promise<unknown>) => action.write(op, booking.refresh);

  return <div className="space-y-6">
    <Heading title={`Booking #${id}`}>
      <Link to="/bookings" className="text-sm font-semibold text-brand">← Lịch đặt sân</Link>
    </Heading>
    <DataPanel {...booking}>
      {b && <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-6">
          <section className="card-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-3 justify-between">
              <div className="flex items-center gap-3"><CalendarClock className="text-brand" />
                <div><p className="font-semibold">{slotText(b.slot)}</p>
                  <p className="text-sm text-ink-secondary">{b.branchName} · {b.courtTypeName} · {b.courtCount} sân</p></div>
              </div>
              <BookingStatusBadge status={b.status} />
            </div>
            {b.status === 'held' && b.holdExpiresAt && <InlineBanner tone="warning" title="Sân đang được giữ cho bạn"
              description={<span className="flex items-center gap-2">Thanh toán trước khi hết hạn:
                <HoldCountdown compact expiresAt={Date.parse(b.holdExpiresAt)} onExpire={booking.refresh} /></span>} />}
            {b.status === 'confirmed' && !b.paid && b.collectionMode === 'at_venue' &&
              <InlineBanner tone="info" title="Thanh toán tại quầy" description="Vui lòng thanh toán tại quầy trước khi check-in." />}
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <Info label="Sân">{b.courtCodes.join(', ') || (b.status === 'held' ? 'Phân sân sau khi thanh toán' : '—')}</Info>
              <Info label="Hình thức">{b.collectionMode === 'online' ? 'Thanh toán online' : 'Trả tại sân'}</Info>
              <Info label="Tổng tiền">{b.total ? vnd(b.total) : '—'} {b.paid ? '(đã thanh toán)' : '(chưa thanh toán)'}</Info>
              <Info label="Đơn hàng">{b.orderId ? `#${b.orderId} · ${b.orderStatus}` : '—'}</Info>
              {b.walkInName && <Info label="Khách walk-in">{b.walkInName} · {b.walkInPhone}</Info>}
              {b.seriesId && <Info label="Thuộc lịch định kỳ"><Link className="text-brand" to={'/recurring/' + b.seriesId}>#{b.seriesId}</Link></Info>}
              <Info label="Xác nhận lúc">{fmtDateTime(b.confirmedAt)}</Info>
              {b.checkedInAt && <Info label="Check-in">{fmtDateTime(b.checkedInAt)}</Info>}
              {b.checkedOutAt && <Info label="Check-out">{fmtDateTime(b.checkedOutAt)}</Info>}
            </dl>
          </section>
          {future && b.status === 'confirmed' &&
            <AttachCoach key={b.bookingId} booking={b} operator={role === 'staff' || role === 'admin'} onDone={booking.refresh} />}
          {!!b.priceBlocks?.length && <section className="space-y-2"><h2 className="font-semibold">Chi tiết giá (block 30 phút)</h2>
            <Table headings={['Giờ', 'Số sân', 'Đơn giá', 'Thành tiền']}>
              {b.priceBlocks.map(p => <tr key={p.startsAt}><Cell>{p.localTime}</Cell><Cell>{p.courtQuantity}</Cell>
                <Cell>{vnd(p.unitPrice)}</Cell><Cell>{vnd(p.amount)}</Cell></tr>)}
            </Table></section>}
          {!!b.history?.length && <section className="card-surface p-5 space-y-3"><h2 className="font-semibold">Lịch sử</h2>
            <Timeline items={b.history.map(h => ({ time: fmtDateTime(h.happenedAt), title: EVENT_LABEL[h.eventKind] ?? h.eventKind,
              subtitle: [h.statusBefore && h.statusAfter && h.statusBefore !== h.statusAfter
                ? `${STATUS_LABEL[h.statusBefore] ?? h.statusBefore} → ${STATUS_LABEL[h.statusAfter] ?? h.statusAfter}` : '',
                h.startsAfter && h.startsBefore && h.startsBefore !== h.startsAfter ? `${fmtDateTime(h.startsBefore)} → ${fmtDateTime(h.startsAfter)}` : '',
                h.priceAfter && h.priceBefore !== h.priceAfter && h.priceBefore ? `${vnd(h.priceBefore)} → ${vnd(h.priceAfter)}` : '',
                h.reason ?? ''].filter(Boolean).join(' · ') || undefined,
              tone: h.eventKind === 'cancelled' || h.eventKind === 'expired' ? 'danger' as const : undefined }))} />
          </section>}
        </div>
        <aside className="card-surface p-5 space-y-3">
          <h2 className="font-semibold">Thao tác</h2>
          <Notice error={action.error} />
          {b.status === 'held' && !b.paid && <Button fullWidth loading={action.pending}
            onClick={() => run(() => bookingApi.pay(b.bookingId))}>Thanh toán (mô phỏng)</Button>}
          {cancellable && ['held', 'confirmed'].includes(b.status) && <Button fullWidth variant="secondary"
            onClick={() => setMoveOpen(true)}>Đổi lịch</Button>}
          {cancellable && <Button fullWidth variant="danger" onClick={() => setCancelOpen(true)}>Hủy booking</Button>}
          {!cancellable && b.status !== 'held' && <p className="text-sm text-ink-secondary">Không còn thao tác khả dụng cho booking này.</p>}
          <p className="text-xs text-ink-secondary">Hủy trước giờ chơi ít nhất 24 giờ được hoàn 100% (nếu đã thanh toán).</p>
        </aside>
        <ConfirmModal open={cancelOpen} onClose={() => setCancelOpen(false)} danger title="Hủy booking?"
          confirmLabel="Hủy booking" cancelLabel="Giữ lại"
          description={`Booking #${b.bookingId} — ${slotText(b.slot)}.`}
          consequenceNote={b.paid ? (b.fullRefundEligible ? 'Bạn đủ điều kiện hoàn 100% số tiền đã thanh toán.'
            : 'Hủy trong vòng 24 giờ trước giờ chơi: không được hoàn tiền.') : 'Sân sẽ được trả lại ngay.'}
          onConfirm={() => run(() => bookingApi.cancel(b.bookingId, reason))}>
          <TextInput label="Lý do (không bắt buộc)" value={reason} maxLength={1000} onChange={e => setReason(e.target.value)} />
        </ConfirmModal>
        {moveOpen && <RescheduleModal booking={b} onClose={() => setMoveOpen(false)} onDone={() => { setMoveOpen(false); booking.refresh(); }} />}
      </div>}
    </DataPanel>
  </div>;
}

/** Đặt HLV bổ sung trong khoảng thời gian của một Booking đã xác nhận. */
function AttachCoach({ booking, operator, onDone }: { booking: Booking; operator: boolean; onDone: () => void }) {
  const result = useJson<CoachOption[]>(bookBranch(booking.branchId) + '/bookable-coaches');
  const save = useWrite();
  const [done, setDone] = useState(false);

  /** Gửi khung giờ thuê và tải lại thông tin Booking sau khi lưu. */
  function attach(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    const base = operator ? opsBranch(booking.branchId) : '';
    void save.write(() => api(base + '/bookings/' + booking.bookingId + '/coach', 'POST', payload),
      () => { setDone(true); onDone(); });
  }

  return <DataPanel {...result}>
    {!!result.data?.length && <form className="card-surface space-y-3 p-5" onSubmit={attach}>
      <h2 className="font-semibold">Thuê HLV</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectInput label="HLV" name="coachId" options={result.data.map(coach => ({ value: coach.coachId, label: coach.name }))} />
        <TextInput label="Bắt đầu" name="startTime" type="time" defaultValue={booking.slot.startTime} required />
        <TextInput label="Kết thúc" name="endTime" type="time" defaultValue={booking.slot.endTime} required />
      </div>
      <Notice error={save.error} />
      {done && <div role="status" className="rounded-control border border-state-success-border bg-state-success-bg p-3 text-sm text-state-success">Đã lưu lượt thuê huấn luyện viên.</div>}
      <Button type="submit" loading={save.pending}>Đặt HLV</Button>
    </form>}
  </DataPanel>;
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-xs text-ink-secondary">{label}</dt><dd className="font-medium">{children}</dd></div>;
}

function RescheduleModal({ booking, onClose, onDone }: { booking: Booking; onClose: () => void; onDone: () => void }) {
  const minutes = useMemo(() => (Date.parse(booking.endsAt) - Date.parse(booking.startsAt)) / 60000, [booking]);
  const [date, setDate] = useState(booking.slot.date);
  const [startTime, setStart] = useState(booking.slot.startTime);
  const [duration, setDuration] = useState(minutes);
  const save = useWrite();
  const endTime = addMinutes(startTime, duration);
  return <Modal open onClose={onClose} title="Đổi lịch booking" description="Giữ nguyên số sân và loại sân. Nếu đã thanh toán, khung giờ mới phải cùng giá."
    footer={<><Button variant="secondary" onClick={onClose}>Đóng</Button>
      <Button loading={save.pending} onClick={() => save.write(() => bookingApi.reschedule(booking.bookingId, { date, startTime, endTime }), onDone)}>
        Đổi sang {startTime}–{endTime}</Button></>}>
    <div className="space-y-4">
      <TextInput label="Ngày" type="date" min={localDate()} value={date} onChange={e => setDate(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <SelectInput label="Bắt đầu" value={startTime} onChange={e => setStart(e.target.value)}
          options={HALF_HOURS.map(t => ({ value: t, label: t }))} />
        <SelectInput label="Thời lượng" value={String(duration)} onChange={e => setDuration(Number(e.target.value))}
          options={[...new Set([...DURATIONS, minutes])].sort((a, b) => a - b).map(m => ({ value: String(m), label: `${m} phút` }))} />
      </div>
      <Notice error={save.error} />
    </div>
  </Modal>;
}
