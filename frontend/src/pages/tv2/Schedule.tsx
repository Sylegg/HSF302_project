import { bookingCode } from '../../utils/format';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { localDate, opsBranch, vnd } from '../../api/tv2';
import type { Account, CourtSchedule, ScheduleAllocation } from '../../api/tv2';
import { STATUS_LABEL, type Booking } from '../../api/tv3';
import { CourtScheduleMatrix } from '../../components/domain/CourtScheduleGrid';
import { Modal } from '../../components/ui/Overlays';
import { Button } from '../../components/ui/Primitives';
import { useAccountSession } from '../../context/foundationSessionContext';
import { useBranchScope } from '../../context/BranchScope';
import { formatDateVN, minutesToTime, timeToMinutes } from '../../utils/format';
import { BranchSelect, VenueDataPanel as DataPanel, VenueNotice, useJson } from './Shared';
import { VenueDateInput } from './Fields';
import { backendTime, holdRefreshRemaining, reconcileScheduleSelection, scheduleCellIsOpen, scheduleRangeIsFree } from './scheduleState';
import type { RequestTiming, ScheduleCell } from './scheduleState';

const minute = 60_000;
const timeFormat = new Intl.DateTimeFormat('vi-VN', {hour: '2-digit', minute: '2-digit',
  hourCycle: 'h23', timeZone: 'Asia/Ho_Chi_Minh'});

export function OpsSchedulePage() {
  const account = useAccountSession()?.account;
  return account ? <ScheduleView key={account.accountId} account={account} /> : null;
}

function ScheduleView({account}: {account: Account}) {
  const navigate = useNavigate();
  const admin = account.role === 'admin';
  const { catalog: branches, branchId: branch, chooseBranch } = useBranchScope();
  const [date, chooseDate] = useState(localDate);
  const [selection, setSelection] = useState(0);
  const path = branch && date ? opsBranch(branch) + '/court-schedule?' + new URLSearchParams({date}) : null;
  const schedule = useJson<CourtSchedule>(path, selection, true);

  function setDate(value: string) {
    if (value === date) return;
    chooseDate(value);
    setSelection(n => n + 1);
  }

  function setBranch(value: string) {
    if (value === branch) return;
    chooseBranch(value);
    setSelection(n => n + 1);
  }

  function shiftDate(amount: number) {
    const next = new Date((date || localDate()) + 'T00:00:00Z');
    next.setUTCDate(next.getUTCDate() + amount);
    setDate(next.toISOString().slice(0, 10));
  }

  return <div className="space-y-6">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">
          Lịch sân 30 phút{schedule.data && ` — ${schedule.data.branchName}`}
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Bấm vào ô đã đặt để mở nhanh chi tiết Booking; bấm vào ô trống để Đặt Walk-in hoặc Lập bảo trì.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-2 bg-surface p-1.5 rounded-control border border-line">
        <button type="button" onClick={() => shiftDate(-1)} aria-label="Ngày trước"
          className="p-1.5 rounded hover:bg-surface-muted cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
        <div className="w-36 max-w-full">
          <VenueDateInput label="Ngày xem lịch sân" value={date} onChange={setDate}/>
        </div>
        <button type="button" onClick={() => shiftDate(1)} aria-label="Ngày kế tiếp"
          className="p-1.5 rounded hover:bg-surface-muted cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
        <Button size="sm" variant="ghost" onClick={() => setDate(localDate())}>Hôm nay</Button>
        <Button size="sm" variant="ghost" onClick={schedule.refresh}
          disabled={!path || schedule.loading || schedule.refreshing}>Tải lại</Button>
      </div>
    </div>
    {admin && <DataPanel {...branches} empty={!branches.data?.length}>
      <BranchSelect branches={branches.data ?? []} value={branch ?? ''} onChange={setBranch} />
    </DataPanel>}
    {!admin && !branch && <p role="status">Tài khoản chưa được phân công chi nhánh.</p>}
    {branch && !date && <p role="status">Chọn ngày để xem lịch sân.</p>}
    {schedule.refreshing && <p role="status" className="text-sm text-ink-secondary">Đang cập nhật lịch sân…</p>}
    {schedule.data && Boolean(schedule.error) && <>
      <p role="status" className="text-sm text-ink-secondary">Đang hiển thị lịch từ lần kiểm tra gần nhất.</p>
      <VenueNotice error={schedule.error} retry={schedule.refresh} role={account.role}/>
    </>}
    <DataPanel {...schedule} error={schedule.data ? undefined : schedule.error}>
      {branch && path && schedule.data && schedule.timing && <ScheduleDay key={path} schedule={schedule.data} branchId={branch}
        date={date} navigate={navigate} refresh={schedule.refresh} timing={schedule.timing}
        refreshing={schedule.refreshing} refreshError={schedule.error}/>}
    </DataPanel>
  </div>;
}

function ScheduleDay({schedule, branchId, date, navigate, refresh, timing, refreshing, refreshError}: {
  schedule: CourtSchedule; branchId: string; date: string; navigate: ReturnType<typeof useNavigate>; refresh: () => void;
  timing: RequestTiming; refreshing: boolean; refreshError: unknown;
}) {
  const [selection, select] = useState<ScheduleCell | null>(null);
  const { branchInactive } = useBranchScope();
  const selected = reconcileScheduleSelection(selection, schedule);
  const [monotonicNow, setNow] = useState(() => performance.now());
  const lastHoldRefresh = useRef<{expiry: number; attemptedAt: number; retries: number}>();
  const now = backendTime(schedule.checkedAt, timing, monotonicNow);
  useEffect(() => {
    if (selection && !selected) select(null);
  }, [selection, selected]);
  const origin = Date.parse(schedule.dayStartsAt);
  const hours = schedule.hours.map(hour => [timeToMinutes(hour.openTime), timeToMinutes(hour.closeTime)]);
  const byCourt = new Map<string, {allocation: ScheduleAllocation; start: number; end: number}[]>();
  let start = hours.length ? Math.min(...hours.map(hour => hour[0])) : 360;
  let end = hours.length ? Math.max(...hours.map(hour => hour[1])) : 1320;
  for (const allocation of schedule.allocations) {
    const entry = {allocation, start: (Date.parse(allocation.startsAt) - origin) / minute,
      end: (Date.parse(allocation.endsAt) - origin) / minute};
    const courtAllocations = byCourt.get(allocation.courtId) ?? [];
    courtAllocations.push(entry);
    byCourt.set(allocation.courtId, courtAllocations);
    start = Math.min(start, entry.start);
    end = Math.max(end, entry.end);
  }
  useEffect(() => {
    const nextHalfHour = origin + (Math.floor((now - origin) / (30 * minute)) + 1) * 30 * minute;
    const timer = window.setTimeout(() => setNow(performance.now()),
      Math.max(1, nextHalfHour - backendTime(schedule.checkedAt, timing, performance.now())));
    return () => window.clearTimeout(timer);
  }, [now, origin, timing, schedule.checkedAt]);
  useEffect(() => {
    if (refreshing) return;
    const checkedAt = Date.parse(schedule.checkedAt);
    const nextExpiry = schedule.allocations.reduce((earliest, allocation) => {
      const expiry = allocation.holdExpiresAt ? Date.parse(allocation.holdExpiresAt) : 0;
      return allocation.status === 'held' && expiry > checkedAt ? Math.min(expiry, earliest) : earliest;
    }, Infinity);
    if (!Number.isFinite(nextExpiry)) return;
    const current = performance.now();
    const remaining = holdRefreshRemaining(nextExpiry, schedule.checkedAt, timing, current);
    const previousAttempt = lastHoldRefresh.current;
    // If an estimate caused an early check, avoid repeatedly querying the same hold.
    const sameHold = previousAttempt?.expiry === nextExpiry ? previousAttempt : undefined;
    const retries = refreshError && sameHold ? sameHold.retries + 1 : 0;
    if (retries > 2) return;
    const delay = retries ? 5000 * retries : 1000;
    const retryDelay = sameHold ? delay - (current - sameHold.attemptedAt) : 0;
    const timer = window.setTimeout(() => {
      lastHoldRefresh.current = {expiry:nextExpiry, attemptedAt:performance.now(), retries};
      refresh();
    }, Math.max(0, remaining, retryDelay));
    return () => window.clearTimeout(timer);
  }, [refresh, schedule.allocations, schedule.checkedAt, timing, refreshing, refreshError]);

  const currentMinutes = (now - origin) / minute;
  const currentSlot = currentMinutes >= 0 && currentMinutes < 1440
    ? minutesToTime(Math.floor(currentMinutes / 30) * 30) : undefined;
  function walkInRestriction(cell: ScheduleCell, elapsedMinutes: number) {
    if (branchInactive) return 'Chi nhánh đã ngừng hoạt động.';
    const startMinute = timeToMinutes(cell.time);
    if (startMinute <= elapsedMinutes) return 'Khung giờ đã bắt đầu. Chọn một khung giờ sau.';
    if (!scheduleRangeIsFree(schedule, cell.court, startMinute, 60)) {
      return 'Walk-in cần ít nhất 60 phút sân trống liên tục trong giờ mở cửa.';
    }
    return null;
  }
  const walkInError = selected && !selected.allocation ? walkInRestriction(selected, currentMinutes) : null;

  function openOperation(path: string, cell: ScheduleCell) {
    const allocation = cell.allocation;
    if (!allocation) {
      const clickTime = backendTime(schedule.checkedAt, timing, performance.now());
      const elapsed = (clickTime - origin) / minute;
      if (timeToMinutes(cell.time) <= elapsed || (path === '/ops/bookings' && walkInRestriction(cell, elapsed))) {
        setNow(performance.now());
        return;
      }
    }
    const startTime = allocation ? timeFormat.format(new Date(allocation.startsAt)) : cell.time;
    const endTime = allocation ? timeFormat.format(new Date(allocation.endsAt)) : minutesToTime(timeToMinutes(cell.time) + 30);
    const context = new URLSearchParams({branchId, date, courtId: cell.court.courtId, startTime, endTime});
    if (allocation?.bookingId) context.set('detailBookingId', allocation.bookingId);
    else if (path === '/ops/bookings') context.set('walkIn', '1');
    navigate(path + '?' + context);
  }

  return <>
    {schedule.courts.length === 0 ? <p className="card-surface p-5 text-sm text-ink-secondary">Chi nhánh này chưa có sân.</p>
      : <CourtScheduleMatrix live currentSlot={currentSlot} start={minutesToTime(Math.max(0, Math.floor(start / 30) * 30))}
        end={minutesToTime(Math.min(1440, Math.ceil(end / 30) * 30))} rows={schedule.courts.map(court => ({
          id: court.courtId, code: court.courtCode, typeName: court.courtTypeName,
          cell(time) {
            const minutes = timeToMinutes(time);
            const entries = byCourt.get(court.courtId)?.filter(entry => entry.start < minutes + 30 && entry.end > minutes) ?? [];
            if (entries.length) return entries.map(({allocation}) => {
              const selectAllocation = () => select({court, time, allocation});
              const id = allocation.allocationId;
              const range = `${timeFormat.format(new Date(allocation.startsAt))}–${timeFormat.format(new Date(allocation.endsAt))}`;
              if (allocation.tournamentId) return {id, kind: 'tournament', title: `Giải #${allocation.tournamentId} · Trận ${allocation.matchNo} · ${range}`, select: selectAllocation};
              if (allocation.bookingId) return {id, kind: allocation.status === 'held' ? 'held' : allocation.status === 'in_use' ? 'playing' : 'booked',
                title: `Booking ${bookingCode(allocation.bookingId)} · ${range}`, select: selectAllocation};
              return {id, kind: 'maintenance', title: `Bảo trì — ${allocation.maintenanceReason} · ${range}`, select: selectAllocation};
            });
            const open = scheduleCellIsOpen(schedule, court, minutes);
            if (minutes + 30 <= currentMinutes) return [{kind: 'past', title: 'Đã qua khung giờ'}];
            if (!open) return [{kind: 'closed', title: 'Sân hoặc chi nhánh đóng cửa'}];
            return [{kind: 'empty', title: 'Còn trống — Bấm để xem thao tác', select: () => select({court, time})}];
          },
        }))} />}
    {selected?.allocation?.bookingId ? <BookingModal cell={selected} bookingId={selected.allocation.bookingId}
      onClose={() => select(null)} onOpen={() => openOperation('/ops/bookings', selected)} />
      : selected && <Modal open onClose={() => select(null)} size="sm"
        title={`${selected.allocation ? 'Sân' : 'Khung trống: Sân'} ${selected.court.courtCode} — ${selected.time}`}
        description={selected.allocation
          ? `Ngày ${formatDateVN(date)} · ${schedule.branchName} · ${timeFormat.format(new Date(selected.allocation.startsAt))}–${timeFormat.format(new Date(selected.allocation.endsAt))}`
          : `Ngày ${formatDateVN(date)} · ${schedule.branchName}`}>
        {selected.allocation ? <p className="text-sm text-ink-secondary">
          {selected.allocation.tournamentId
            ? `Giải #${selected.allocation.tournamentId} · Trận ${selected.allocation.matchNo}`
            : selected.allocation.maintenanceReason}
        </p> : <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Button disabled={Boolean(walkInError)} onClick={() => openOperation('/ops/bookings', selected)}>Đặt khách Walk-in</Button>
          <Button variant="secondary" disabled={timeToMinutes(selected.time) <= currentMinutes} leftIcon={<Wrench className="w-4 h-4" />}
            onClick={() => openOperation('/ops/maintenance', selected)}>Lập lịch bảo trì</Button>
          {walkInError && <p className="text-sm text-ink-secondary sm:col-span-2">{walkInError}</p>}
        </div>}
      </Modal>}
  </>;
}

function BookingModal({cell, bookingId, onClose, onOpen}: {cell: ScheduleCell; bookingId: string; onClose: () => void; onOpen: () => void}) {
  const allocation = cell.allocation;
  const booking = useJson<Booking>('/bookings/' + encodeURIComponent(bookingId), allocation?.status);
  return <Modal open onClose={onClose} title={`Booking ${bookingCode(bookingId)}`}
    description={allocation && `Sân ${cell.court.courtCode} · ${timeFormat.format(new Date(allocation.startsAt))}–${timeFormat.format(new Date(allocation.endsAt))}`}
    footer={<><Button variant="secondary" onClick={onClose}>Đóng</Button>
      <Button onClick={onOpen}>Xử lý Check-in / Check-out</Button></>}>
    <DataPanel {...booking}>
      {booking.data && <div className="space-y-3 text-sm">
        <div className="flex justify-between"><span className="text-ink-secondary">Trạng thái</span>
          <span>{booking.data.status === 'checked_in' && allocation?.status !== 'in_use'
            ? 'Đã check-in' : STATUS_LABEL[booking.data.status]}</span></div>
        {(booking.data.customerName || booking.data.walkInName) && <div className="flex justify-between"><span className="text-ink-secondary">Khách hàng</span>
          <span className="font-semibold">{booking.data.customerName || booking.data.walkInName}</span></div>}
        {(booking.data.customerPhone || booking.data.walkInPhone) && <div className="flex justify-between"><span className="text-ink-secondary">Số điện thoại</span>
          <span className="font-semibold">{booking.data.customerPhone || booking.data.walkInPhone}</span></div>}
        <div className="flex justify-between"><span className="text-ink-secondary">Thanh toán</span>
          <span>{booking.data.paid ? 'Đã thu' : 'Chưa thu'} · {booking.data.collectionMode === 'online' ? 'Trực tuyến' : 'Tại sân'}</span></div>
        {booking.data.total && <div className="flex justify-between"><span className="text-ink-secondary">Giá trị đơn chính</span>
          <span className="font-bold text-brand">{vnd(booking.data.total)}</span></div>}
      </div>}
    </DataPanel>
  </Modal>;
}
