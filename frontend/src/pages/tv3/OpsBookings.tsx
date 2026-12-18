import { useVenueClock } from '../../utils/useVenueClock';
import { futureSlot, validPhone } from '../../utils/inputValidation';
import { bookingCode, seriesCode } from '../../utils/format';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useBranchScope } from '../../context/BranchScope';
import { UserPlus } from 'lucide-react';
import { localDate, opsBranch, quotePath, vnd } from '../../api/tv2';
import type { Availability, Court, CourtType, DayAvailability } from '../../api/tv2';
import { addMinutes, fmtDate, page, staffApi, bookingApi } from '../../api/tv3';
import type { Booking, Series } from '../../api/tv3';
import { Button, SelectInput, StatCard, TextInput } from '../../components/ui/Primitives';
import { ConfirmModal, Modal } from '../../components/ui/Overlays';
import { bookingDurations, bookingStartTimes } from '../../utils/bookingSelection';
import { Access, Cell, DataPanel, Heading, Notice, Table, useJson, useList, useRemote, useWrite } from '../tv2/Shared';
import { bookingThrough } from '../tv2/availabilityState';
import { OperatorBranch } from '../tv2/Operations';
import { BookingDetailModal, BookingStatusBadge, useRequestId } from './Bookings';
import { RecurringSeriesDetailModal } from './Recurring';

export const OpsBookingsPage = () => {
  const [params] = useSearchParams();
  return <Access roles={['admin', 'staff']}>{account =>
    <div className="space-y-6">
      <Heading title="Booking tại chi nhánh" />
      <OperatorBranch account={account}>{branchId => <BranchDay key={branchId + ':' + params.toString()} branchId={branchId} />}</OperatorBranch>
    </div>}</Access>;
};

type Pending = { booking: Booking; action: 'collect' | 'check-in' | 'start-use' | 'check-out' | 'no-show' | 'cancel' };
const ACTION_TEXT: Record<Pending['action'], [string, string]> = {
  collect: ['Thu tiền tại quầy', 'Xác nhận đã thu đủ tiền sân cho booking này?'],
  'check-in': ['Check-in', 'Xác nhận khách đã có mặt?'],
  'start-use': ['Bàn giao sân', 'Xác nhận giao toàn bộ sân được phân cho khách?'],
  'check-out': ['Check-out', 'Khách đã trả sân? Sân sẽ được giải phóng.'],
  'no-show': ['Đánh dấu vắng mặt', 'Khách không đến sau 15 phút kể từ giờ bắt đầu?'],
  cancel: ['Hủy booking', 'Hủy booking và trả sân?'],
};

function BranchDay({ branchId }: { branchId: string }) {
  const { branchInactive } = useBranchScope();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestedBranch = params.get('branchId');
  const scopedLink = !requestedBranch || requestedBranch === branchId;
  const walkInLink = scopedLink && requestedBranch === branchId && params.get('walkIn') === '1';
  const [date, setDate] = useState(() => params.get('date') || localDate());
  const rows = useRemote<Booking[]>(date ? `${opsBranch(branchId)}/bookings?date=${encodeURIComponent(date)}` : null, page);
  const courts = useList<Court>(opsBranch(branchId) + '/courts');
  const action = useWrite();
  const [pending, setPending] = useState<Pending>();
  const [walkIn, setWalkIn] = useState(walkInLink);
  const [channel, setChannel] = useState('cash');
  const [evidence, setEvidence] = useState('');
  const [replace, setReplace] = useState<Booking>();
  const [detailBookingId, setDetailBookingId] = useState<string | undefined>(
    () => (scopedLink && (params.get('detailBookingId') || params.get('bookingId'))) || undefined);
  const [detailSeriesId, setDetailSeriesId] = useState<string | undefined>(
    () => (scopedLink && params.get('detailSeriesId')) || undefined);
  const [showSeries, setShowSeries] = useState(false);
  const series = useRemote<Series[]>(showSeries ? opsBranch(branchId) + '/recurring-series' : null, page);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);
  const [task, setTask] = useState(params.get('task') ?? '');
  const list = rows.data ?? [];
  const visible = list.filter(row => {
    if (task === 'check-in') return row.status === 'confirmed' && Math.abs(now-Date.parse(row.startsAt)) <= 15 * 60_000;
    if (task === 'check-out') return row.status === 'checked_in';
    return true;
  });
  const count = (...s: string[]) => list.filter(b => s.includes(b.status)).length;

  const run = (p: Pending) => action.write(() => p.action === 'cancel'
    ? bookingApi.cancel(p.booking.bookingId, 'Nhân viên hủy tại quầy')
    : p.action === 'collect'
      ? staffApi.collect(branchId, p.booking.bookingId, channel, p.booking.total ?? '', evidence.trim())
      : staffApi.action(branchId, p.booking.bookingId, p.action), () => {
        setPending(undefined);
        rows.refresh();
        series.refresh();
      });

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-xs"><TextInput label="Ngày" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      <div className="flex flex-wrap gap-2">
        {branchInactive ? <p className="self-center text-sm text-ink-secondary">Chi nhánh đã ngừng hoạt động.</p> :
          <Link to={`/ops/bookings/recurring-preview?branch=${encodeURIComponent(branchId)}`}
            className="px-3 py-2 text-sm font-semibold text-brand hover:underline">Xem trước lịch định kỳ</Link>}
        <Button variant="secondary" onClick={() => setShowSeries(value => !value)}>
          {showSeries ? 'Ẩn chuỗi định kỳ' : 'Danh sách chuỗi định kỳ'}
        </Button>
        {!branchInactive && <Button leftIcon={<UserPlus size={16} />} onClick={() => setWalkIn(true)}>Tạo booking walk-in</Button>}
      </div>
    </div>
    {showSeries && <section className="space-y-3">
      <h2 className="font-semibold">Chuỗi định kỳ của chi nhánh</h2>
      <DataPanel {...series} empty={!series.data?.length}>
        <Table headings={['Chuỗi', 'Loại sân', 'Kỳ đặt', 'Trạng thái']}>
          {series.data?.map(item => <tr key={item.seriesId}>
            <Cell><button type="button" className="font-semibold text-brand hover:underline"
              onClick={() => setDetailSeriesId(item.seriesId)}>{seriesCode(item.seriesId)}</button></Cell>
            <Cell>{item.courtTypeName}</Cell>
            <Cell>{fmtDate(item.periodStart)} – {fmtDate(item.periodEnd)}</Cell>
            <Cell><BookingStatusBadge status={item.status} /></Cell>
          </tr>)}
        </Table>
      </DataPanel>
    </section>}
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <StatCard label="Chờ khách" value={String(count('confirmed', 'held'))} />
      <StatCard label="Đã check-in" value={String(count('checked_in'))} />
      <StatCard label="Hoàn thành" value={String(count('completed'))} />
      <StatCard label="Hủy / vắng / hết hạn" value={String(count('cancelled', 'no_show', 'expired'))} />
    </div>
    <Notice error={action.error} />
    {task && <div className="flex items-center gap-3 text-sm">
      <strong>{task === 'check-in' ? 'Chờ check-in' : 'Chờ check-out'}</strong>
      <Button size="sm" variant="ghost" onClick={() => setTask('')}>Xem tất cả</Button>
    </div>}
    <DataPanel {...rows} empty={!visible.length}>
      <Table headings={['Mã', 'Giờ', 'Khách', 'Sân', 'Tiền', 'Trạng thái', 'Thao tác']}>
        {visible.map(b => {
          const start = Date.parse(b.startsAt);
          const end = Date.parse(b.endsAt);
          const courtInUse = b.courts?.some(court => court.allocationStatus === 'in_use');
          const inCheckInWindow = Math.abs(now-start) <= 15 * 60_000;
          const handedOver = b.courts?.filter(c=>c.allocationStatus==='in_use').length === b.courtCount;
          return <tr key={b.bookingId}>
          <Cell>
            <button
              type="button"
              onClick={() => setDetailBookingId(b.bookingId)}
              className="text-brand font-semibold hover:underline cursor-pointer"
            >
              {bookingCode(b.bookingId)}
            </button>
            {b.seriesId && (
              <button
                type="button"
                onClick={() => setDetailSeriesId(b.seriesId!)}
                className="block text-xs text-ink-secondary hover:text-brand hover:underline cursor-pointer"
              >
                Định kỳ {seriesCode(b.seriesId)}
              </button>
            )}
          </Cell>
          <Cell>{b.slot.startTime}–{b.slot.endTime}<span className="block text-xs text-ink-secondary">{b.courtTypeName}</span></Cell>
          <Cell>
            <strong>{b.customerName || b.walkInName || 'Chưa có tên khách'}</strong>
            <span className="block text-xs num-tabular">{b.customerPhone || b.walkInPhone || 'Chưa có SĐT'}</span>
            <span className="block text-xs text-ink-secondary">{b.walkInName && 'Vãng lai · '}
              {b.collectionMode === 'online' ? 'Trực tuyến' : 'Trả tại sân'}</span>
          </Cell>
          <Cell>{(b.courts ?? []).map(c => c.courtCode).join(', ') || b.courtCodes.join(', ') || '—'}</Cell>
          <Cell>{b.total ? vnd(b.total) : '—'}<span className={`block text-xs ${b.paid ? 'text-state-success' : 'text-state-warning'}`}>
            {b.paid ? 'Đã thu' : 'Chưa thu'}</span></Cell>
          <Cell><BookingStatusBadge status={b.status} courtInUse={courtInUse} /></Cell>
          <Cell><div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => setDetailBookingId(b.bookingId)}>Chi tiết</Button>
            {b.status === 'confirmed' && b.collectionMode === 'at_venue' && !b.paid &&
              <Button size="sm" variant="secondary" onClick={() => {
                setChannel('cash');
                setEvidence('');
                setPending({booking:b, action:'collect'});
              }}>Thu tiền</Button>}
            {b.status === 'checked_in' && b.collectionMode === 'at_venue' && !b.paid && b.orderId &&
              <Button size="sm" variant="secondary" onClick={() => navigate(`/ops/orders/${b.orderId}/collections?branchId=${encodeURIComponent(branchId)}`)}>Thu tiền</Button>}
            {b.status === 'confirmed' && now < start - 900000 && <span className="self-center text-xs text-ink-secondary">Mở check-in lúc {new Date(start-900000).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</span>}
            {b.status === 'confirmed' && b.paid && inCheckInWindow &&
              <Button size="sm" onClick={() => setPending({ booking: b, action: 'check-in' })}>Check-in</Button>}
            {b.status === 'checked_in' && !handedOver && now>=end &&
              <span className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Đã quá giờ, thiếu bàn giao sân · Cần kiểm tra</span>}
            {b.status === 'checked_in' && !courtInUse && start <= now && now < end &&
              <Button size="sm" onClick={() => setPending({ booking: b, action: 'start-use' })}>Bàn giao sân</Button>}
            {b.status === 'checked_in' && handedOver && now>=start && <Button size="sm" onClick={() => setPending({ booking: b, action: 'check-out' })}>{now<end?'Trả sân sớm':'Check-out'}</Button>}
            {(b.status === 'confirmed' || b.status === 'checked_in') && <Button size="sm" variant="ghost" onClick={() => setReplace(b)}>Đổi sân</Button>}
            {b.status === 'confirmed' && now > start + 15 * 60_000 &&
              <Button size="sm" variant="ghost" onClick={() => setPending({ booking: b, action: 'no-show' })}>Vắng mặt</Button>}
            {['held', 'confirmed'].includes(b.status) && start > now &&
              <Button size="sm" variant="ghost" onClick={() => setPending({ booking: b, action: 'cancel' })}>Hủy</Button>}
          </div></Cell>
        </tr>; })}
      </Table>
    </DataPanel>
    {pending?.action === 'collect' && <Modal open title={'Thu tiền Booking ' + bookingCode(pending.booking.bookingId)}
      onClose={() => setPending(undefined)}>
      <div className="space-y-4">
        <p>Số tiền cần thu <strong>{vnd(pending.booking.total ?? '0')}</strong></p>
        <SelectInput label="Hình thức thu" value={channel} onChange={e => setChannel(e.target.value)}
          options={[{value:'cash', label:'Tiền mặt'}, {value:'bank_transfer', label:'Chuyển khoản đã xác minh'}]} />
        {channel === 'bank_transfer' && <TextInput label="Mã giao dịch ngân hàng" value={evidence} maxLength={200}
          onChange={e => setEvidence(e.target.value)} />}
        <Notice error={action.error} />
        <Button loading={action.pending} disabled={!pending.booking.total || (channel === 'bank_transfer' && !evidence.trim())}
          onClick={() => run(pending)}>Xác nhận đã thu đủ</Button>
      </div>
    </Modal>}
    <ConfirmModal open={!!pending && pending.action !== 'collect'} onClose={() => setPending(undefined)} danger={pending?.action === 'cancel' || pending?.action === 'no-show'}
      title={pending ? ACTION_TEXT[pending.action][0] : ''} confirmLabel={pending ? ACTION_TEXT[pending.action][0] : ''}
      description={pending ? `${bookingCode(pending.booking.bookingId)} · ${pending.booking.slot.startTime}–${pending.booking.slot.endTime} ${fmtDate(pending.booking.slot.date)}. ${ACTION_TEXT[pending.action][1]}` : ''}
      consequenceNote={pending?.action==='check-out' ? (now<Date.parse(pending.booking.endsAt)
        ? 'Trả sân sớm sẽ kết thúc các lượt HLV còn lại và chuyển phần dạy thiếu giờ sang đối soát. Hãy kiểm tra dụng cụ đã trả.'
        : 'Hãy kiểm tra các dụng cụ cho thuê trước khi trả sân.') : undefined}
      onConfirm={() => pending && run(pending)}>
      {pending?.action==='check-out' && !!pending.booking.outstandingRentals &&
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-900">Còn {pending.booking.outstandingRentals} dụng cụ chưa trả. Kiểm tra đơn thuê trước khi xác nhận.</p>}
      <Notice error={action.error}/></ConfirmModal>
    {!branchInactive && walkIn && (!walkInLink || !courts.loading) && <WalkInModal branchId={branchId} date={date}
      initialTime={walkInLink ? params.get('startTime') ?? undefined : undefined}
      initialType={walkInLink ? courts.data?.find(item => item.courtId === params.get('courtId'))?.courtTypeId : undefined}
      onClose={() => setWalkIn(false)}
      onDone={() => { setWalkIn(false); rows.refresh(); }} />}
    {replace && <ReplaceCourtModal branchId={branchId} booking={replace} courts={courts.data ?? []}
      onClose={() => setReplace(undefined)} onDone={() => { setReplace(undefined); rows.refresh(); }} />}
    {detailBookingId && (
      <BookingDetailModal
        bookingId={detailBookingId}
        onClose={() => setDetailBookingId(undefined)}
        onChanged={() => { rows.refresh(); series.refresh(); }}
        onOpenSeries={(seriesId) => {
          setDetailBookingId(undefined);
          setDetailSeriesId(seriesId);
        }}
      />
    )}
    {detailSeriesId && (
      <RecurringSeriesDetailModal
        seriesId={detailSeriesId}
        onClose={() => setDetailSeriesId(undefined)}
        onChanged={() => { rows.refresh(); series.refresh(); }}
        onOpenBooking={(bookingId) => {
          setDetailSeriesId(undefined);
          setDetailBookingId(bookingId);
        }}
      />
    )}
  </div>;
}

function WalkInModal({ branchId, date: initialDate, initialTime, initialType, onClose, onDone }: {
  branchId: string; date: string; initialTime?: string; initialType?: string; onClose: () => void; onDone: () => void;
}) {
  const types = useList<CourtType>(`/branches/${encodeURIComponent(branchId)}/court-types`);
  const [typeChoice, setType] = useState(initialType ?? '');
  const type = typeChoice ? types.data?.find(row => row.courtTypeId === typeChoice) : types.data?.[0];
  const courtTypeId = type?.courtTypeId ?? '';
  const {today, now} = useVenueClock();
  const [date, setDate] = useState(initialDate >= today ? initialDate : today);
  const [preferredStart, setStart] = useState(initialTime ?? '');
  const [preferredDuration, setDuration] = useState(60);
  const through = bookingThrough(today);
  const day = useJson<DayAvailability>(courtTypeId && date >= today && date <= through
    ? '/branches/' + encodeURIComponent(branchId) + '/availability?' + new URLSearchParams({
        view: 'day', courtTypeId, date, durationMinutes: '60',
      }) : null);
  const hours = day.data?.hours ?? [];
  const open = (time: string) => hours.some(h => h.openTime <= time && time < h.closeTime);
  const starts = bookingStartTimes.filter(time => futureSlot(date, time, now)
    && open(time) && open(addMinutes(time, 30)));
  // Never silently move a deliberately chosen time when the clock advances.
  const startTime = preferredStart ? (starts.includes(preferredStart) ? preferredStart : '') : starts[0] ?? '';
  const durations: number[] = [];
  if (startTime) {
    for (const minutes of bookingDurations(startTime)) {
      if (!open(addMinutes(startTime, minutes - 30))) break;
      durations.push(minutes);
    }
  }
  const duration = durations.includes(preferredDuration) ? preferredDuration : 60;
  const [courtCount, setCourts] = useState('1');
  const [contactName, setName] = useState('');
  const [contactPhone, setPhone] = useState('');
  const payload = { courtTypeId, date, startTime, endTime: startTime ? addMinutes(startTime, duration) : '', courtCount: Number(courtCount), contactName, contactPhone };
  const bookingRequestId = useRequestId(payload);
  const save = useWrite();
  const valid = courtTypeId && date >= today && date <= through && durations.includes(duration)
    && Number.isInteger(payload.courtCount) && payload.courtCount >= 1 && payload.courtCount <= 20;
  const quote = useJson<Availability>(valid ? quotePath(branchId, {
    courtTypeId, date, startTime, endTime: payload.endTime, courtCount,
  }) : null);
  return <Modal open onClose={onClose} title="Booking walk-in" description="Khách đặt trực tiếp tại quầy. Booking được xác nhận ngay; thu tiền trước khi check-in."
    footer={<><Button variant="secondary" onClick={onClose}>Đóng</Button>
      <Button loading={save.pending} disabled={!valid || !quote.data?.available || !contactName.trim() || !validPhone(contactPhone)}
        onClick={() => futureSlot(date, startTime) && save.write(() => staffApi.walkIn(branchId, { ...payload, bookingRequestId }), onDone)}>Tạo booking</Button></>}>
    <div className="grid sm:grid-cols-2 gap-3">
      <SelectInput label="Loại sân" value={courtTypeId} onChange={e => setType(e.target.value)}
        options={[...(!courtTypeId ? [{ value: '', label: 'Chọn loại sân' }] : []),
          ...(types.data ?? []).map(t => ({ value: t.courtTypeId, label: t.name }))]} />
      <TextInput label="Ngày" type="date" min={today} max={through} value={date} onChange={e => setDate(e.target.value)} />
      <SelectInput label="Bắt đầu" value={startTime} disabled={!starts.length} onChange={e => setStart(e.target.value)}
        options={[...(!startTime ? [{ value: '', label: 'Chọn giờ' }] : []), ...starts.map(t => ({ value: t, label: t }))]} />
      <SelectInput label="Thời lượng" disabled={!durations.length} value={String(duration)} onChange={e => setDuration(Number(e.target.value))}
        options={durations.map(m => ({ value: String(m), label: `${m} phút` }))} />
      <TextInput label="Số sân" type="number" min={1} max={20} value={courtCount} onChange={e => setCourts(e.target.value)} />
      <TextInput label="Tên khách" value={contactName} maxLength={160} onChange={e => setName(e.target.value)} required />
      <TextInput label="Số điện thoại" type="tel" value={contactPhone} placeholder="09xxxxxxxx" onChange={e => setPhone(e.target.value)} required />
    </div>
    <div className="mt-3 space-y-2">
      {quote.loading && <p role="status">Đang kiểm tra sân trống…</p>}
      {quote.data && <p className="text-sm">{quote.data.quote
        ? `Tạm tính ${vnd(quote.data.quote.total)}` : `Số sân trống ${quote.data.availableCourtCount}`}</p>}
      {day.data && !starts.length && <p role="status">Không còn khung giờ đủ 60 phút trong giờ hoạt động. Vui lòng chọn ngày khác.</p>}
      {day.data && !!starts.length && !startTime && <p role="status">Giờ đã chọn không còn phù hợp. Vui lòng chọn lại giờ bắt đầu.</p>}
      <Notice error={types.error || day.error || quote.error || save.error} />
    </div>
  </Modal>;
}

function ReplaceCourtModal({ branchId, booking, courts, onClose, onDone }: {
  branchId: string; booking: Booking; courts: Court[]; onClose: () => void; onDone: () => void;
}) {
  const current = booking.courts ?? [];
  const [from, setFrom] = useState(current[0]?.courtId ?? '');
  const used = new Set(current.map(c => c.courtId));
  const options = courts.filter(c => c.courtTypeId === booking.courtTypeId && c.courtStatus === 'active' && !used.has(c.courtId));
  const [to, setTo] = useState(options[0]?.courtId ?? '');
  const save = useWrite();
  return <Modal open onClose={onClose} title={`Đổi sân cho booking ${bookingCode(booking.bookingId)}`}
    description="Sân thay thế phải cùng loại và trống trong khung giờ còn lại."
    footer={<><Button variant="secondary" onClick={onClose}>Đóng</Button>
      <Button loading={save.pending} disabled={!from || !to}
        onClick={() => save.write(() => staffApi.replaceCourt(branchId, booking.bookingId, from, to), onDone)}>Đổi sân</Button></>}>
    <div className="grid sm:grid-cols-2 gap-3">
      <SelectInput label="Sân hiện tại" value={from} onChange={e => setFrom(e.target.value)}
        options={current.map(c => ({ value: c.courtId, label: c.courtCode }))} />
      <SelectInput label="Sân thay thế" value={to} onChange={e => setTo(e.target.value)}
        options={options.length ? options.map(c => ({ value: c.courtId, label: c.courtCode })) : [{ value: '', label: 'Không có sân phù hợp' }]} />
    </div>
    <div className="mt-3"><Notice error={save.error} /></div>
  </Modal>;
}
