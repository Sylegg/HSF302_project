import { bookingCode } from '../utils/format';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { opsBranch } from '../api/tv2';
import { useOptionalFoundationSession } from '../context/foundationSessionContext';
import { Button, InlineBanner, SelectInput, TextInput } from '../components/ui/Primitives';
import { STATUS_LABEL } from '../api/tv3';
import { Pagination, usePagination } from '../components/domain/Pagination';
import { useBranchScope } from '../context/BranchScope';
import { Notice, useJson } from './tv2/Shared';

type Slot = { branchId: number; courtId: number; bookingId: number | null; start: string; end: string; allocationStatus: string };
type Counts = Record<string, number>;
type Period = { branchId: number; periodStart: string; currency: string | null; creditedAmount: number;
  completedRefundAmount: number; netCash: number; bookingCountsByStatus: Counts };
type Report = { periods: Period[]; courtSchedule: Slot[] };
type Dashboard = { bookingCountsByStatus: Counts; todaySchedule: Slot[]; netCashByCurrency: Record<string, number> };
const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
const slotFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' });
const allocationLabel: Record<string, string> = {
  pending: 'Chờ phân sân', held: 'Đang giữ sân', allocated: 'Đã phân sân',
  in_use: 'Đang sử dụng', released: 'Đã trả sân', expired: 'Hết hạn', rejected: 'Đã từ chối',
};

/** Hiển thị trạng thái Booking và số lượt của từng trạng thái. */
function BookingCounts({ counts }: { counts: Counts }) {
  if (!Object.keys(counts).length) return <p>Chưa có lịch đặt sân hôm nay.</p>;
  return <>{Object.entries(counts).map(([status, count]) => <div key={status}>{STATUS_LABEL[status] ?? status} · {count}</div>)}</>;
}

/** Trình bày các lượt phân bổ sân theo giờ địa phương. */
function CourtSchedule({ slots }: { slots: Slot[] }) {
  const { items, controls } = usePagination(slots);
  const { nameOf } = useBranchScope();
  return <section className="card-surface space-y-3 p-4 sm:p-5">
    <h2 className="text-lg font-semibold">Lịch sân</h2>
    {!slots.length ? <p className="text-sm text-ink-secondary">Không có lượt phân bổ trong kỳ.</p>
      : <div tabIndex={0} role="region" aria-label="Bảng lịch sân" className="overflow-x-auto focus-visible:outline-brand">
      <table className="w-full whitespace-nowrap text-left text-sm num-tabular [&_td]:px-3 [&_td]:py-2.5 [&_th]:px-3 [&_th]:py-2.5">
      <thead className="bg-surface-muted"><tr><th className="sticky left-0 bg-surface-muted">Sân</th><th>Chi nhánh</th><th>Booking</th><th>Bắt đầu</th><th>Kết thúc</th><th>Trạng thái</th></tr></thead>
      <tbody>{items.map((slot, index) => <tr key={index} className="border-t">
        <td className="sticky left-0 bg-white font-semibold">#{slot.courtId}</td><td>{nameOf(String(slot.branchId))}</td><td>{slot.bookingId == null ? '—' : bookingCode(slot.bookingId)}</td>
        <td>{slotFormat.format(new Date(slot.start + 'Z'))}</td>
        <td>{slotFormat.format(new Date(slot.end + 'Z'))}</td><td>{allocationLabel[slot.allocationStatus] ?? slot.allocationStatus}</td>
      </tr>)}</tbody>
    </table></div>}
    <Pagination {...controls} />
  </section>;
}

/** Đọc và hiển thị thống kê thật theo phạm vi của phiên đăng nhập. */
function LiveReports({ dashboard }: { dashboard: boolean }) {
  const account = useOptionalFoundationSession()?.account;
  const adminRoute = useLocation().pathname.startsWith('/admin/');
  const today = dateFormat.format(new Date());
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [granularity, setGranularity] = useState('day');
  const { catalog, branchId, chooseBranch, nameOf } = useBranchScope();
  const [allBranches, setAllBranches] = useState(false);
  const [reloadedPath, setReloadedPath] = useState<string | null>(null);
  const isAdmin = account?.role === 'admin';
  const viewAll = isAdmin && adminRoute && !dashboard && allBranches;
  const branch = viewAll ? '' : branchId;
  const invalidDates = !dashboard && (!fromDate || !toDate || fromDate > toDate);
  const query = new URLSearchParams({ fromDate, toDate, granularity });
  if (adminRoute && branch) query.set('branchId', branch);
  let path: string | null = null;
  if (account && (branch || viewAll) && !invalidDates) {
    path = dashboard ? opsBranch(branch) + '/dashboard' :
      (adminRoute ? '/admin/reports' : opsBranch(branch) + '/reports') + '?' + query;
  }
  const report = useJson<Report | Dashboard>(path);
  const result = report.data;
  const periods = usePagination(result && 'periods' in result ? result.periods : []);

  function resetReportView() {
    setReloadedPath(null);
    periods.controls.onChange(0);
  }

  return <div className="min-w-0 space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">{dashboard ? 'Dashboard chi nhánh' : 'Báo cáo vận hành và thực thu'}</h1>
      <Button variant="secondary" disabled={!path || report.loading} onClick={() => {
        periods.controls.onChange(0);
        setReloadedPath(path);
        report.refresh();
      }}>Tải lại</Button>
    </header>
    {(!dashboard || isAdmin) && <div className="card-surface grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
      {isAdmin && <SelectInput label="Chi nhánh" value={viewAll ? 'all' : branch} onChange={event => {
        const id = event.target.value;
        resetReportView();
        setAllBranches(id === 'all');
        if (id !== 'all') chooseBranch(id);
      }} options={[...(!branch && !viewAll ? [{ value: '', label: 'Chọn chi nhánh' }] : []),
        ...(adminRoute && !dashboard ? [{ value: 'all', label: 'Toàn hệ thống' }] : []),
        ...(catalog.data ?? []).map(item => ({ value: item.branchId, label: item.name }))]} />}
      {!dashboard && <>
        <TextInput label="Từ ngày" type="date" value={fromDate} onChange={event => { resetReportView(); setFromDate(event.target.value); }} />
        <TextInput label="Đến ngày" type="date" value={toDate} onChange={event => { resetReportView(); setToDate(event.target.value); }} />
        <SelectInput label="Tổng hợp" value={granularity} onChange={event => { resetReportView(); setGranularity(event.target.value); }}
          options={[{ value: 'day', label: 'Theo ngày' }, { value: 'month', label: 'Theo tháng' }]} />
      </>}
    </div>}
    <Notice error={catalog.error} retry={catalog.refresh} />
    <Notice error={report.error} retry={report.refresh} />
    {invalidDates && <div role="alert"><InlineBanner tone="danger" title="Chọn khoảng ngày hợp lệ." /></div>}
    {(catalog.loading || report.loading) && <p role="status">Đang tải báo cáo…</p>}
    {result && reloadedPath === path && <div role="status"><InlineBanner tone="success" title="Đã cập nhật dữ liệu." /></div>}
    {result && 'periods' in result && <>
      <section className="card-surface space-y-3 p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Thu, hoàn và Booking theo kỳ</h2>
        {!result.periods.length ? <p className="text-sm text-ink-secondary">Không có dữ liệu trong kỳ.</p>
          : <div tabIndex={0} role="region" aria-label="Bảng thực thu" className="overflow-x-auto focus-visible:outline-brand">
          <table className="w-full whitespace-nowrap text-left text-sm num-tabular [&_td]:px-3 [&_td]:py-2.5 [&_th]:px-3 [&_th]:py-2.5">
          <thead className="bg-surface-muted"><tr><th>Kỳ</th><th>Chi nhánh</th><th>Đơn vị tiền</th><th className="text-right">Đã thu</th><th className="text-right">Đã hoàn</th><th className="text-right">Thực thu</th><th>Booking</th></tr></thead>
          <tbody>{periods.items.map((period) => <tr key={`${period.branchId}:${period.periodStart}:${period.currency}`} className="border-t">
            <td>{period.periodStart}</td><td>{nameOf(String(period.branchId))}</td><td>{period.currency ?? '—'}</td>
            <td className="text-right">{period.creditedAmount.toLocaleString('vi-VN')}</td>
            <td className="text-right">{period.completedRefundAmount.toLocaleString('vi-VN')}</td>
            <td className="text-right font-semibold text-brand">{period.netCash.toLocaleString('vi-VN')}</td><td><BookingCounts counts={period.bookingCountsByStatus} /></td>
          </tr>)}</tbody>
        </table></div>}
        <Pagination {...periods.controls} />
      </section>
      <CourtSchedule slots={result.courtSchedule} />
    </>}
    {result && 'todaySchedule' in result && <>
      <div className="grid gap-4 sm:grid-cols-2 num-tabular">
      <section className="card-surface space-y-2 p-5"><h2 className="text-lg font-semibold">Booking hôm nay</h2><BookingCounts counts={result.bookingCountsByStatus} /></section>
      <section className="card-surface space-y-2 p-5"><h2 className="text-lg font-semibold">Thực thu hôm nay</h2>
        {!Object.keys(result.netCashByCurrency).length && <p>Chưa có khoản thu đã xác minh.</p>}
        {Object.entries(result.netCashByCurrency).map(([currency, amount]) =>
          <p key={currency} className="text-2xl font-semibold text-brand">{amount.toLocaleString('vi-VN')} {currency}</p>)}
      </section>
      </div>
      <CourtSchedule slots={result.todaySchedule} />
    </>}
  </div>;
}

/** Mở báo cáo theo kỳ. */
export function ReportsPage() { return <LiveReports dashboard={false} />; }

/** Mở dashboard vận hành của chi nhánh. */
export function OpsDashboardPage() { return <LiveReports dashboard />; }
