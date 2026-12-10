import { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { localDate, opsBranch, vnd } from '../../api/tv2';
import type { Court, CourtType } from '../../api/tv2';
import { addMinutes, fmtDate, HALF_HOURS, newRequestId, page, staffApi, bookingApi } from '../../api/tv3';
import type { Booking } from '../../api/tv3';
import { Button, SelectInput, StatCard, TextInput } from '../../components/ui/Primitives';
import { ConfirmModal, Modal } from '../../components/ui/Overlays';
import { Access, Cell, DataPanel, Heading, Notice, Table, useList, useRemote, useWrite } from '../tv2/Shared';
import { OperatorBranch } from '../tv2/Operations';
import { BookingStatusBadge, useRequestId } from './Bookings';

export const OpsBookingsPage = () => <Access roles={['admin', 'staff']}>{account =>
  <div className="space-y-6">
    <Heading title="Booking tại chi nhánh" />
    <OperatorBranch account={account}>{branchId => <BranchDay key={branchId} branchId={branchId} />}</OperatorBranch>
  </div>}</Access>;

type Pending = { booking: Booking; action: 'collect' | 'check-in' | 'check-out' | 'no-show' | 'cancel' };
const ACTION_TEXT: Record<Pending['action'], [string, string]> = {
  collect: ['Thu tiền tại quầy', 'Xác nhận đã thu đủ tiền sân cho booking này?'],
  'check-in': ['Check-in', 'Khách đã có mặt và nhận sân?'],
  'check-out': ['Check-out', 'Khách đã trả sân? Sân sẽ được giải phóng.'],
  'no-show': ['Đánh dấu vắng mặt', 'Khách không đến sau 15 phút kể từ giờ bắt đầu?'],
  cancel: ['Hủy booking', 'Hủy booking và trả sân?'],
};

function BranchDay({ branchId }: { branchId: string }) {
  const [date, setDate] = useState(localDate);
  const rows = useRemote<Booking[]>(`${opsBranch(branchId)}/bookings?date=${date}`, page);
  const courts = useList<Court>(opsBranch(branchId) + '/courts');
  const action = useWrite();
  const [pending, setPending] = useState<Pending>();
  const [walkIn, setWalkIn] = useState(false);
  const [replace, setReplace] = useState<Booking>();
  const list = rows.data ?? [];
  const count = (...s: string[]) => list.filter(b => s.includes(b.status)).length;

  const run = (p: Pending) => action.write(() => p.action === 'cancel'
    ? bookingApi.cancel(p.booking.bookingId, 'Nhân viên hủy tại quầy')
    : staffApi.action(branchId, p.booking.bookingId, p.action), rows.refresh);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-xs"><TextInput label="Ngày" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      <Button leftIcon={<UserPlus size={16} />} onClick={() => setWalkIn(true)}>Tạo booking walk-in</Button>
    </div>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <StatCard label="Chờ khách" value={String(count('confirmed', 'held'))} />
      <StatCard label="Đang trên sân" value={String(count('checked_in'))} />
      <StatCard label="Hoàn thành" value={String(count('completed'))} />
      <StatCard label="Hủy / vắng / hết hạn" value={String(count('cancelled', 'no_show', 'expired'))} />
    </div>
    <Notice error={action.error} />
    <DataPanel {...rows} empty={!list.length}>
      <Table headings={['Mã', 'Giờ', 'Khách', 'Sân', 'Tiền', 'Trạng thái', 'Thao tác']}>
        {list.map(b => <tr key={b.bookingId}>
          <Cell><Link className="text-brand font-semibold" to={'/bookings/' + b.bookingId}>#{b.bookingId}</Link>
            {b.seriesId && <span className="block text-xs text-ink-secondary">Định kỳ #{b.seriesId}</span>}</Cell>
          <Cell>{b.slot.startTime}–{b.slot.endTime}<span className="block text-xs text-ink-secondary">{b.courtTypeName}</span></Cell>
          <Cell>{b.walkInName ? <>{b.walkInName}<span className="block text-xs text-ink-secondary">{b.walkInPhone} · walk-in</span></>
            : <>Khách #{b.customerAccountId}<span className="block text-xs text-ink-secondary">{b.collectionMode === 'online' ? 'Online' : 'Trả tại sân'}</span></>}</Cell>
          <Cell>{(b.courts ?? []).map(c => c.courtCode).join(', ') || b.courtCodes.join(', ') || '—'}</Cell>
          <Cell>{b.total ? vnd(b.total) : '—'}<span className={`block text-xs ${b.paid ? 'text-state-success' : 'text-state-warning'}`}>
            {b.paid ? 'Đã thu' : 'Chưa thu'}</span></Cell>
          <Cell><BookingStatusBadge status={b.status} /></Cell>
          <Cell><div className="flex flex-wrap gap-1.5">
            {b.status === 'confirmed' && !b.paid && <Button size="sm" variant="secondary" onClick={() => setPending({ booking: b, action: 'collect' })}>Thu tiền</Button>}
            {b.status === 'confirmed' && <Button size="sm" onClick={() => setPending({ booking: b, action: 'check-in' })}>Check-in</Button>}
            {b.status === 'checked_in' && <Button size="sm" onClick={() => setPending({ booking: b, action: 'check-out' })}>Check-out</Button>}
            {(b.status === 'confirmed' || b.status === 'checked_in') && <Button size="sm" variant="ghost" onClick={() => setReplace(b)}>Đổi sân</Button>}
            {b.status === 'confirmed' && <Button size="sm" variant="ghost" onClick={() => setPending({ booking: b, action: 'no-show' })}>Vắng mặt</Button>}
            {['held', 'confirmed'].includes(b.status) && Date.parse(b.startsAt) > Date.now() &&
              <Button size="sm" variant="ghost" onClick={() => setPending({ booking: b, action: 'cancel' })}>Hủy</Button>}
          </div></Cell>
        </tr>)}
      </Table>
    </DataPanel>
    <ConfirmModal open={!!pending} onClose={() => setPending(undefined)} danger={pending?.action === 'cancel' || pending?.action === 'no-show'}
      title={pending ? ACTION_TEXT[pending.action][0] : ''} confirmLabel={pending ? ACTION_TEXT[pending.action][0] : ''}
      description={pending ? `#${pending.booking.bookingId} · ${pending.booking.slot.startTime}–${pending.booking.slot.endTime} ${fmtDate(pending.booking.slot.date)}. ${ACTION_TEXT[pending.action][1]}` : ''}
      onConfirm={() => pending && run(pending)} />
    {walkIn && <WalkInModal branchId={branchId} date={date} onClose={() => setWalkIn(false)}
      onDone={() => { setWalkIn(false); rows.refresh(); }} />}
    {replace && <ReplaceCourtModal branchId={branchId} booking={replace} courts={courts.data ?? []}
      onClose={() => setReplace(undefined)} onDone={() => { setReplace(undefined); rows.refresh(); }} />}
  </div>;
}

function WalkInModal({ branchId, date: initialDate, onClose, onDone }: { branchId: string; date: string; onClose: () => void; onDone: () => void }) {
  const types = useList<CourtType>(`/branches/${encodeURIComponent(branchId)}/court-types`);
  const [typeChoice, setType] = useState('');
  const courtTypeId = typeChoice || types.data?.[0]?.courtTypeId || '';
  const [date, setDate] = useState(initialDate);
  const [startTime, setStart] = useState(() => {
    const now = new Date();
    return addMinutes(`${String(now.getHours()).padStart(2, '0')}:00`, now.getMinutes() < 30 ? 30 : 60);
  });
  const [duration, setDuration] = useState(60);
  const [courtCount, setCourts] = useState('1');
  const [contactName, setName] = useState('');
  const [contactPhone, setPhone] = useState('');
  const payload = { courtTypeId, date, startTime, endTime: addMinutes(startTime, duration), courtCount: Number(courtCount), contactName, contactPhone };
  const bookingRequestId = useRequestId(payload) || newRequestId();
  const save = useWrite();
  return <Modal open onClose={onClose} title="Booking walk-in" description="Khách đặt trực tiếp tại quầy. Booking được xác nhận ngay; thu tiền trước khi check-in."
    footer={<><Button variant="secondary" onClick={onClose}>Đóng</Button>
      <Button loading={save.pending} disabled={!courtTypeId || !contactName.trim() || !contactPhone.trim()}
        onClick={() => save.write(() => staffApi.walkIn(branchId, { ...payload, bookingRequestId }), onDone)}>Tạo booking</Button></>}>
    <div className="grid sm:grid-cols-2 gap-3">
      <SelectInput label="Loại sân" value={courtTypeId} onChange={e => setType(e.target.value)}
        options={(types.data ?? []).map(t => ({ value: t.courtTypeId, label: t.name }))} />
      <TextInput label="Ngày" type="date" min={localDate()} value={date} onChange={e => setDate(e.target.value)} />
      <SelectInput label="Bắt đầu" value={startTime} onChange={e => setStart(e.target.value)}
        options={HALF_HOURS.map(t => ({ value: t, label: t }))} />
      <SelectInput label="Thời lượng" value={String(duration)} onChange={e => setDuration(Number(e.target.value))}
        options={[60, 90, 120, 150, 180].map(m => ({ value: String(m), label: `${m} phút` }))} />
      <TextInput label="Số sân" type="number" min={1} max={20} value={courtCount} onChange={e => setCourts(e.target.value)} />
      <TextInput label="Tên khách" value={contactName} maxLength={160} onChange={e => setName(e.target.value)} required />
      <TextInput label="Số điện thoại" value={contactPhone} placeholder="09xxxxxxxx" onChange={e => setPhone(e.target.value)} required />
    </div>
    <div className="mt-3"><Notice error={save.error} /></div>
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
  return <Modal open onClose={onClose} title={`Đổi sân cho booking #${booking.bookingId}`}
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
