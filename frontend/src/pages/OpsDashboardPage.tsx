import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, ClipboardList, Coins, RefreshCw, UserPlus } from 'lucide-react';
import { branchOrdersPath, orderWork, toOrder, type OrderRecord } from '../api/tv1';
import { localDate, opsBranch, type CourtSchedule } from '../api/tv2';
import { page, type Booking } from '../api/tv3';
import { SelectInput } from '../components/ui/Primitives';
import { useBranchScope } from '../context/BranchScope';
import { useAccountSession } from '../context/foundationSessionContext';
import { bookingCode, formatVND } from '../utils/format';
import type { Report } from './LiveReportsPage';
import { Notice, useJson, useRemote } from './tv2/Shared';
import { scheduleRangeIsFree } from './tv2/scheduleState';

function lastWeek(today: string) {
  const end = Date.parse(today);
  return Array.from({ length: 7 }, (_, i) =>
    new Date(end - (6 - i) * 86_400_000).toISOString().slice(0, 10));
}

function courtCounts(schedule: CourtSchedule) {
  const now = Date.parse(schedule.checkedAt);
  const minute = Math.floor((now - Date.parse(schedule.dayStartsAt)) / 60_000);
  const playing = new Set(schedule.allocations.filter(row => row.status === 'in_use').map(row => row.courtId));
  const free = schedule.courts.filter(court =>
    !playing.has(court.courtId) && scheduleRangeIsFree(schedule, court, minute, 1));
  return { playing: playing.size, free: free.length };
}

function CashChart({ days, values }: { days: string[]; values: number[] }) {
  const max = Math.max(1, ...values, 0);
  const min = Math.min(0, ...values);
  const scale = 100 / (max - min);
  return <ul className="space-y-4 num-tabular text-sm" aria-label="Thực thu theo ngày">
    {days.map((day, index) => {
      const amount = values[index];
      const current = index === days.length - 1;
      return <li key={day} className="flex items-center gap-3">
        <time dateTime={day} className={current ? 'font-semibold text-brand' : 'text-ink-secondary'}>
          {day.slice(5).split('-').reverse().join('/')}
        </time>
        <div aria-hidden="true" className="relative h-4 flex-1 overflow-hidden rounded bg-surface-muted">
          {min < 0 && <span className="absolute inset-y-0 border-l border-ink-secondary" style={{ left: -min * scale + '%' }} />}
          <div className={`absolute h-full rounded ${amount < 0 ? 'bg-red-600' : current ? 'bg-brand' : 'bg-emerald-500'}`}
            style={{ left: (Math.min(0, amount) - min) * scale + '%', width: Math.abs(amount) * scale + '%' }} />
        </div>
        <span className="min-w-24 text-right font-semibold">{formatVND(amount)}</span>
      </li>;
    })}
  </ul>;
}

export function OpsDashboardPage() {
  const admin = useAccountSession()?.account?.role === 'admin';
  const { branchId, catalog, chooseBranch, nameOf } = useBranchScope();
  const [today, setToday] = useState(localDate);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(localDate()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return <div className="min-w-0 space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">Bảng điều khiển</h1>
        <p className="text-sm text-ink-secondary mt-1">{today.split('-').reverse().join('/')}
          {branchId && ' · ' + nameOf(branchId)}</p>
      </div>
      {admin && <div className="w-full sm:w-72"><SelectInput label="Chi nhánh" value={branchId}
        onChange={event => chooseBranch(event.target.value)}
        options={[...(!branchId ? [{value:'', label:'Chọn chi nhánh'}] : []),
          ...(catalog.data ?? []).map(branch => ({value: branch.branchId, label: branch.name}))]} /></div>}
    </header>
    <Notice error={catalog.error} retry={catalog.refresh} />
    {!branchId && !catalog.loading && !catalog.error && <p>{admin ? 'Chọn chi nhánh để xem dữ liệu.' : 'Bạn chưa được phân công chi nhánh.'}</p>}
    {branchId && <BranchDashboard key={branchId + today} branch={branchId} today={today} admin={admin} />}
  </div>;
}

function BranchDashboard({ branch, today, admin }: { branch: string; today: string; admin: boolean }) {
  const { branchInactive } = useBranchScope();
  const days = lastWeek(today);
  const base = opsBranch(branch);
  const schedule = useJson<CourtSchedule>(base + '/court-schedule?date=' + today, 0, true);
  const bookings = useRemote<Booking[]>(base + '/bookings?date=' + today, page, 0, true);
  const orders = useJson<OrderRecord[]>(branchOrdersPath(branch), 0, true);
  const report = useJson<Report>(base + '/reports?fromDate=' + days[0] + '&toDate=' + today + '&granularity=day', 0, true);
  const sources = [schedule, bookings, orders, report];
  const busy = sources.some(source => source.loading || source.refreshing);
  const refresh = () => sources.forEach(source => source.refresh());
  useEffect(() => {
    if (busy) return;
    const timer = window.setTimeout(() => {
      schedule.refresh();
      bookings.refresh();
      orders.refresh();
      report.refresh();
    }, 60_000);
    return () => window.clearTimeout(timer);
  }, [busy, schedule.refresh, bookings.refresh, orders.refresh, report.refresh]);

  const periods = report.data?.periods;
  const cash = periods && days.map(day => periods
    .filter(period => period.periodStart === day && period.currency === 'VND')
    .reduce((sum, period) => sum + Number(period.netCash), 0));
  const now = schedule.data ? Date.parse(schedule.data.checkedAt) : Date.now();
  const counts = schedule.data && courtCounts(schedule.data);
  const rows = bookings.data;
  const waiting = rows?.filter(row => row.status === 'confirmed' && Math.abs(now-Date.parse(row.startsAt)) <= 900_000);
  const checkedIn = rows?.filter(row => row.status === 'checked_in');
  const upcoming = rows?.filter(row => ['confirmed', 'checked_in'].includes(row.status) && Date.parse(row.startsAt) >= now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 5);
  const work = orders.data?.filter(row => row.orderStatus !== 'cancelled').map(row => orderWork(toOrder(row)));
  const unpaid = work?.filter(item => item.unpaid);
  const rentalCount = work?.reduce((total, item) =>
    total + item.rentals.reduce((sum, rental) => sum + rental.remaining, 0), 0);
  const scope = '?branchId=' + encodeURIComponent(branch);
  const bookingPath = '/ops/bookings' + scope + '&date=' + today;
  const orderPath = '/ops/orders' + scope;
  const schedulePath = '/ops/schedule' + scope;
  const reportPath = (admin ? '/admin/reports' : '/ops/reports') + scope;
  const metrics = [
    { label: 'Thực thu hôm nay', value: cash && formatVND(cash[6]), to: reportPath },
    { label: 'Lượt đặt hôm nay', value: rows?.length, to: bookingPath },
    { label: 'Sân đang sử dụng', value: counts?.playing, to: schedulePath },
    { label: 'Sân trống hiện tại', value: counts?.free, to: schedulePath },
  ];
  const tasks = [
    { label: 'Lượt chờ check-in hôm nay', value: waiting?.length, to: bookingPath + '&task=check-in' },
    { label: 'Đã check-in, chờ check-out', value: checkedIn?.length, to: bookingPath + '&task=check-out' },
    { label: 'Đơn chờ thu', value: unpaid?.length, to: orderPath + '&task=collect' },
    { label: 'Đồ thuê chưa trả', value: rentalCount, to: orderPath + '&task=returns' },
  ];
  return <>
    <div className="flex flex-wrap gap-2 text-sm font-semibold">
      {branchInactive ? <p className="self-center text-ink-secondary">Chi nhánh đã ngừng hoạt động.</p> :
      <Link className="inline-flex items-center gap-2 rounded-control bg-brand text-white px-4 py-2" to={bookingPath + '&walkIn=1'}>
        <UserPlus size={16}/> Đặt sân vãng lai
      </Link>}
      <Link className="card-surface inline-flex items-center gap-2 px-3 py-2" to={schedulePath}><CalendarDays size={16}/> Lịch sân</Link>
      <Link className="card-surface inline-flex items-center gap-2 px-3 py-2" to={orderPath}><ClipboardList size={16}/> Đơn hàng</Link>
      <button type="button" onClick={refresh} disabled={busy} className="inline-flex items-center gap-2 text-brand px-2 py-2 sm:ml-auto">
        <RefreshCw size={15} className={busy ? 'animate-spin' : ''}/> Cập nhật
      </button>
    </div>
    {sources.map((source, index) => source.error ? <div key={index} className="space-y-1 text-sm">
      <p>{['Lịch sân', 'Lượt đặt', 'Đơn hàng', 'Thực thu'][index]} · {source.data ? 'Đang hiển thị lần cập nhật trước' : 'Chưa tải được dữ liệu'}</p>
      <Notice error={source.error} retry={source.refresh}/>
    </div> : null)}
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {metrics.map((metric, i) => <Link key={metric.label} to={metric.to}
        className={`rounded-card border p-4 sm:p-5 ${i === 0 ? 'bg-brand text-white border-brand' : 'bg-surface border-line'}`}>
        <div className="flex justify-between items-start gap-1 text-sm">{metric.label}<ArrowUpRight className="shrink-0" size={16}/></div>
        <p className="mt-3 text-xl sm:text-2xl font-bold num-tabular break-words">{metric.value ?? '—'}</p>
      </Link>)}
    </div>
    <div className="grid lg:grid-cols-5 gap-4">
      <section className="card-surface lg:col-span-3 p-4 sm:p-5">
        <div className="flex flex-wrap justify-between gap-2 items-center mb-5">
          <h2 className="font-semibold flex items-center gap-2"><Coins className="text-brand" size={19}/> Thực thu 7 ngày</h2>
          <Link className="text-sm font-semibold text-brand" to={reportPath + '&fromDate=' + days[0]}>Xem báo cáo →</Link>
        </div>
        {cash ? <CashChart days={days} values={cash}/> : <p>{report.loading ? 'Đang tải…' : 'Chưa có dữ liệu'}</p>}
      </section>
      <section className="card-surface lg:col-span-2 p-4 sm:p-5">
        <h2 className="font-semibold mb-3">Việc cần xử lý</h2>
        <div className="divide-y divide-line">
          {tasks.map(task => <Link key={task.label} to={task.to} className="flex items-center justify-between gap-3 py-4 hover:text-brand text-sm">
            {task.label}<strong className="rounded-control bg-brand-soft text-brand text-center min-w-9 px-2 py-1 num-tabular">{task.value ?? '—'}</strong>
          </Link>)}
        </div>
        {unpaid && <p className="text-sm text-ink-secondary">Tổng chờ thu · <strong>{formatVND(unpaid.reduce((sum, item) => sum + item.order.totalDue, 0))}</strong></p>}
      </section>
    </div>
    <section className="card-surface p-4 sm:p-5">
      <div className="flex flex-wrap justify-between gap-2 mb-3">
        <h2 className="font-semibold">Lịch sắp tới hôm nay</h2>
        <Link to={bookingPath} className="text-sm font-semibold text-brand">Xem tất cả →</Link>
      </div>
      {!upcoming?.length && <p className="text-sm text-ink-secondary">{rows ? 'Không còn lịch sắp tới hôm nay.' : bookings.loading ? 'Đang tải…' : 'Chưa tải được lịch.'}</p>}
      <div className="divide-y divide-line">{upcoming?.map(row =>
        <Link className="grid grid-cols-2 md:grid-cols-5 items-center gap-2 text-sm py-3 hover:text-brand"
          key={row.bookingId} to={bookingPath + '&detailBookingId=' + row.bookingId}>
          <strong>{row.slot.startTime}–{row.slot.endTime}</strong>
          <span className="font-semibold text-brand">{row.courtCodes.join(', ') || row.courtTypeName}</span>
          <span className="break-words">{row.customerName || row.walkInName || 'Chưa có tên khách'}</span>
          <span>{bookingCode(row.bookingId)}</span>
          <span>{row.status === 'checked_in' ? 'Đã check-in' : row.paid ? 'Đã thu' : 'Chờ thu'}</span>
        </Link>)}</div>
    </section>
  </>;
}
