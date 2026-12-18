import { useVenueClock } from '../../utils/useVenueClock';
import { futureSlot } from '../../utils/inputValidation';
import { bookingCode, transactionCode, seriesCode, orderCode, orderStatusLabels } from '../../utils/format';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarClock, CalendarPlus, Repeat } from 'lucide-react';
import { applyMyVoucher, voucherUnusableReason } from '../../api/finance';
import { api, ApiError, bookBranch, opsBranch, quotePath, vnd } from '../../api/tv2';
import type { Availability, BranchOption, CourtType } from '../../api/tv2';
import { badgeKey, bookingApi, fmtDate, fmtDateTime, addMinutes, newRequestId, page, slotText,
  STATUS_LABEL } from '../../api/tv3';
import type { Booking, BookingSelection, CollectionMode, Series } from '../../api/tv3';
import { Button, HoldCountdown, InlineBanner, SelectInput, StatusBadge, Tabs, TextInput, Timeline } from '../../components/ui/Primitives';
import { ConfirmModal, EmptyStateBox, Modal } from '../../components/ui/Overlays';
import { useOptionalFoundationSession } from '../../context/foundationSessionContext';
import { bookingDurations, bookingStartTimes } from '../../utils/bookingSelection';
import { addMinutesToTime } from '../../utils/format';
import { groupCourtPrices, quoteWithDiscount } from '../tv2/priceGroups';
import { Access, Cell, DataPanel, Heading, Notice, Table, submit, useJson, useList, useRemote, useWrite } from '../tv2/Shared';
import { RecurringSeriesDetailModal } from './Recurring';
import { useCoachSync } from '../useCoachSync';
import { type BookableCoach, CoachSummary, CoachPicker, coachQuery, noCoach } from '../tv2/BookingOptions';
import { bookingThrough } from '../tv2/availabilityState';



function usePageContainerClass() {
  const session = useOptionalFoundationSession();
  const role = session?.account?.role;
  const isOpsShell = role === 'admin' || role === 'staff';
  return isOpsShell ? 'space-y-6' : 'max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6';
}

export function BookingStatusBadge({ status, courtInUse }: { status: string; courtInUse?: boolean }) {
  const label = status === 'checked_in' && !courtInUse ? 'Đã check-in' : STATUS_LABEL[status];
  return <StatusBadge status={badgeKey(status)} customLabel={label} />;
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
  const [params] = useSearchParams();
  const selectionId = params.get('selection');
  if (!selectionId || params.size !== 1 || !/^[0-9a-f-]{36}$/.test(selectionId)) {
    return <Navigate to="/availability" replace/>;
  }
  return (
    <div className={containerClass}>
      <Access roles={['customer']}>{() => <BookingConfirmation key={selectionId} selectionId={selectionId}/>}</Access>
    </div>
  );
};

function BookingConfirmation({selectionId}: {selectionId: string}) {
  const selection = useJson<BookingSelection>('/bookings/selections/' + encodeURIComponent(selectionId));
  return <>
    <DataPanel {...selection}>
      {selection.data && <NewBookingForm schedule={selection.data} bookingRequestId={selectionId}/>}
    </DataPanel>
    {!!selection.error && <Link to="/availability" className="font-semibold text-brand hover:underline">Tra cứu sân lại</Link>}
  </>;
}

/** Gửi một yêu cầu đặt sân có thể kèm HLV trong cùng khung chơi. */
function NewBookingForm({schedule, bookingRequestId}: {schedule: BookingSelection; bookingRequestId: string}) {
  const {branchId, courtTypeId, date, startTime, endTime, courtCount} = schedule;
  const navigate = useNavigate();
  const branches = useList<BranchOption>('/branches');
  const [coach, setCoach] = useState(noCoach);
  const [review, setReview] = useState(false);
  const [voucherChoice, setVoucher] = useState('');
  const wallet = useJson<{vouchers:{voucherId:string; voucherOfferId:string; discountAmount:string; status:string}[]}>('/loyalty');
  const offers = useList<{voucherOfferId:string; minOrderAmount:string}>('/booking-offers');
  const gateway = useJson<{enabled:boolean}>('/payments/vnpay/config');
  const branch = branches.data?.find(row => row.branchId === branchId);
  const types = useList<CourtType>(branch ? bookBranch(branchId) + '/court-types' : null);
  const type = types.data?.find(row => row.courtTypeId === courtTypeId);
  const {today, now} = useVenueClock();
  const validDate = date >= today && date <= bookingThrough(today) && futureSlot(date, startTime, now);
  const [mode, setMode] = useState<CollectionMode>('at_venue');
  const ready = !!type && validDate;
  const quote = useJson<Availability>(ready ? quotePath(branchId, { courtTypeId, date, startTime, endTime, courtCount:String(courtCount),
    ...coachQuery(coach) }) : null);
  const total = Number(quote.data?.quote?.total ?? 0);
  const voucherRows = (wallet.data?.vouchers ?? []).map(item => ({
    item,
    reason: total > 0 ? voucherUnusableReason(item, offers.data ?? [], total, true) : 'Chưa có tạm tính',
  }));
  const vouchers = total > 0 ? voucherRows.filter(row => !row.reason).map(row => row.item) : [];
  const blockedVouchers = total > 0 ? voucherRows.filter(row => row.reason) : [];
  const selected = vouchers.find(item => item.voucherId === voucherChoice);
  const gross = quote.data?.quote?.total ?? '0';
  const priced = selected && (mode === 'online' || !review) ? quoteWithDiscount(gross, selected.discountAmount) : null;
  const expectedTotal = priced?.applied ? priced.payable : gross;
  const payload = { ...schedule, collectionMode: mode,
    coachSlot: coach.coachId ? coach : undefined, voucherId:selected?.voucherId, expectedTotal };
  const save = useWrite();

  const search = new URLSearchParams({branch:branchId, date, startTime, endTime});

  function book() {
    if (!ready || !futureSlot(date, startTime) || !quote.data?.available || !quote.data.quote || save.pending) return;
    if (!review) {
      if (selected && (gateway.data?.enabled || import.meta.env.DEV)) setMode('online');
      setReview(true);
      return;
    }
    void save.write(async () => {
      try {
        const created = await bookingApi.create({ ...payload, bookingRequestId });
        if (mode === 'online' && selected?.voucherId && created.orderId) {
          await applyMyVoucher(created.orderId, selected.voucherId);
        }
        navigate('/bookings/' + created.bookingId, { replace:true });
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          setReview(false);
          quote.refresh();
          wallet.refresh();
        }
        throw error;
      }
    }, () => undefined);
  }

  return <div className="space-y-6">
    <Heading title="Xác nhận đặt sân">
      {!save.pending && <Link to={`/availability?${search}`} className="text-sm font-semibold text-brand hover:underline">
        Thay đổi lịch sân
      </Link>}
    </Heading>
    <DataPanel {...branches} empty={!branches.data?.length}>
      <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
        <form onSubmit={submit(book)} className="card-surface p-5 space-y-5">
          <section className="space-y-3 border-b border-line pb-5">
            <h2 className="font-semibold">Lịch sân đã chọn</h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <Info label="Chi nhánh">{branch?.name ?? 'Không khả dụng'}</Info>
              <Info label="Ngày chơi">{fmtDate(date)}</Info>
              <Info label="Khung giờ">{startTime} – {endTime}</Info>
              <Info label="Loại sân">{type?.name ?? (types.loading ? 'Đang tải…' : 'Không khả dụng')}</Info>
              {courtCount !== 1 && <Info label="Số sân đặt">{courtCount}</Info>}
            </dl>
            <Notice error={types.error} retry={types.refresh}/>
            {(!branch || (types.data && !type) || !validDate) &&
              <InlineBanner tone="warning" title="Lịch đã chọn không còn khả dụng" description="Chọn Thay đổi lịch sân để tra cứu lại."/>}
          </section>
          <fieldset className="space-y-4" disabled={!ready || review || save.pending} onChange={save.reset}>
          <CoachPicker branch={branchId} date={date} start={startTime} end={endTime} choice={coach} change={setCoach} />
          <Notice error={wallet.error} retry={wallet.refresh} />
          <Notice error={offers.error} retry={offers.refresh} />
          <SelectInput label="Voucher trong ví" value={selected?.voucherId ?? ''}
            onChange={event => setVoucher(event.target.value)}
            options={[{value:'',label:'Không dùng voucher'}, ...vouchers.map(item => ({
              value:item.voucherId,label:'#' + item.voucherId + ' · Giảm ' + vnd(item.discountAmount)
            }))]} />
          {blockedVouchers.length > 0 && (
            <ul className="text-sm text-ink-secondary space-y-1">
              {blockedVouchers.map(row => (
                <li key={row.item.voucherId}>#{row.item.voucherId} · Giảm {vnd(row.item.discountAmount)} · {row.reason}</li>
              ))}
            </ul>
          )}
          {!selected && voucherChoice && !wallet.loading && !offers.loading &&
            <p role="status">Voucher đã chọn chưa có trong ví hoặc không áp dụng được cho đơn này.</p>}
          </fieldset>
          {review && <fieldset className="space-y-3" disabled={save.pending}>
            <legend className="font-semibold">Chọn phương thức thanh toán</legend>
            <label className="flex gap-2"><input type="radio" name="mode" checked={mode === 'online'}
              disabled={!gateway.data?.enabled && !import.meta.env.DEV} onChange={() => setMode('online')} />
              Thanh toán online · {gateway.data?.enabled ? 'Giữ sân tối đa 15 phút' : 'Chưa cấu hình cổng thanh toán'}</label>
            <label className="flex gap-2"><input type="radio" name="mode" checked={mode === 'at_venue'}
              onChange={() => setMode('at_venue')} />Trả tại sân trước khi check-in</label>
            <Button type="button" variant="secondary" onClick={() => setReview(false)}>Sửa HLV và voucher</Button>
          </fieldset>}
          <Notice error={save.error} />
          <Button type="submit" size="lg" fullWidth loading={save.pending} leftIcon={<CalendarPlus size={16} />}
            disabled={!ready || !quote.data?.available || !quote.data.quote || wallet.loading || offers.loading}>
            {!review ? 'Chọn cách thanh toán' : mode === 'online' ? 'Giữ sân & thanh toán' : 'Hoàn tất đặt sân'}
          </Button>
        </form>
        <aside className="card-surface p-5 space-y-3">
          <h2 className="font-semibold">Tóm tắt</h2>
          {quote.loading && <p className="text-sm text-ink-secondary">Đang kiểm tra sân trống…</p>}
          <Notice error={quote.error} retry={quote.refresh} />
          {quote.data && <>
            <InlineBanner tone={quote.data.available ? 'success' : 'warning'}
              title={quote.data.available ? 'Có sân trống'
                : quote.data.availableCourtCount >= courtCount && quote.data.coachAvailable === false
                  ? 'HLV không rảnh trong khung đã chọn' : 'Không đủ sân trống'}
              description={quote.data.available ? 'Mã sân sẽ hiển thị trong chi tiết đặt sân sau khi xác nhận.' : undefined} />
            {quote.data.quote?.coachFee && <p className="text-sm text-ink-secondary">Phí HLV {vnd(quote.data.quote.coachFee)}</p>}
            {priced?.applied && selected && quote.data.quote && <>
              <p className="flex justify-between gap-3 text-sm num-tabular">
                <span className="text-ink-secondary">Tạm tính trước giảm</span>
                <span>{vnd(quote.data.quote.total)}</span>
              </p>
              <p className="flex justify-between gap-3 text-sm num-tabular">
                <span>Giảm voucher</span>
                <span>−{vnd(selected.discountAmount)}</span>
              </p>
            </>}
            {selected && review && mode !== 'online' && <p className="text-sm text-ink-secondary">Voucher chỉ áp dụng khi thanh toán online.</p>}
            {quote.data.quote && <div className="flex items-baseline justify-between pt-2 border-t border-line">
              <span className="text-sm text-ink-secondary">Tạm tính</span>
              <span className="text-2xl font-bold text-brand num-tabular">{vnd(expectedTotal)}</span>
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
  { id: 'past', label: 'Đã chơi', status: 'completed' },
  { id: 'cancelled', label: 'Đã hủy / hết hạn / vắng mặt', status: 'cancelled,expired,no_show' },
  { id: 'series', label: 'Lịch định kỳ', status: '' },
];

export const CustomerBookingsPage = ({ mode = 'bookings' }: { mode?: 'bookings' | 'recurring' }) => {
  const containerClass = usePageContainerClass();
  const { id: detailId } = useParams<{ id?: string }>();
  const session = useOptionalFoundationSession();
  const role = session?.account?.role;

  if (!session?.loading && (role === 'staff' || role === 'admin')) {
    if (mode === 'recurring' && detailId) {
      return <Navigate to={`/ops/bookings?detailSeriesId=${encodeURIComponent(detailId)}`} replace />;
    }
    if (detailId) {
      return <Navigate to={`/ops/bookings?detailBookingId=${encodeURIComponent(detailId)}`} replace />;
    }
    return <Navigate to="/ops/bookings" replace />;
  }

  return (
    <div className={containerClass}>
      <Access roles={['customer']}>{() => <MyBookings mode={mode} detailId={detailId} />}</Access>
    </div>
  );
};

function MyBookings({ mode, detailId }: { mode: 'bookings' | 'recurring'; detailId?: string }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(() =>
    mode === 'recurring' || searchParams.get('tab') === 'series' ? 'series' : 'upcoming'
  );
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (mode === 'recurring') setTab('series');
  }, [mode]);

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
        <Link to="/availability"><Button variant="primary" leftIcon={<CalendarPlus size={16} />}>Đặt sân mới</Button></Link>
      </div>
    </div>
    <Tabs tabs={TABS} activeId={tab} onChange={setTab} />
    {tab === 'series' ? <MySeries key={`series:${refreshKey}`} /> : <BookingList key={`${tab}:${refreshKey}`} status={current.status} tabId={tab} />}
    {mode === 'bookings' && detailId && (
      <BookingDetailModal
        bookingId={detailId}
        onClose={() => navigate('/bookings')}
        onChanged={() => setRefreshKey(k => k + 1)}
      />
    )}
    {mode === 'recurring' && detailId && (
      <RecurringSeriesDetailModal
        seriesId={detailId}
        onClose={() => navigate('/bookings?tab=series')}
        onChanged={() => setRefreshKey(k => k + 1)}
      />
    )}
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
    title: 'Chưa có lượt hủy, hết hạn hoặc vắng mặt',
    description: 'Lịch đã hủy, hết hạn giữ chỗ hoặc được ghi nhận vắng mặt sẽ hiển thị tại đây.',
  },
};

function BookingList({ status, tabId }: { status: string; tabId: string }) {
  const navigate = useNavigate();
  const rows = useRemote<Booking[]>(`/bookings?status=${status}`, page);
  // Booking IDs are assigned on creation and stay unchanged when a session moves.
  const sorted = [...(rows.data ?? [])].sort((a, b) =>
    tabId === 'upcoming'
      ? b.bookingId.localeCompare(a.bookingId, 'en', { numeric: true })
      : Date.parse(b.startsAt) - Date.parse(a.startsAt));
  const emptyMeta = EMPTY_COPY[tabId] ?? EMPTY_COPY.upcoming;

  return <DataPanel {...rows}>
    {!sorted.length ? (
      <EmptyStateBox
        title={emptyMeta.title}
        description={emptyMeta.description}
        actionLabel={tabId === 'upcoming' ? 'Đặt sân ngay' : undefined}
        onAction={tabId === 'upcoming' ? () => navigate('/availability') : undefined}
      />
    ) : (
      <Table headings={['STT', 'Mã đặt sân', 'Khung giờ', 'Chi nhánh / loại sân', 'Sân', 'Tổng tiền', 'Trạng thái', '']}>
        {sorted.map((b, index) => <tr key={b.bookingId} className="hover:bg-surface-muted/40 transition-colors">
          <Cell>{index + 1}</Cell>
          <Cell>
            <span className="font-semibold text-ink num-tabular whitespace-nowrap">{bookingCode(b.bookingId)}</span>
            {b.seriesId && <span className="block text-xs text-ink-secondary whitespace-nowrap">Định kỳ · {seriesCode(b.seriesId)}</span>}
          </Cell>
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
          <Cell><BookingStatusBadge status={b.status} courtInUse={b.courts?.some(court => court.allocationStatus === 'in_use')} /></Cell>
          <Cell>
            <div className="flex flex-col items-start gap-1">
              <Link className="inline-flex items-center gap-1 text-brand font-semibold hover:underline whitespace-nowrap" to={'/bookings/' + b.bookingId}>
                Chi tiết <ArrowRight size={14} />
              </Link>
              {b.status === 'held' && !b.paid && b.collectionMode === 'online' && b.orderId && (
                <Link className="text-sm font-semibold text-brand hover:underline whitespace-nowrap" to={`/orders/${b.orderId}/payment`}>
                  Thanh toán
                </Link>
              )}
            </div>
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
      <Table headings={['STT', 'Mã lịch', 'Giai đoạn', 'Chi nhánh', 'Số buổi', 'Tổng', 'Trạng thái', '']}>
        {list.map((s, index) => <tr key={s.seriesId} className="hover:bg-surface-muted/40 transition-colors">
          <Cell>{index + 1}</Cell>
          <Cell><span className="font-semibold text-ink num-tabular whitespace-nowrap">{seriesCode(s.seriesId)}</span></Cell>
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

/* ============================== POPUP /bookings/:id ============================== */

export const EVENT_LABEL: Record<string, string> = {
  coach_added: 'Đặt thêm huấn luyện viên',
  coach_changed: 'Đổi huấn luyện viên',
  coach_ended: 'HLV kết thúc sớm',
  created: 'Tạo booking', confirmed: 'Xác nhận', cancelled: 'Hủy', rescheduled: 'Đổi lịch', checked_in: 'Check-in',
  checked_out: 'Check-out', court_use_started: 'Bàn giao sân', no_show: 'Vắng mặt', expired: 'Hết hạn giữ', court_replaced: 'Đổi sân',
  collected: 'Thu tiền tại quầy', refund_requested: 'Yêu cầu hoàn tiền',
};

// The dev proxy returns a bare 500 while Spring is restarting.
async function loadBookingDetail(path: string, signal: AbortSignal): Promise<Booking> {
  const delays = [1000, 2000, 4000];
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try {
      return await api<Booking>(path, 'GET', undefined, signal);
    } catch (error) {
      const proxyFailure = error instanceof ApiError && !error.problem &&
        [500, 502, 503, 504].includes(error.status);
      if (signal.aborted || attempt >= delays.length || !(proxyFailure || error instanceof TypeError)) {
        throw error;
      }
      await new Promise(resolve => window.setTimeout(resolve, delays[attempt]));
    }
  }
}

/** Đọc Booking trong hộp thoại Popup và hiển thị các thao tác có thể thực hiện trước buổi. */
export function BookingDetailModal({
  bookingId: id,
  onClose,
  onChanged,
  onOpenSeries,
}: {
  bookingId: string;
  onClose: () => void;
  onChanged?: () => void;
  onOpenSeries?: (seriesId: string) => void;
}) {
  const navigate = useNavigate();
  const booking = useJson<Booking>('/bookings/' + encodeURIComponent(id), id, true);
  const [returnParams] = useSearchParams();
  const providerResponse = returnParams.get('vnp_ResponseCode');
  const action = useWrite();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [moveOpen, setMoveOpen] = useState(false);
  const b = booking.data;
  const role = useOptionalFoundationSession()?.account?.role;
  useEffect(() => {
    const waitingForCollection = role === 'customer' && b?.status === 'confirmed' &&
      b.collectionMode === 'at_venue' && !b.paid;
    if (b?.status !== 'held' && !waitingForCollection) return;
    const timer = window.setTimeout(booking.refresh, 10000);
    window.addEventListener('focus', booking.refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', booking.refresh);
    };
  }, [b, role, booking.refresh]);
  const operator = role === 'staff' || role === 'admin';
  const future = b ? Date.parse(b.startsAt) > Date.now() : false;
  const active = !!b && future && ['requested', 'held', 'confirmed'].includes(b.status);
  const collectedAtVenue = !operator && b?.collectionMode === 'at_venue' && b.paid;
  const cancellable = active && !collectedAtVenue;
  const createdAt = b?.history?.find(entry => entry.eventKind === 'created')?.happenedAt;
  useCoachSync(booking.refresh, !!b && (b.status==='checked_in' || (b.status==='confirmed' && (role!=='customer' || b.collectionMode!=='at_venue' || b.paid))) && !action.pending && !moveOpen && !cancelOpen);
  const hasCoach = b?.coachSessions?.some(c => c.status === 'held' || c.status === 'confirmed');
  useEffect(() => {
    if (collectedAtVenue) setCancelOpen(false);
  }, [collectedAtVenue]);
  useEffect(() => {
    if (action.error instanceof ApiError && action.error.problem?.code === 'VENUE_PAYMENT_COLLECTED') {
      setCancelOpen(false);
      booking.refresh();
    }
  }, [action.error, booking.refresh]);
  const refreshAll = () => {
    booking.refresh();
    onChanged?.();
  };
  const run = (op: () => Promise<unknown>) => action.write(op, refreshAll);

  return <>
    <Modal
      open
      onClose={onClose}
      size="xl" height="tall"
      title={`Chi tiết đặt sân ${bookingCode(id)}`}
      description={b ? `${b.branchName} · ${b.courtTypeName} · ${slotText(b.slot)}` : undefined}
      footer={<Button variant="secondary" onClick={onClose}>Đóng</Button>}
    >
      <DataPanel {...booking}>
        {b && <div className="grid lg:grid-cols-[1fr_300px] gap-6 items-start">
          <div className="space-y-6">
            <section className="card-surface p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3 justify-between">
                <div className="flex items-center gap-3"><CalendarClock className="text-brand" />
                  <div><p className="font-semibold">{slotText(b.slot)}</p>
                    <p className="text-sm text-ink-secondary">{b.branchName} · {b.courtTypeName} · {b.courtCount} sân · {durationText(b.startsAt, b.endsAt)}</p></div>
                </div>
                <BookingStatusBadge status={b.status} courtInUse={b.courts?.some(court => court.allocationStatus === 'in_use')} />
              </div>
              {b.status === 'held' && b.holdExpiresAt && <InlineBanner tone="warning" title={hasCoach ? 'Đang giữ sân và huấn luyện viên' : 'Sân đang được giữ cho bạn'}
                description={<span className="flex flex-wrap items-center gap-2">Thanh toán trước {timestamp(b.holdExpiresAt)}
                  <HoldCountdown compact expiresAt={Date.parse(b.holdExpiresAt)} onExpire={refreshAll} /></span>} />}
              {b.status === 'confirmed' && !b.paid && b.collectionMode === 'at_venue' &&
                <InlineBanner tone="info" title="Thanh toán tại quầy" description="Vui lòng thanh toán tại quầy trước khi check-in." />}
              <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <Info label="Mã sân được xếp">
                  {b.courtCodes.length > 0
                    ? <strong className="text-base text-brand">{b.courtCodes.join(', ')}</strong>
                    : b.status === 'held' ? 'Hiển thị sau khi thanh toán' : '—'}
                </Info>
                <Info label="Hình thức">{b.collectionMode === 'online' ? 'Thanh toán online' : 'Trả tại sân'}</Info>
                <Info label="Đơn chính">{b.total ? vnd(b.total) : '—'} {b.paid ? '(đã thanh toán)' : '(chưa thanh toán)'}</Info>
                <Info label="Đơn hàng">
                  {b.orderId ? (
                    <Link
                      className="text-brand font-semibold hover:underline"
                      to={operator ? `/ops/orders/${b.orderId}?branchId=${encodeURIComponent(b.branchId)}` : `/orders/${b.orderId}`}
                    >
                      {orderCode(b.orderId)} · {orderStatusLabels[b.orderStatus ?? ''] ?? 'Chưa rõ trạng thái'}
                    </Link>
                  ) : '—'}
                </Info>
                {operator && <Info label={b.walkInName ? 'Khách vãng lai' : 'Khách hàng'}>
                  {b.customerName || b.walkInName || 'Chưa có tên khách'} · {b.customerPhone || b.walkInPhone || 'Chưa có SĐT'}
                </Info>}
                {b.seriesId && (
                  <Info label="Thuộc lịch định kỳ">
                    {onOpenSeries ? (
                      <button
                        type="button"
                        onClick={() => onOpenSeries(b.seriesId!)}
                        className="text-brand font-semibold hover:underline cursor-pointer"
                      >
                        {seriesCode(b.seriesId)}
                      </button>
                    ) : (
                      <Link className="text-brand font-semibold hover:underline" to={'/recurring/' + b.seriesId}>{seriesCode(b.seriesId)}</Link>
                    )}
                  </Info>
                )}
                {createdAt && <Info label="Tạo lúc">{fmtDateTime(createdAt)}</Info>}
                {b.confirmedAt && <Info label="Xác nhận lúc">{fmtDateTime(b.confirmedAt)}</Info>}
                {b.checkedInAt && <Info label="Check-in">{fmtDateTime(b.checkedInAt)}</Info>}
                {b.checkedOutAt && <Info label="Check-out">{fmtDateTime(b.checkedOutAt)}</Info>}
              </dl>
            </section>
            {!!b.coachSessions?.length && <CoachItinerary booking={b}
              swap={future && b.status==='confirmed' ? {operator,onDone:refreshAll} : undefined}
              endCoach={operator && b.status === 'checked_in' && b.courts?.some(c=>c.allocationStatus==='in_use') && !action.pending
                ? c => {
                  if (window.confirm('Kết thúc lượt dạy của ' + c.name + ' ngay? Sân vẫn được giữ. Thù lao sẽ chờ đối soát.')) {
                    void run(() => api(opsBranch(b.branchId) + '/bookings/' + b.bookingId + '/coaches/' + c.reservationId + '/end', 'POST'));
                  }
                } : undefined}/>}
            {!hasCoach && future && b.status === 'confirmed' &&
              <AttachCoach key={b.bookingId} booking={b} operator={operator} onDone={refreshAll} />}
            {(!!b.priceBlocks?.length || b.priceSummary) && <section className="space-y-2"><h3 className="font-semibold">Chi tiết giá</h3>
              {!!b.priceBlocks?.length && <Table headings={['Khung giờ', 'Số sân', 'Đơn giá / 30 phút / sân', 'Thành tiền']}>
                {groupCourtPrices(b.priceBlocks.map(p => ({
                  startTime: p.localTime, endTime: addMinutesToTime(p.localTime, 30),
                  courtCount: p.courtQuantity, unitPrice: p.unitPrice, amount: p.amount,
                }))).map(p => <tr key={p.startTime}><Cell>{p.startTime}–{p.endTime}</Cell><Cell>{p.courtCount}</Cell>
                  <Cell>{vnd(p.unitPrice)}</Cell><Cell>{vnd(p.amount)}</Cell></tr>)}
              </Table>}
              <BookingPriceSummary booking={b} />
            </section>}
            {!!b.payments?.length && <section className="card-surface space-y-3 p-5">
              <h3 className="font-semibold">Các khoản đã thu</h3>
              {b.payments.map(p => <dl key={p.transactionId} className="grid gap-3 border-t border-line pt-3 text-sm sm:grid-cols-2">
                <Info label="Đơn hàng">{orderCode(p.orderId)} · {p.amount == null ? 'Đã thu' : vnd(p.amount)}</Info>
                <Info label="Phương thức">{paymentMethod(p.method)}</Info>
                <Info label="Ghi nhận lúc">{timestamp(p.creditedAt)}</Info>
                <Info label="Mã giao dịch nội bộ">{transactionCode(p.transactionId)}</Info>
              </dl>)}
            </section>}
            {!!b.history?.length && <section className="card-surface p-5 space-y-3"><h3 className="font-semibold">Lịch sử</h3>
              <Timeline items={b.history.map(h => ({ time: fmtDateTime(h.happenedAt), title: EVENT_LABEL[h.eventKind] ?? h.eventKind,
                subtitle: [h.statusBefore && h.statusAfter && h.statusBefore !== h.statusAfter
                  ? `${STATUS_LABEL[h.statusBefore] ?? h.statusBefore} → ${STATUS_LABEL[h.statusAfter] ?? h.statusAfter}` : '',
                  h.startsAfter && h.startsBefore && h.startsBefore !== h.startsAfter ? `${fmtDateTime(h.startsBefore)} → ${fmtDateTime(h.startsAfter)}` : '',
                  h.priceAfter && h.priceBefore !== h.priceAfter && h.priceBefore ? `${vnd(h.priceBefore)} → ${vnd(h.priceAfter)}` : '',
                  h.reason ?? '', h.operatorName].filter(Boolean).join(' · ') || undefined,
                tone: h.eventKind === 'cancelled' || h.eventKind === 'expired' ? 'danger' as const : undefined }))} />
            </section>}
          </div>
          <aside className="card-surface p-5 space-y-3">
            <h3 className="font-semibold">Thao tác</h3>
            <Notice error={action.error} />
            {!operator && b.status === 'held' && !b.paid && providerResponse && (
              <p role="status" className="text-sm text-ink-secondary">{providerResponse === '00'
                ? 'Đang chờ máy chủ xác minh khoản thu. Nếu đã bị trừ tiền, vui lòng không thanh toán lại.'
                : 'Chưa ghi nhận thanh toán. Bạn có thể thử lại trong thời gian giữ sân.'}</p>
            )}
            {!operator && b.orderId && b.status === 'held' && !b.paid && b.collectionMode === 'online' && providerResponse !== '00' && (
              <Button fullWidth onClick={() => { onClose(); navigate(`/orders/${b.orderId}/payment`); }}>
                {providerResponse ? 'Thử lại thanh toán' : 'Thanh toán online'}
              </Button>
            )}
            {import.meta.env.DEV && !operator && b.status === 'held' && !b.paid && <Button fullWidth variant="secondary" loading={action.pending}
              onClick={() => run(() => bookingApi.pay(b.bookingId))}>Thanh toán (mô phỏng)</Button>}
            {cancellable && ['held', 'confirmed'].includes(b.status) && <Button fullWidth variant="secondary"
              onClick={() => setMoveOpen(true)}>Đổi lịch</Button>}
            {cancellable && <Button fullWidth variant="danger" onClick={() => setCancelOpen(true)}>Hủy booking</Button>}
            {!operator && b.paid && b.orderId && <Button fullWidth variant="secondary"
              onClick={() => { onClose(); navigate(`/orders/${b.orderId}`); }}>Xem đơn và yêu cầu hoàn tiền</Button>}
            {!active && !b.paid && b.status !== 'held' && <p className="text-sm text-ink-secondary">Không còn thao tác khả dụng cho booking này.</p>}
            {active && b.paid && <p className="text-xs text-ink-secondary">{collectedAtVenue
              ? 'Đã thu tiền tại sân. Vui lòng liên hệ quầy nếu cần hủy lịch.'
              : b.fullRefundEligible ? 'Hủy lúc này sẽ gửi yêu cầu hoàn tiền.' : 'Hủy trong vòng 24 giờ trước giờ chơi sẽ không được hoàn tiền.'}</p>}
          </aside>
        </div>}
      </DataPanel>
    </Modal>
    {b && (
      <ConfirmModal open={cancelOpen && cancellable} onClose={() => setCancelOpen(false)} danger title="Hủy booking?"
        confirmLabel="Hủy booking" cancelLabel="Giữ lại"
        description={`Booking ${bookingCode(b.bookingId)} — ${slotText(b.slot)}.${hasCoach ? ' Khi hủy, sân và tất cả khung giờ thuê HLV của đơn này sẽ được giải phóng.' : ''}`}
        consequenceNote={b.paid ? (b.fullRefundEligible ? 'Hệ thống gửi yêu cầu hoàn tiền mặt tại chi nhánh. Bạn có thể đổi sang chuyển khoản trong chi tiết đơn trước khi được duyệt.'
          : 'Hủy trong vòng 24 giờ trước giờ chơi: không được hoàn tiền.') : 'Sân sẽ được trả lại ngay.'}
        onConfirm={() => run(() => bookingApi.cancel(b.bookingId, reason))}>
        <TextInput label="Lý do (không bắt buộc)" value={reason} maxLength={1000} onChange={e => setReason(e.target.value)} />
      </ConfirmModal>
    )}
    {b && moveOpen && <RescheduleModal booking={b} onClose={() => setMoveOpen(false)} onDone={() => { setMoveOpen(false); refreshAll(); }} />}
  </>;
}

/** Đặt HLV bổ sung trong khoảng thời gian của một Booking đã xác nhận. */
function AttachCoach({ booking, operator, onDone }: { booking: Booking; operator: boolean; onDone: () => void }) {
  const [choice, setChoice] = useState({...noCoach, startTime:booking.slot.startTime, endTime:booking.slot.endTime});
  const [available,setAvailable] = useState(false);
  const save = useWrite();
  const [done, setDone] = useState(false);
  function attach(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!available || !choice.coachId) return;
    const base = operator ? opsBranch(booking.branchId) : '';
    void save.write(() => api(base + '/bookings/' + booking.bookingId + '/coach', 'POST', choice),
      () => { setDone(true); onDone(); });
  }
  return <form className="card-surface space-y-3 p-5" onSubmit={attach}>
    <h2 className="font-semibold">Thuê HLV</h2>
    <CoachPicker branch={booking.branchId} date={booking.slot.date} start={booking.slot.startTime}
      end={booking.slot.endTime} choice={choice} change={setChoice} onAvailability={setAvailable}/>
    <Notice error={save.error}/>
    {done && <p role="status">Đã lưu lượt thuê HLV.</p>}
    <Button type="submit" loading={save.pending} disabled={!available}>Đặt HLV</Button>
  </form>;
}

const clock = new Intl.DateTimeFormat('vi-VN', { timeZone:'Asia/Ho_Chi_Minh', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
const fullClock = new Intl.DateTimeFormat('vi-VN', { timeZone:'Asia/Ho_Chi_Minh', dateStyle:'short', timeStyle:'medium' });
const timestamp = (iso:string) => fullClock.format(new Date(iso));
const minutesBetween = (from:string,to:string) => (Date.parse(to)-Date.parse(from))/60000;
function durationText(from:string,to:string) {
  const m = minutesBetween(from,to);
  return m % 60 === 0 ? m/60 + ' giờ' : m + ' phút';
}
function paymentMethod(method:string|null) {
  const names:Record<string,string> = {cash:'Tiền mặt',transfer:'Chuyển khoản',online:'Trực tuyến',vnpay:'VNPay',zalopay:'ZaloPay'};
  return names[method ?? ''] ?? 'Chưa có thông tin';
}

type SwapProps = {operator:boolean; onDone:()=>void};
type Session = NonNullable<Booking['coachSessions']>[number];

function SwapCoach({booking,current,operator,onDone}: SwapProps & {booking:Booking;current:Session}) {
  const [open,setOpen] = useState(false);
  const [id,setId] = useState('');
  const save = useWrite();
  const query = new URLSearchParams({date:booking.slot.date,
    startTime:clock.format(new Date(current.startsAt)), endTime:clock.format(new Date(current.endsAt))});
  const list = useJson<BookableCoach[]>(open ? bookBranch(booking.branchId)+'/bookable-coaches?'+query : null,0,true);
  useCoachSync(list.refresh,open && !save.pending);
  const options = (list.data ?? []).filter(c => c.coachId!==current.coachId && c.hourlyPrice!=null &&
    (!current.samePriceOnly || Number(c.hourlyPrice)===Number(current.hourlyPrice)));
  const selected = options.find(c=>c.coachId===id);
  function change() {
    if (!selected || save.pending) return;
    const base = operator ? opsBranch(booking.branchId) : '';
    void save.write(()=>api(base+'/bookings/'+booking.bookingId+'/coach/'+current.reservationId,'PUT',{
      previousCoachId:current.coachId,coachId:selected.coachId,hourlyPrice:selected.hourlyPrice
    }),()=>{setOpen(false);onDone();});
  }
  if (!open) return <Button size="sm" variant="secondary" onClick={()=>setOpen(true)}>Đổi HLV</Button>;
  return <div className="space-y-3 rounded-lg border border-line p-4 text-sm">
    <p>Giữ nguyên giờ dạy. {current.samePriceOnly ? 'Đã bắt đầu thanh toán, chỉ đổi ngang giá.' : 'Tính theo giá HLV mới.'}</p>
    <Notice error={list.error} retry={list.refresh}/>
    {list.loading ? <p role="status">Đang tìm HLV…</p> : options.length ?
      <SelectInput label="HLV thay thế" value={id} disabled={save.pending} onChange={e=>setId(e.target.value)}
        options={[{value:'',label:'Chọn HLV'},...options.map(c=>({value:c.coachId,label:c.name+' · '+vnd(c.hourlyPrice!)+'/giờ'}))]}/>
      : !list.error && <p role="status">Không có HLV khác phù hợp.</p>}
    {selected && <>
      <CoachSummary coach={selected}/>
      <strong>Phí mới cho lượt này · {vnd(String(Number(selected.hourlyPrice)*minutesBetween(current.startsAt,current.endsAt)/60))}</strong>
    </>}
    <Notice error={save.error}/>
    <div className="flex flex-wrap gap-2">
      <Button size="sm" loading={save.pending} disabled={!selected || list.loading} onClick={change}>Xác nhận đổi</Button>
      <Button size="sm" variant="secondary" disabled={save.pending} onClick={()=>{setOpen(false);setId('');}}>Hủy</Button>
    </div>
  </div>;
}

export function CoachItinerary({booking,endCoach,swap}:{booking:Booking;swap?:SwapProps;endCoach?:(coach:NonNullable<Booking['coachSessions']>[number])=>void}) {
  const sessions = booking.coachSessions ?? [];
  const status = { held:'Đang giữ chỗ', confirmed:'Đã xác nhận', completed:'Hoàn tất', cancelled:'Đã hủy', expired:'Hết hạn' };
  const active = sessions.filter(c => !['cancelled','expired'].includes(c.status));
  const first = Date.parse(booking.startsAt);
  const last = Date.parse(booking.endsAt);
  const actualFinish = (c:typeof active[number]) => Date.parse(c.endedAt ?? c.endsAt);
  const points = [...new Set([first,last,...active.flatMap(c => [Date.parse(c.startsAt),actualFinish(c)])])]
    .filter(t => t>=first && t<=last).sort((a,b)=>a-b);
  const parts = points.slice(1).map((end,i) => {
    const start = points[i];
    const names = active.filter(c => Date.parse(c.startsAt)<=start && actualFinish(c)>=end).map(c=>c.name);
    return {start,end,names};
  });
  return <section className="card-surface space-y-4 p-5">
    <h3 className="font-semibold">Huấn luyện viên</h3>
    {sessions.map(c => <div key={c.reservationId} className="space-y-3">
      <CoachSummary coach={c}/>
      <dl className="flex flex-wrap justify-between gap-3 text-sm">
        <Info label="Giờ dạy">{clock.format(new Date(c.startsAt))}–{clock.format(new Date(c.endsAt))} · {minutesBetween(c.startsAt,c.endsAt)} phút</Info>
        <Info label="Trạng thái">{c.endedAt && actualFinish(c)<Date.parse(c.endsAt) ? 'Kết thúc sớm · '+timestamp(c.endedAt) : status[c.status]}</Info>
        <Info label="Phí theo lượt">{c.fee == null ? '—' : vnd(c.fee)}</Info>
      </dl>
      {c.status==='confirmed' && Date.parse(c.endsAt)<=Date.now() && <p className="text-amber-800 text-sm">
        Đã qua giờ dạy. {booking.status==='confirmed'?'Chưa check-in.':booking.status==='checked_in'?'Chưa trả sân.':''} Vui lòng kiểm tra với nhân viên sân.
      </p>}
      {swap && c.status==='confirmed' && <SwapCoach key={c.coachId} booking={booking} current={c} {...swap}/>}
      {endCoach && c.status==='confirmed' && Date.now()>=Date.parse(c.startsAt) && Date.now()<Date.parse(c.endsAt) &&
        <Button size="sm" variant="secondary" onClick={()=>endCoach(c)}>Kết thúc lượt HLV sớm</Button>}
    </div>)}
    {!!active.length && <div className="space-y-2 border-t border-line pt-4 text-sm">
      <h4 className="font-semibold">Lịch trình theo giờ đặt sân</h4>
      <div aria-hidden="true" className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {parts.map(p => <span key={p.start} style={{flexGrow:p.end-p.start}} className={p.names.length ? 'bg-brand' : 'bg-slate-300'}/>)}
      </div>
      {parts.map(p => <div key={p.start} className="flex items-baseline gap-2">
        <span className={'size-2 shrink-0 rounded-full '+(p.names.length ? 'bg-brand' : 'bg-slate-300')}/>
        <span className="shrink-0 font-medium tabular-nums">{clock.format(p.start)}–{clock.format(p.end)}</span>
        <span className="break-words">{p.names.length ? 'Cùng HLV '+p.names.join(', ') : 'Chơi tự do'}</span>
      </div>)}
    </div>}
  </section>;
}

function BookingPriceSummary({ booking }: { booking: Booking }) {
  const summary = booking.priceSummary;
  const coachMinutes = booking.coachSessions?.filter(c => !['cancelled','expired'].includes(c.status))
    .reduce((sum,c) => sum + minutesBetween(c.startsAt,c.endsAt),0);
  const rows = summary ? [
    ['Tiền sân · ' + durationText(booking.startsAt,booking.endsAt), summary.courtFee],
    ['Thuê huấn luyện viên' + (coachMinutes ? ' · ' + coachMinutes + ' phút' : ''), summary.coachFee],
    ['Thuê dụng cụ', summary.rentals],
    ['Mua hàng', summary.sales],
    ['Giảm voucher', Number(summary.voucherDiscount) ? '-' + summary.voucherDiscount : '0'],
  ] : [];
  const total = summary?.total ?? booking.total;
  if (total == null) return null;
  return <dl className="card-surface space-y-2 p-4 text-sm num-tabular">
    {rows.filter(([label, amount]) => label === 'Giảm voucher' || Number(amount) !== 0).map(([label, amount]) =>
      <div key={label} className="flex justify-between gap-3">
        <dt>{label}</dt><dd>{vnd(amount)}</dd>
      </div>)}
    <div className={'flex justify-between gap-3 text-base font-bold text-brand' + (summary ? ' border-t border-line pt-3' : '')}>
      <dt>{summary ? 'Tổng cộng' : 'Tổng đơn chính'}</dt><dd>{vnd(total)}</dd>
    </div>
  </dl>;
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
  const {today, now} = useVenueClock();
  const through = bookingThrough(today);
  const durations = bookingDurations(startTime);
  const shifted = (booking.coachSessions ?? []).filter(c => ['held','confirmed'].includes(c.status)).map(c => ({
    ...c, start: minutesBetween(booking.startsAt,c.startsAt), end: minutesBetween(booking.startsAt,c.endsAt)
  }));
  const tooShort = shifted.some(c => c.end > duration);
  return <Modal open onClose={onClose} title="Đổi lịch booking" description="Giữ nguyên số sân và loại sân. Nếu đã thanh toán, khung giờ mới phải cùng giá."
    footer={<><Button variant="secondary" onClick={onClose}>Đóng</Button>
      <Button loading={save.pending} disabled={tooShort || !futureSlot(date, startTime, now) || date < today || date > through || !durations.includes(duration)}
        onClick={() => futureSlot(date, startTime) && save.write(() => bookingApi.reschedule(booking.bookingId, { date, startTime, endTime }), onDone)}>
        Đổi sang {startTime}–{endTime}</Button></>}>
    <div className="space-y-4">
      <TextInput label="Ngày" type="date" min={today} max={through} value={date} onChange={e => setDate(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <SelectInput label="Bắt đầu" value={startTime} onChange={e => {
          const time = e.target.value;
          setStart(time);
          if (!bookingDurations(time).includes(duration)) setDuration(60);
        }} options={bookingStartTimes.map(t => ({ value: t, label: t, disabled: !futureSlot(date, t, now) }))} />
        <SelectInput label="Thời lượng" value={String(duration)} onChange={e => setDuration(Number(e.target.value))}
          options={durations.map(m => ({ value: String(m), label: `${m} phút` }))} />
      </div>
      {!futureSlot(date, startTime, now) && <p role="alert">Chọn khung giờ chưa bắt đầu.</p>}
      {!!shifted.length && <div className="rounded-lg bg-surface-muted p-4 text-sm">
        <strong>Giờ dạy dự kiến</strong>
        {shifted.map(c => <p key={c.reservationId}>{c.name} · {addMinutes(startTime,c.start)}–{addMinutes(startTime,c.end)}</p>)}
        {tooShort ? <p role="alert" className="text-state-danger">Hãy tăng thời lượng sân để bao gồm cả giờ dạy.</p>
          : <p>Hệ thống sẽ kiểm tra lại lịch HLV trước khi lưu. Nếu trùng giờ, lịch cũ vẫn được giữ.</p>}
      </div>}
      <Notice error={save.error} />
    </div>
  </Modal>;
}
