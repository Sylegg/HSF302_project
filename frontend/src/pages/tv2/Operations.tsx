import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Calendar, CalendarClock, Search } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, bookBranch, localDate, opsBranch, quotePath, vnd } from '../../api/tv2';
import type { Account, Availability, Branch, BranchOption, Court, CourtType, Maintenance, Offering } from '../../api/tv2';
import { Button, InlineBanner, SelectInput, TextInput } from '../../components/ui/Primitives';
import { useOptionalFoundationSession } from '../../context/foundationSessionContext';
import { addMinutesToTime, formatDateVN, getDayGroup, getVietnameseWeekday, timeToMinutes } from '../../utils/format';
import { Access, BranchSelect, Cell, DataPanel, Heading, Notice, Table, submit, useJson, useList, useWrite } from './Shared';

type QuoteInput = {courtTypeId:string; date:string; startTime:string; endTime:string; courtCount:string};
const timeZone = 'Asia/Ho_Chi_Minh';
const dateTime = new Intl.DateTimeFormat('vi-VN', {dateStyle:'short',timeStyle:'short',timeZone});
const durationPresets = [60, 90, 120, 150, 180] as const;

export function QuoteForm({branchId, branchName, branchSlot, initial}: {
  branchId:string; branchName?: string; branchSlot?: ReactNode; initial?: Partial<QuoteInput>;
}) {
  const navigate = useNavigate();
  const types = useList<CourtType>(bookBranch(branchId) + '/court-types');
  const typesEmpty = !types.data?.length;
  const [selection,setSelection] = useState<QuoteInput>({
    date:localDate(),startTime:'08:00',endTime:'09:00',courtCount:'1',courtTypeId:'',...initial,
  });
  const [path,setPath] = useState<string | null>(null);
  const quote = useJson<Availability>(path);
  const type = selection.courtTypeId
    ? types.data?.find(row => row.courtTypeId === selection.courtTypeId)
    : types.data?.[0];
  const dayGroupLabel = getDayGroup(selection.date) === 'weekend' ? 'Cuối tuần' : 'Ngày thường';
  const durationMinutes = timeToMinutes(selection.endTime) - timeToMinutes(selection.startTime);

  function change(update: Partial<QuoteInput>) {
    setSelection(value => ({...value,...update}));
    setPath(null);
  }

  function applyDuration(minutes: number) {
    const startMin = timeToMinutes(selection.startTime);
    if (startMin + minutes > 23 * 60 + 59) return;
    change({ endTime: addMinutesToTime(selection.startTime, minutes) });
  }

  const bookingParams = new URLSearchParams({
    branch: branchId,
    ...(type ? { type: type.courtTypeId } : {}),
    date: selection.date,
    time: selection.startTime,
    ...(durationMinutes > 0 ? { duration: String(durationMinutes) } : {}),
    courts: selection.courtCount,
  });

  return <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <form className="card-surface p-5 sm:p-6 space-y-5 lg:col-span-8" onSubmit={submit(() => {
      if (!type) return;
      const next = quotePath(branchId, {...selection, courtTypeId:type.courtTypeId});
      if (next === path) quote.refresh(); else setPath(next);
    })}>
      <div className="border-b border-line pb-4">
        <h2 className="text-lg font-semibold text-ink">Chọn loại sân & khung giờ</h2>
        <p className="text-xs text-ink-secondary mt-0.5">
          Hệ thống kiểm tra sân trống theo thời gian thực và tính báo giá theo từng khung 30 phút.
        </p>
      </div>
      {types.loading || types.error || typesEmpty ? branchSlot : null}
      <DataPanel {...types} empty={typesEmpty}>
        {!type && <InlineBanner tone="warning" title="Loại sân đã chọn không khả dụng" description="Vui lòng chọn lại loại sân khác." />}
        <div className={`grid grid-cols-1 ${branchSlot ? 'sm:grid-cols-2' : ''} gap-4`}>
          {branchSlot}
          <div>
            <SelectInput label="Loại sân" options={[{value:'',label:'Chọn loại sân'},
              ...(types.data?.map(item => ({value:item.courtTypeId,label:item.name})) ?? [])]}
              value={type?.courtTypeId ?? ''} onChange={e => change({courtTypeId:e.target.value})}/>
            {type?.description && <p className="text-xs text-ink-secondary mt-1.5">{type.description}</p>}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextInput label="Ngày chơi" required type="date" value={selection.date} onChange={e => change({date:e.target.value})}/>
          <TextInput label="Số sân" type="number" min={1} required value={selection.courtCount} onChange={e => change({courtCount:e.target.value})}/>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-4">
            <TextInput label="Bắt đầu" type="time" required value={selection.startTime} onChange={e => change({startTime:e.target.value})}/>
            <TextInput label="Kết thúc" type="time" required value={selection.endTime} onChange={e => change({endTime:e.target.value})}/>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-ink-secondary">Thời lượng nhanh:</span>
            {durationPresets.map(mins => {
              const active = durationMinutes === mins;
              return <button key={mins} type="button" onClick={() => applyDuration(mins)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer num-tabular ${
                  active
                    ? 'bg-brand-soft border-brand text-brand font-semibold'
                    : 'bg-surface border-line text-ink-secondary hover:text-ink hover:bg-surface-muted'
                }`}>{mins} phút</button>;
            })}
          </div>
        </div>
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line">
          <span className="text-xs text-ink-secondary num-tabular">
            Nhóm giá áp dụng: <strong className="text-ink">{dayGroupLabel}</strong>
          </span>
          <Button variant="primary" size="lg" type="submit" disabled={!type} loading={quote.loading} leftIcon={<Search size={16}/>}>
            Tra cứu sân trống
          </Button>
        </div>
      </DataPanel>
    </form>

    <aside className="lg:col-span-4 lg:sticky lg:top-[88px]">
      <div className="card-surface p-6 space-y-5">
        <div className="flex items-start justify-between gap-2 border-b border-line pb-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">Phiếu báo giá tạm tính</h2>
            {branchName && <p className="text-xs text-ink-secondary mt-0.5">{branchName}</p>}
          </div>
          <span className="px-2.5 py-1 rounded-full bg-surface-muted text-xs font-semibold text-ink num-tabular shrink-0">
            {selection.courtCount || 1} sân{durationMinutes > 0 ? ` · ${durationMinutes}p` : ''}
          </span>
        </div>

        <div className="space-y-2 text-sm border-b border-line pb-4">
          <div className="flex justify-between gap-2">
            <span className="text-ink-secondary">Loại sân</span>
            <span className="font-semibold text-ink text-right">{type?.name ?? '—'}</span>
          </div>
          <div className="flex justify-between gap-2 num-tabular">
            <span className="text-ink-secondary">Ngày chơi</span>
            <span className="font-semibold text-ink text-right">
              {getVietnameseWeekday(selection.date)}, {formatDateVN(selection.date)}
            </span>
          </div>
          <div className="flex justify-between gap-2 num-tabular">
            <span className="text-ink-secondary">Khung giờ</span>
            <span className="font-semibold text-ink">{selection.startTime} – {selection.endTime}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-secondary">Nhóm giá</span>
            <span className="font-semibold text-ink">{dayGroupLabel}</span>
          </div>
        </div>

        {!path && !quote.loading && (
          <div className="rounded-control border border-line bg-canvas p-4 flex items-start gap-3 text-xs text-ink-secondary">
            <CalendarClock className="w-4 h-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
            <span>Chọn loại sân, ngày chơi và khung giờ bên trái rồi nhấn <strong className="text-ink">Tra cứu sân trống</strong> để xem kết quả và báo giá từ máy chủ.</span>
          </div>
        )}

        {quote.loading && <p role="status" className="text-sm text-ink-secondary">Đang kiểm tra sân và biểu giá…</p>}
        <Notice error={quote.error} retry={quote.refresh}/>

        {quote.data && (
          <div className="space-y-4">
            <InlineBanner
              tone={quote.data.available ? 'success' : 'warning'}
              title={quote.data.available ? 'Có sân theo yêu cầu' : 'Không đủ sân trống'}
              description={`Số sân trống khả dụng: ${quote.data.availableCourtCount}`}
            />

            {quote.data.quote && (
              <div className="pt-3 border-t border-line space-y-2">
                <div className="flex justify-between text-xs text-ink-secondary num-tabular">
                  <span>Phí thuê sân</span>
                  <span className="font-medium text-ink">{vnd(quote.data.quote.courtFee)}</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-ink-secondary">Tổng phí sân tạm tính</span>
                  <span className="text-2xl font-bold text-brand num-tabular">{vnd(quote.data.quote.total)}</span>
                </div>
              </div>
            )}

            <p className="text-[11px] text-ink-secondary num-tabular">
              Kiểm tra lúc {dateTime.format(new Date(quote.data.checkedAt))} · Chưa giữ sân
            </p>

            {quote.data.available && (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                rightIcon={<ArrowRight size={16} />}
                onClick={() => navigate(`/bookings/new?${bookingParams.toString()}`)}
              >
                Đặt sân khung giờ này
              </Button>
            )}
          </div>
        )}
      </div>
    </aside>
  </div>;
}

function AvailabilityView() {
  const [params] = useSearchParams();
  const branches = useList<BranchOption>('/branches');
  const [chosen, setChosen] = useState(params.get('branch') ?? params.get('branchId') ?? '');
  const branch = chosen ? branches.data?.find(row => row.branchId === chosen) : branches.data?.[0];
  const branchSelect = (
    <SelectInput
      label="Chi nhánh"
      value={branch?.branchId ?? ''}
      onChange={event => setChosen(event.target.value)}
      options={[
        ...(!branch ? [{ value: '', label: 'Chọn chi nhánh' }] : []),
        ...(branches.data ?? []).map(b => ({ value: b.branchId, label: b.name })),
      ]}
    />
  );
  const initial: Partial<QuoteInput> = {};
  for (const key of ['courtTypeId','date','startTime','endTime','courtCount'] as const) {
    const value = params.get(key);
    if (value) initial[key] = value;
  }
  const today = localDate();

  return <div className="space-y-6">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold text-ink">Tra cứu sân trống & Báo giá</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Chọn chi nhánh, loại sân và khung giờ — hệ thống kiểm tra sân trống theo thời gian thực và báo giá tự động.
        </p>
      </div>
      <div className="text-xs text-ink-secondary bg-surface px-3.5 py-2 rounded-control border border-line num-tabular shrink-0">
        Hôm nay: {getVietnameseWeekday(today)}, {formatDateVN(today)} · Nhóm giá:{' '}
        <strong className="text-ink">{getDayGroup(today) === 'weekend' ? 'Cuối tuần' : 'Ngày thường'}</strong>
      </div>
    </div>

    <DataPanel {...branches} empty={!branches.data?.length}>
      {branch ? (
        <QuoteForm
          key={branch.branchId}
          branchId={branch.branchId}
          branchName={branch.name}
          branchSlot={branchSelect}
          initial={initial}
        />
      ) : (
        <div className="card-surface p-5 sm:p-6 space-y-5">
          <InlineBanner tone="warning" title="Chi nhánh đã chọn không khả dụng" description="Vui lòng chọn lại chi nhánh khác." />
          {branchSelect}
        </div>
      )}
    </DataPanel>
  </div>;
}

export const AvailabilityPage = () => {
  const session = useOptionalFoundationSession();
  const role = session?.account?.role;
  const isOpsShell = role === 'admin' || role === 'staff';
  return (
    <div className={isOpsShell ? 'space-y-6' : 'max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6'}>
      <AvailabilityView />
    </div>
  );
};

export function OperatorBranch({account, children}: {account:Account;children:(id:string)=>React.ReactNode}) {
  const branches = useList<Branch>(account.role === 'admin' ? '/admin/branches' : null);
  const [chosen,setChosen] = useState('');
  const id = account.role === 'staff' ? account.staffBranchId :
    (branches.data?.find(row => row.branchId === chosen) ?? branches.data?.[0])?.branchId;
  return <DataPanel {...branches} empty={!id}>
    {account.role === 'admin' && id && <BranchSelect branches={branches.data ?? []} value={id} onChange={setChosen}/>}
    {id && children(id)}
  </DataPanel>;
}

export const OpsMaintenancePage = () => <Access roles={['admin','staff']}>{account =>
  <div className="space-y-6">
    <Heading title="Lịch Bảo trì Sân"/>
    <OperatorBranch account={account}>{branchId => <MaintenancePanel key={branchId} branchId={branchId}/>}</OperatorBranch>
  </div>}</Access>;

function MaintenancePanel({branchId}: {branchId:string}) {
  const path = opsBranch(branchId);
  const courts = useList<Court>(path + '/courts');
  const schedule = useList<Maintenance>(path + '/maintenance');
  const [picked,setPicked] = useState<string[]>([]);
  const [date,setDate] = useState(localDate);
  const [startTime,setStart] = useState('08:00');
  const [endTime,setEnd] = useState('09:00');
  const [reason,setReason] = useState('');
  const write = useWrite();
  const [saved,setSaved] = useState(false);
  const allowed = picked.filter(id => courts.data?.some(court => court.courtId === id));

  return <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <form className="lg:col-span-5 card-surface p-6 space-y-4" onSubmit={submit(() => {
      setSaved(false);
      void write.write(() => api(path + '/maintenance','POST',{courtIds:allowed,date,startTime,endTime,reason}),() => {
        setSaved(true); setReason(''); schedule.refresh();
      });
    })}>
      <h2 className="text-base font-semibold text-ink inline-flex gap-2 items-center"><Calendar size={18}/> Lập lịch bảo trì mới</h2>
      <DataPanel {...courts} empty={!courts.data?.length}>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="text-sm font-semibold mb-2">Sân bảo trì</legend>
          {courts.data?.map(court => <label className="border border-line rounded-control p-2 flex gap-2 text-sm" key={court.courtId}>
            <input type="checkbox" checked={picked.includes(court.courtId)}
              onChange={e => setPicked(values => e.target.checked ? [...values,court.courtId] :
                values.filter(value => value !== court.courtId))}/>{court.courtCode}
          </label>)}
        </fieldset>
        <TextInput label="Ngày bảo trì" type="date" required value={date} onChange={e=>setDate(e.target.value)}/>
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Bắt đầu" type="time" required value={startTime} onChange={e=>setStart(e.target.value)}/>
          <TextInput label="Kết thúc" type="time" required value={endTime} onChange={e=>setEnd(e.target.value)}/>
        </div>
        <TextInput label="Lý do bảo trì" required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/>
        <Button variant="primary" type="submit" disabled={!allowed.length} loading={write.pending}>Lập lịch bảo trì</Button>
        <Notice error={write.error}/>{saved && <p role="status">Đã lưu lịch bảo trì.</p>}
      </DataPanel>
    </form>
    <section className="lg:col-span-7 space-y-3">
      <h2 className="font-semibold">Danh sách bảo trì</h2>
      <DataPanel {...schedule} empty={!schedule.data?.length}>
        <Table headings={['Sân','Khung giờ','Trạng thái']}>
          {schedule.data?.map(row => <tr key={row.maintenanceId}>
            <Cell>{row.courtIds.map(id => courts.data?.find(court => court.courtId === id)?.courtCode ?? id).join(', ')}</Cell>
            <Cell>{dateTime.format(new Date(row.startsAt))} – {dateTime.format(new Date(row.endsAt))}</Cell>
            <Cell>{{scheduled:'Đã lên lịch',in_progress:'Đang bảo trì',completed:'Hoàn tất',cancelled:'Đã hủy'}[row.status] ?? row.status}</Cell>
          </tr>)}
        </Table>
      </DataPanel>
    </section>
  </div>;
}

export const OpsOfferingsPage = () => <Access roles={['admin','staff']}>{account =>
  <section className="space-y-6">
    <Heading title="Dịch vụ tại chi nhánh"/>
    <OperatorBranch account={account}>{id => <BranchOfferings key={id} id={id}/>}</OperatorBranch>
  </section>}</Access>;
function BranchOfferings({id}: {id:string}) {
  const offerings = useList<Offering>(opsBranch(id) + '/service-offerings');
  return <DataPanel {...offerings} empty={!offerings.data?.length}>
    <Table headings={['Mã dịch vụ','Đơn giá','Khả dụng']}>
      {offerings.data?.map(item => <tr key={item.offeringId}><Cell>{item.serviceId}</Cell>
        <Cell>{vnd(item.unitPrice)}</Cell><Cell>{item.availabilityStatus === 'available' ? 'Khả dụng' : 'Tạm ngừng'}</Cell></tr>)}
    </Table>
  </DataPanel>;
}
