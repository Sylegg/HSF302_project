import { useState } from 'react';
import { ArrowRight, Calendar, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, bookBranch, localDate, opsBranch, quotePath, vnd } from '../../api/tv2';
import type { Account, Availability, Branch, BranchOption, Court, CourtType, Maintenance, Offering } from '../../api/tv2';
import { Button, InlineBanner, SelectInput, TextInput } from '../../components/ui/Primitives';
import { Access, BranchSelect, Cell, DataPanel, Heading, Notice, Table, submit, useJson, useList, useWrite } from './Shared';

type QuoteInput = {courtTypeId:string; date:string; startTime:string; endTime:string; courtCount:string};
const timeZone = 'Asia/Ho_Chi_Minh';
const dateTime = new Intl.DateTimeFormat('vi-VN', {dateStyle:'short',timeStyle:'short',timeZone});

export function QuoteForm({branchId, initial, booking = false}: {
  branchId:string; initial?: Partial<QuoteInput>; booking?: boolean;
}) {
  const types = useList<CourtType>(bookBranch(branchId) + '/court-types');
  const [selection,setSelection] = useState<QuoteInput>({
    date:localDate(),startTime:'08:00',endTime:'09:00',courtCount:'1',courtTypeId:'',...initial,
  });
  const [path,setPath] = useState<string | null>(null);
  const quote = useJson<Availability>(path);
  const type = selection.courtTypeId
    ? types.data?.find(row => row.courtTypeId === selection.courtTypeId)
    : types.data?.[0];
  function change(update: Partial<QuoteInput>) {
    setSelection(value => ({...value,...update}));
    setPath(null);
  }
  return <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
    <form className="card-surface p-6 space-y-4 lg:col-span-7" onSubmit={submit(() => {
      if (!type) return;
      const next = quotePath(branchId, {...selection, courtTypeId:type.courtTypeId});
      if (next === path) quote.refresh(); else setPath(next);
    })}>
      <h2 className="font-semibold text-ink">Chọn loại sân & khung giờ</h2>
      <DataPanel {...types} empty={!types.data?.length}>
        {!type && <p role="alert">Loại sân đã chọn không khả dụng. Vui lòng chọn lại.</p>}
        <SelectInput label="Loại sân" options={[{value:'',label:'Chọn loại sân'},
          ...(types.data?.map(item => ({value:item.courtTypeId,label:item.name})) ?? [])]}
          value={type?.courtTypeId ?? ''} onChange={e => change({courtTypeId:e.target.value})}/>
        <TextInput label="Ngày chơi" required type="date" value={selection.date} onChange={e => change({date:e.target.value})}/>
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Bắt đầu" type="time" required value={selection.startTime} onChange={e => change({startTime:e.target.value})}/>
          <TextInput label="Kết thúc" type="time" required value={selection.endTime} onChange={e => change({endTime:e.target.value})}/>
        </div>
        <TextInput label="Số sân" type="number" min={1} required value={selection.courtCount} onChange={e => change({courtCount:e.target.value})}/>
        <Button variant="primary" type="submit" disabled={!type} loading={quote.loading} leftIcon={<Search size={16}/>}>Tra cứu sân trống</Button>
      </DataPanel>
    </form>
    <div className="card-surface p-6 space-y-4 lg:col-span-5">
      <h2 className="font-semibold text-ink">Kết quả & báo giá</h2>
      {!path && <p className="text-sm text-ink-secondary">Chọn thời gian để xem khả dụng và giá từ máy chủ.</p>}
      {quote.loading && <p role="status">Đang kiểm tra sân và biểu giá…</p>}
      <Notice error={quote.error} retry={quote.refresh}/>
      {quote.data && <>
        <InlineBanner tone={quote.data.available ? 'success' : 'warning'}
          title={quote.data.available ? 'Có sân theo yêu cầu' : 'Không đủ sân trống'}
          description={`Số sân trống: ${quote.data.availableCourtCount}`} />
        {quote.data.quote && <div className="text-brand font-bold text-xl">{vnd(quote.data.quote.total)}</div>}
        <p className="text-xs text-ink-secondary">Kiểm tra lúc {dateTime.format(new Date(quote.data.checkedAt))} · Chưa giữ sân</p>
        {quote.data.available && !booking && type &&
          <Link className="inline-flex items-center gap-2 font-semibold text-brand"
            to={'/bookings/new?' + new URLSearchParams({branch:branchId,...selection,courtTypeId:type.courtTypeId})}>
            Tiếp tục chọn sân <ArrowRight size={16}/>
          </Link>}
      </>}
      {booking && <InlineBanner tone="info" title="Xác nhận đặt sân thuộc Booking" />}
    </div>
  </div>;
}

function AvailabilityView({booking}: {booking:boolean}) {
  const [params] = useSearchParams();
  const branches = useList<BranchOption>('/branches');
  const [chosen, setChosen] = useState(params.get('branch') ?? params.get('branchId') ?? '');
  const branch = chosen ? branches.data?.find(row => row.branchId === chosen) : branches.data?.[0];
  const initial: Partial<QuoteInput> = {};
  for (const key of ['courtTypeId','date','startTime','endTime','courtCount'] as const) {
    const value = params.get(key);
    if (value) initial[key] = value;
  }
  return <div className="space-y-6">
    <Heading title={booking ? 'Đặt sân mới · Chọn sân và báo giá' : 'Tra cứu Sân trống & Báo giá'} />
    <DataPanel {...branches} empty={!branches.data?.length}>
      {!branch && <p role="alert">Chi nhánh đã chọn không khả dụng. Vui lòng chọn lại.</p>}
      <BranchSelect branches={branches.data ?? []} value={branch?.branchId ?? ''} onChange={setChosen} />
      {branch && <QuoteForm key={branch.branchId} branchId={branch.branchId} initial={initial} booking={booking}/>}
    </DataPanel>
  </div>;
}
export const AvailabilityPage = () => <Access roles={['admin','staff','customer']}>{() =>
  <AvailabilityView booking={false}/>}</Access>;
export const NewBookingWizardPage = () => <Access roles={['customer']}>{() =>
  <AvailabilityView booking/>}</Access>;

function OperatorBranch({account, children}: {account:Account;children:(id:string)=>React.ReactNode}) {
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
