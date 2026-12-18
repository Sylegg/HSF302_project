import { useVenueClock } from '../../utils/useVenueClock';
import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, apiMessage, adminBranch, localDate, opsBranch, vnd } from '../../api/tv2';
import type { Active, Branch, Court, CourtType, Hour, Offering, Price, PriceRule, PricingReadiness, Service } from '../../api/tv2';
import { useBranchScope } from '../../context/BranchScope';
import { useApp } from '../../context/AppContext';
import { Button, InlineBanner, SelectInput, Tabs, TextInput } from '../../components/ui/Primitives';
import { Modal } from '../../components/ui/Overlays';
import { Access, activeOptions, BranchSelect, Cell, VenueDataPanel as DataPanel, Heading, VenueNotice as Notice, Table,
  submit, useJson, useList, useWrite } from './Shared';
import { QuoteForm } from './Operations';
import { MoneyInput, onHalfHour, VenueDateInput, venueDate, VenueTimeInput } from './Fields';
import { formatMoneyDraft, parseMoneyDraft } from './money';
import { isOutsideOperatingHours, PriceReadiness } from './PriceReadiness';
import { getServiceImage } from '../../utils/serviceMedia';

const admin = ['admin'] as const;
const branchesPath = '/admin/branches';
const typesPath = '/admin/court-types';
const servicesPath = '/admin/services';
const days = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
const serviceKinds = [{value:'rental',label:'Cho thuê'}, {value:'sale',label:'Bán đứt'}];
const offeringStates = [{value:'available',label:'Khả dụng'}, {value:'unavailable',label:'Tạm ngừng'}];
const groups = [{value:'weekday',label:'Ngày thường'}, {value:'weekend',label:'Cuối tuần'}];
const typeOptions = (types: CourtType[]) => types.map(type => ({value: type.courtTypeId, label: type.name}));
const stateLabel = (state: Active) => state === 'active' ? 'Hoạt động' : 'Ngừng hoạt động';

export const AdminBranchesPage = () => <Access roles={[...admin]} venue>{() => <Branches />}</Access>;
export const AdminCourtsPage = () => <Access roles={[...admin]} venue>{() => <Courts />}</Access>;
export const AdminPricesPage = () => <Access roles={[...admin]} venue>{() => <Prices />}</Access>;
export const AdminServicesPage = () => <Access roles={['admin', 'staff']} venue>
  {account => account.role === 'admin' || account.role === 'staff'
    ? <Services role={account.role} /> : null}
</Access>;

function Branches() {
  const { catalog: query, branchId, chooseBranch } = useBranchScope();
  const branches = query.data ?? [];
  const [tab, setTab] = useState('list');
  const branch = branches.find(row => row.branchId === branchId);
  const [editor, setEditor] = useState<{id?: string; name: string; address?: string; operatingStatus: Active} | null>(null);
  const save = useWrite();

  return <div className="space-y-6">
    <Heading title="Cấu hình Chi nhánh & Giờ hoạt động">
      <Button variant="primary" leftIcon={<Plus size={16}/>}
        onClick={() => { save.reset(); setEditor({name: '', operatingStatus: 'active'}); }}>Thêm chi nhánh mới</Button>
    </Heading>
    <Tabs tabs={[{id:'list', label:'Danh sách chi nhánh'}, {id:'hours', label:'Giờ hoạt động'}]}
      activeId={tab} onChange={setTab} />
    <DataPanel {...query} empty={!branches.length}>
      {tab === 'list' ? <Table headings={['Chi nhánh', 'Trạng thái', 'Thao tác']}>
        {branches.map(row => <tr key={row.branchId}>
          <Cell>{row.name}</Cell><Cell>{stateLabel(row.operatingStatus)}</Cell>
          <Cell><div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => {
            save.reset(); setEditor({ id: row.branchId, name: row.name, address: row.address ?? '', operatingStatus: row.operatingStatus });
          }}>Chỉnh sửa</Button><Button variant="ghost" onClick={() => {
            chooseBranch(row.branchId); setTab('hours');
          }}>Giờ hoạt động</Button></div></Cell>
        </tr>)}
      </Table> : <div className="space-y-4">
        <BranchSelect branches={branches} value={branchId} onChange={chooseBranch} />
        {branch && <Hours key={branch.branchId} branch={branch} onSaved={query.refresh} />}
      </div>}
    </DataPanel>
    <Modal open={!!editor} title={editor?.id ? 'Chỉnh sửa chi nhánh' : 'Thêm chi nhánh mới'}
      onClose={() => { if (!save.pending) setEditor(null); }}
      footer={<><Button variant="secondary" disabled={save.pending} onClick={() => setEditor(null)}>Hủy</Button>
        <Button variant="primary" form="branch-editor" type="submit" loading={save.pending}>Lưu chi nhánh</Button></>}>
      {editor && <form id="branch-editor" className="space-y-4" onSubmit={submit(() => {
        const {id, ...payload} = editor;
        void save.write(() => api(id ? adminBranch(id) : branchesPath, id ? 'PUT' : 'POST', payload),
          () => { setEditor(null); query.refresh(); });
      })}>
        <TextInput label="Địa chỉ nhận tiền tại quầy" maxLength={300} value={editor.address ?? ''}
          onChange={event => setEditor({...editor, address: event.target.value})}/>
        <TextInput label="Tên chi nhánh" required maxLength={160} value={editor.name}
          onChange={event => setEditor({...editor, name: event.target.value})}/>
        <SelectInput label="Trạng thái" options={activeOptions} value={editor.operatingStatus}
          onChange={event => setEditor({...editor, operatingStatus: event.target.value as Active})}/>
        <Notice error={save.error}/>
      </form>}
    </Modal>
  </div>;
}

function Hours({branch, onSaved}: {branch: Branch; onSaved: () => void}) {
  const [hours, setHours] = useState(branch.slots);
  const [showBoundaryError, setShowBoundaryError] = useState(false);
  const write = useWrite();
  const invalidBoundary = hours.some(row => !onHalfHour.test(row.openTime) || !onHalfHour.test(row.closeTime));
  const invalidHours = hours.some((row, i) => row.openTime >= row.closeTime ||
    hours.slice(i + 1).some(other => row.isoWeekday === other.isoWeekday &&
      row.openTime < other.closeTime && other.openTime < row.closeTime));
  function update(index: number, change: Partial<Hour>) {
    setHours(current => current.map((row, i) => i === index ? {...row, ...change} : row));
  }
  return <form className="card-surface p-5 space-y-4" onSubmit={submit(() => {
    setShowBoundaryError(invalidBoundary);
    if (invalidBoundary || invalidHours) {
      write.reset();
      return;
    }
    void write.write(() => api(adminBranch(branch.branchId) + '/hours', 'PUT', {slots: hours}), onSaved);
  })}>
    {days.map((day, index) => <section key={day} className="border-b border-line pb-3 space-y-2">
      <div className="flex justify-between items-center">
        <h2 className="font-semibold text-sm">{day}</h2>
        <Button type="button" variant="secondary" onClick={() => setHours(current =>
          [...current, {isoWeekday: index + 1, openTime: '07:00', closeTime: '22:00'}])}>Thêm khung giờ</Button>
      </div>
      {hours.map((row, i) => row.isoWeekday !== index + 1 ? null :
        <div key={i} className="flex flex-wrap items-end gap-2">
          <VenueTimeInput label="Mở cửa" halfHour value={row.openTime} onChange={openTime => update(i, {openTime})}/>
          <VenueTimeInput label="Đóng cửa" halfHour value={row.closeTime} onChange={closeTime => update(i, {closeTime})}/>
          <Button type="button" variant="secondary" onClick={() => setHours(xs => xs.filter((_, n) => n !== i))}>
            Bỏ khung
          </Button>
        </div>)}
    </section>)}
    {showBoundaryError && invalidBoundary &&
      <InlineBanner tone="danger" title="Giờ mở cửa và giờ đóng cửa phải ở phút 00 hoặc 30." />}
    <Notice error={write.error}/>
    {invalidHours && <p role="alert" className="text-sm text-state-danger">
      Giờ mở cửa phải trước giờ đóng cửa. Các khung giờ trong cùng ngày không được trùng nhau.
    </p>}
    <Button type="submit" variant="primary" disabled={invalidHours} loading={write.pending}>Lưu giờ hoạt động</Button>
  </form>;
}

function Courts() {
  const { catalog: branches, branchId, chooseBranch } = useBranchScope();
  const types = useList<CourtType>(typesPath);
  const [tab, setTab] = useState('courts');
  const branch = branches.data?.find(row => row.branchId === branchId);
  const path = branch ? adminBranch(branch.branchId) + '/courts' : null;
  const courts = useList<Court>(path);
  const [court, setCourt] = useState<Partial<Court> | null>(null);
  const [type, setType] = useState<Partial<CourtType> | null>(null);
  const save = useWrite();
  const options = typeOptions(types.data ?? []);
  return <div className="space-y-6">
    <Heading title="Quản lý Loại sân & Danh sách sân">
      {tab === 'courts' ? <Button variant="primary" disabled={!path || !options.length} leftIcon={<Plus size={16}/>}
        onClick={() => {save.reset(); setCourt({courtTypeId: options[0]?.value});}}>
        Thêm sân mới
      </Button> : <Button variant="primary" leftIcon={<Plus size={16}/>}
        onClick={() => {save.reset(); setType({name:'', description:''});}}>Thêm Loại sân mới</Button>}
    </Heading>
    <Tabs tabs={[{id:'courts',label:'Danh sách sân'}, {id:'types',label:'Loại sân'}]} activeId={tab} onChange={setTab}/>
    <Notice error={types.error} retry={types.refresh}/>
    {tab === 'courts' ? <DataPanel {...branches} empty={!branches.data?.length}>
      <BranchSelect branches={branches.data ?? []} value={branchId} onChange={chooseBranch}/>
      {branch && <DataPanel {...courts} empty={!courts.data?.length}>
        <Table headings={['Mã sân','Loại sân','Trạng thái','Thao tác']}>
          {courts.data?.map(row => <tr key={row.courtId}>
            <Cell>{row.courtCode}</Cell><Cell>{options.find(t => t.value === row.courtTypeId)?.label ?? row.courtTypeId}</Cell>
            <Cell>{stateLabel(row.courtStatus)}</Cell>
            <Cell><Button variant="secondary" onClick={() => {save.reset(); setCourt(row);}}>Chỉnh sửa</Button></Cell>
          </tr>)}
        </Table>
      </DataPanel>}
    </DataPanel> : <DataPanel {...types} empty={!types.data?.length}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{types.data?.map(row =>
        <div className="card-surface p-5 space-y-3" key={row.courtTypeId}>
          <h2 className="font-semibold">{row.name}</h2><p className="text-sm text-ink-secondary">{row.description}</p>
          <Button variant="secondary" onClick={() => {save.reset(); setType(row);}}>Chỉnh sửa Loại sân</Button>
        </div>)}</div>
    </DataPanel>}
    <Modal open={!!court} title={court?.courtId ? 'Chỉnh sửa sân' : 'Thêm sân mới'}
      onClose={() => {if (!save.pending) setCourt(null);}}
      footer={<><Button variant="secondary" disabled={save.pending} onClick={() => setCourt(null)}>Hủy</Button>
        <Button variant="primary" type="submit" form="court-editor" loading={save.pending}>Lưu thông tin sân</Button></>}>
      {court && path && <form id="court-editor" className="space-y-4" onSubmit={submit(() => {
        const {courtId, courtTypeId, courtCode, courtStatus} = court;
        void save.write(() => api(path + (courtId ? '/' + courtId : ''), courtId ? 'PUT' : 'POST',
          courtId ? {courtTypeId, courtCode, courtStatus} : {courtTypeId}), () => {setCourt(null); courts.refresh();});
      })}>
        {court.courtId ? <TextInput label="Mã sân" value={court.courtCode} readOnly/>
          : <p className="text-sm text-ink-secondary">Hệ thống cấp mã sân khi lưu và đặt trạng thái hoạt động.</p>}
        <SelectInput label="Loại sân" options={options} value={court.courtTypeId} required
          onChange={e => setCourt({...court, courtTypeId:e.target.value})}/>
        {court.courtId && <SelectInput label="Trạng thái" options={activeOptions} value={court.courtStatus}
          onChange={e => setCourt({...court, courtStatus:e.target.value as Active})}/>}
        <Notice error={save.error}/>
      </form>}
    </Modal>
    <Modal open={!!type} title={type?.courtTypeId ? 'Chỉnh sửa Loại sân' : 'Thêm Loại sân mới'} size="sm"
      onClose={() => {if (!save.pending) setType(null);}}
      footer={<Button variant="primary" type="submit" form="type-editor" loading={save.pending}>Lưu loại sân</Button>}>
      {type && <form id="type-editor" className="space-y-4" onSubmit={submit(() => {
        const {courtTypeId, name, description} = type;
        void save.write(() => api(typesPath + (courtTypeId ? '/' + courtTypeId : ''),
          courtTypeId ? 'PUT' : 'POST', {name, description: description?.trim() || null}),
        () => {setType(null); types.refresh();});
      })}>
        <TextInput label="Tên loại sân" value={type.name} required maxLength={160}
          onChange={e => setType({...type, name:e.target.value})}/>
        <TextInput label="Mô tả" value={type.description ?? ''} maxLength={1000}
          onChange={e => setType({...type, description:e.target.value})}/>
        <Notice error={save.error}/>
      </form>}
    </Modal>
  </div>;
}

function Prices() {
  const {today} = useVenueClock();
  const { catalog: branches, branchId, chooseBranch } = useBranchScope();
  const types = useList<CourtType>(typesPath);
  const branch = branches.data?.find(row => row.branchId === branchId);
  const path = branch ? adminBranch(branch.branchId) + '/prices' : null;
  const prices = useList<Price>(path);
  const readiness = useJson<PricingReadiness>(branch ? adminBranch(branch.branchId) + '/pricing-readiness' : null);
  const [editor, setEditor] = useState<{id?: string; rule: PriceRule} | null>(null);
  const [previewId, setPreviewId] = useState('');
  const [limited, setLimited] = useState(false);
  const [samePrice, setSamePrice] = useState(false);
  const [weekendPrice, setWeekendPrice] = useState('');
  const [emptyAmounts, setEmptyAmounts] = useState(false);
  const save = useWrite();
  const options = typeOptions(types.data ?? []);
  const previewBranch = branches.data?.find(row => row.branchId === previewId);
  const editing = Boolean(editor?.id);
  const original = prices.data?.find(row => row.priceId === editor?.id)?.rule;
  const rule = editor?.rule;
  const minUntil = rule && rule.effectiveFrom > today ? rule.effectiveFrom : today;
  const priceError = !rule ? '' : rule.startTime >= rule.endTime ? 'Giờ kết thúc phải sau giờ bắt đầu.'
    : rule.effectiveFrom < today && rule.effectiveFrom !== original?.effectiveFrom ? 'Chọn ngày bắt đầu từ hôm nay.'
    : limited && (!rule.effectiveUntil || rule.effectiveUntil < rule.effectiveFrom ||
      (rule.effectiveUntil < today && rule.effectiveUntil !== original?.effectiveUntil))
      ? 'Kiểm tra lại ngày kết thúc hiệu lực.' : '';
  const activeGroups = !editor ? [] : editing ? [editor.rule.dayGroup] : samePrice
    ? ['weekday', 'weekend'] as const
    : [editor.rule.blockPrice.trim() && 'weekday', weekendPrice.trim() && 'weekend'].filter(
      (group): group is PriceRule['dayGroup'] => Boolean(group));
  const outsideHours = branch && editor && isOutsideOperatingHours(branch, {
    ...editor.rule, effectiveUntil: limited ? editor.rule.effectiveUntil : null,
  }, activeGroups, localDate());
  function edit(rule: Partial<PriceRule>) {
    if (editor) setEditor({...editor, rule: {...editor.rule, ...rule}});
    if (rule.blockPrice !== undefined) setEmptyAmounts(false);
  }
  return <div className="space-y-6">
    <Heading title="Cấu hình Biểu giá Sân">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={!branch} onClick={() => setPreviewId(branch?.branchId ?? '')}>Thử biểu giá</Button>
        <Button variant="primary" disabled={!path || !options.length} leftIcon={<Plus size={16}/>}
          onClick={() => {save.reset(); setLimited(false); setSamePrice(false); setWeekendPrice(''); setEmptyAmounts(false);
            setEditor({rule:{courtTypeId:options[0].value, dayGroup:'weekday',
              startTime:'08:00',endTime:'09:00',effectiveFrom:localDate(),blockPrice:''}});}}>Thêm quy tắc giá</Button>
      </div>
    </Heading>
    <Notice error={types.error} retry={types.refresh}/>
    <DataPanel {...branches} empty={!branches.data?.length}>
      <BranchSelect branches={branches.data ?? []} value={branchId} onChange={chooseBranch}/>
      {branch && <PriceReadiness {...readiness}/>}
      <DataPanel {...prices} empty={!prices.data?.length}>
        <Table headings={['Loại sân','Khung giờ','Hiệu lực','Giá / 30 phút','Thao tác']}>
          {prices.data?.map(({priceId, rule}) => <tr key={priceId}>
            <Cell>{options.find(t => t.value === rule.courtTypeId)?.label ?? rule.courtTypeId}</Cell>
            <Cell>{groups.find(g => g.value === rule.dayGroup)?.label} · {rule.startTime}–{rule.endTime}</Cell>
            <Cell>{venueDate(rule.effectiveFrom)} – {rule.effectiveUntil ? venueDate(rule.effectiveUntil) : 'Không giới hạn'}</Cell>
            <Cell>{vnd(rule.blockPrice)}</Cell>
            <Cell><Button variant="secondary" onClick={() => {
              save.reset();
              setLimited(Boolean(rule.effectiveUntil));
              setEmptyAmounts(false);
              setEditor({id:priceId, rule:{...rule, blockPrice:formatMoneyDraft(rule.blockPrice)}});
            }}>Chỉnh sửa</Button></Cell>
          </tr>)}
        </Table>
      </DataPanel>
    </DataPanel>
    <Modal open={!!previewBranch} title="Thử biểu giá" description={previewBranch?.name} size="xl" height="tall"
      onClose={() => setPreviewId('')}
      footer={<Button variant="secondary" onClick={() => setPreviewId('')}>Đóng</Button>}>
      {previewBranch && <QuoteForm key={previewBranch.branchId} branchId={previewBranch.branchId}
        branchName={previewBranch.name} preview/>}
    </Modal>
    <Modal open={!!editor} title={editor?.id ? 'Chỉnh sửa biểu giá' : 'Thêm quy tắc giá'} size="lg"
      onClose={() => {if (!save.pending) setEditor(null);}}
      footer={<><Button variant="secondary" disabled={save.pending} onClick={() => setEditor(null)}>Hủy</Button>
        <Button variant="primary" form="price-editor" type="submit" disabled={!!priceError} loading={save.pending}>Lưu quy tắc giá</Button></>}>
      {editor && branch && path && <form id="price-editor" className="space-y-4" onSubmit={submit(() => {
        if (priceError) return;
        const rule = {...editor.rule, effectiveUntil: limited ? editor.rule.effectiveUntil : null};
        const amount = parseMoneyDraft(rule.blockPrice, false).amount;
        const weekend = samePrice ? amount : parseMoneyDraft(weekendPrice, false).amount;
        if (editing && !amount) return;
        if (!editing && !amount && !weekend) { setEmptyAmounts(true); return; }
        if (!editing && (rule.blockPrice.trim() && !amount || !samePrice && weekendPrice.trim() && !weekend)) return;
        const {courtTypeId, startTime, endTime, effectiveFrom, effectiveUntil} = rule;
        void save.write(() => editor.id ? api(path + '/' + editor.id, 'PUT', {...rule, blockPrice:amount})
          : api(path + '/weekly', 'POST', {courtTypeId, startTime, endTime, effectiveFrom, effectiveUntil,
            weekdayPrice:amount ?? null, weekendPrice:weekend ?? null}), () => {
          setEditor(null);
          prices.refresh();
          readiness.refresh();
        });
      })}>
        {!editing && <BranchSelect branches={branches.data ?? []} value={branch.branchId} onChange={chooseBranch}/>}
        <SelectInput label="Loại sân" options={options} value={editor.rule.courtTypeId} onChange={e => edit({courtTypeId:e.target.value})}/>
        {editing && <SelectInput label="Nhóm ngày" options={groups} value={editor.rule.dayGroup}
          onChange={e => edit({dayGroup:e.target.value as PriceRule['dayGroup']})}/>}
        <VenueTimeInput label="Bắt đầu" halfHour value={editor.rule.startTime} onChange={startTime => edit({startTime})}/>
        <VenueTimeInput label="Kết thúc" halfHour value={editor.rule.endTime} onChange={endTime => edit({endTime})}/>
        <VenueDateInput label="Từ ngày" min={today} original={original?.effectiveFrom} value={editor.rule.effectiveFrom}
          hint="Biểu giá mới mặc định có hiệu lực từ hôm nay." onChange={effectiveFrom => edit({effectiveFrom})}/>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={limited} onChange={event => setLimited(event.target.checked)}/>
          Giới hạn ngày kết thúc hiệu lực
        </label>
        {limited ? <VenueDateInput label="Đến ngày" min={minUntil} original={original?.effectiveUntil}
          value={editor.rule.effectiveUntil ?? ''} hint="Biểu giá áp dụng đến hết ngày này."
          onChange={effectiveUntil => edit({effectiveUntil})}/>
          : <p className="text-sm text-ink-secondary">Biểu giá có hiệu lực không giới hạn kể từ ngày bắt đầu.</p>}
        {!editing && <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={samePrice} onChange={event => {setSamePrice(event.target.checked); setEmptyAmounts(false);}}/>
          Dùng cùng một mức giá cả tuần
        </label>}
        <MoneyInput label={editing ? 'Giá mỗi 30 phút (VND)' : samePrice ? 'Giá cả tuần / 30 phút (VND)' : 'Giá ngày thường / 30 phút (VND)'}
          required={editing || samePrice} value={editor.rule.blockPrice} allowZero={false}
          onChange={blockPrice => edit({blockPrice})}/>
        {!editing && !samePrice && <>
          <MoneyInput label="Giá cuối tuần / 30 phút (VND)" value={weekendPrice} required={false} allowZero={false}
            onChange={value => {setWeekendPrice(value); setEmptyAmounts(false);}}/>
          <p className="text-xs text-ink-secondary">Để trống nhóm ngày chưa muốn áp dụng.</p>
        </>}
        {priceError && <p role="alert" className="text-sm text-state-danger">{priceError}</p>}
        {emptyAmounts && <p role="alert" className="text-sm text-state-danger">Nhập giá cho ít nhất một nhóm ngày.</p>}
        {outsideHours && <InlineBanner tone="warning" title="Khung giá nằm ngoài giờ hoạt động"
          description="Vẫn có thể lưu để chuẩn bị thay đổi giờ mở cửa. Khách chỉ đặt được trong giờ hoạt động hiện hành."/>}
        <Notice error={save.error} role="admin"/>
      </form>}
    </Modal>
  </div>;
}

function Services({role}: {role: 'admin' | 'staff'}) {
  const { catalog: branches, branchOptions, branchId, chooseBranch } = useBranchScope();
  const isStaff = role === 'staff';
  const services = useList<Service>(isStaff ? null : servicesPath);
  const [tab, setTab] = useState(isStaff ? 'by_branch' : 'catalog');
  const path = branchId
    ? (isStaff ? opsBranch(branchId) : adminBranch(branchId)) + '/service-offerings'
    : null;
  const offerings = useList<Offering>(tab === 'by_branch' ? path : null);
  const [editor, setEditor] = useState<Partial<Service> | null>(null);
  const save = useWrite();
  const rows: Service[] = isStaff
    ? (offerings.data ?? []).map(offer => ({
      serviceId: offer.serviceId,
      name: offer.serviceName || `Dịch vụ #${offer.serviceId}`,
      kind: offer.serviceKind || 'sale',
      unitLabel: offer.unitLabel || '',
    }))
    : services.data ?? [];
  const tabs = isStaff
    ? [{id:'by_branch',label:'Dịch vụ chi nhánh'}]
    : [{id:'catalog',label:'Danh mục gốc toàn chuỗi'}, {id:'by_branch',label:'Cấu hình giá theo chi nhánh'}];
  return <div className="space-y-6">
    <Heading title="Danh mục Dịch vụ Phụ trợ">
      {!isStaff && tab === 'catalog' && <Button variant="primary" leftIcon={<Plus size={16}/>}
        onClick={() => {save.reset(); setEditor({name:'',kind:'sale',unitLabel:''});}}>Thêm dịch vụ</Button>}
    </Heading>
    <Tabs tabs={tabs}
      activeId={tab} onChange={setTab}/>
    {!isStaff && tab === 'catalog' ? <DataPanel {...services} empty={!services.data?.length}>
      <Table headings={['Tên dịch vụ','Nhóm hình thức','Đơn vị tính','Thao tác']}>
        {services.data?.map(item => <tr key={item.serviceId}><Cell>{item.name}</Cell>
          <Cell>{serviceKinds.find(k => k.value === item.kind)?.label}</Cell><Cell>{item.unitLabel}</Cell>
          <Cell><Button variant="secondary" onClick={() => {save.reset();setEditor(item);}}>Chỉnh sửa</Button></Cell>
        </tr>)}
      </Table>
    </DataPanel> : <DataPanel {...branches} empty={!branchId}>
        <BranchSelect branches={isStaff ? branchOptions : branches.data ?? []} value={branchId} onChange={chooseBranch}/>
        <DataPanel {...offerings}>
          {path && <div className="card-surface divide-y divide-line">
            {rows.map(service => <OfferingForm key={path + service.serviceId} path={path} branchId={branchId}
              service={service} offer={offerings.data?.find(row => row.serviceId === service.serviceId)}
              canEditPrice={!isStaff} refresh={offerings.refresh}/>)}
          </div>}
        </DataPanel>
      </DataPanel>}
    {!isStaff && <Modal open={!!editor} title={editor?.serviceId ? 'Chỉnh sửa dịch vụ' : 'Thêm dịch vụ'}
      onClose={() => {if (!save.pending) setEditor(null);}}
      footer={<><Button variant="secondary" disabled={save.pending} onClick={() => setEditor(null)}>Hủy</Button>
        <Button variant="primary" type="submit" form="service-editor" loading={save.pending}>Lưu dịch vụ</Button></>}>
      {editor && <form id="service-editor" className="space-y-4" onSubmit={submit(() => {
        const {serviceId,name,kind,unitLabel} = editor;
        void save.write(() => api(servicesPath + (serviceId ? '/' + serviceId : ''),
          serviceId ? 'PUT' : 'POST', {name,kind,unitLabel}), () => {setEditor(null);services.refresh();});
      })}>
        <TextInput label="Tên dịch vụ" value={editor.name} required maxLength={160} onChange={e => setEditor({...editor,name:e.target.value})}/>
        <SelectInput label="Hình thức" options={serviceKinds} value={editor.kind}
          onChange={e => setEditor({...editor,kind:e.target.value as Service['kind']})}/>
        <TextInput label="Đơn vị tính" value={editor.unitLabel} required maxLength={160}
          onChange={e => setEditor({...editor,unitLabel:e.target.value})}/>
        <Notice error={save.error}/>
      </form>}
    </Modal>}
  </div>;
}

function OfferingForm({path, branchId, service, offer, canEditPrice, refresh}: {
  path:string; branchId:string; service:Service; offer?:Offering; canEditPrice:boolean; refresh:()=>void;
}) {
  const [unitPrice, setUnitPrice] = useState(() => formatMoneyDraft(offer?.unitPrice ?? ''));
  const [state, setState] = useState<Offering['availabilityStatus']>(offer?.availabilityStatus ?? 'unavailable');
  const write = useWrite();
  const inputRef = useRef<HTMLInputElement>(null);
  const [imageSaving, setImageSaving] = useState(false);
  const [imageError, setImageError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);
  const imagePath = `${opsBranch(branchId)}/services/${encodeURIComponent(offer?.offeringId || '')}/image`;
  const uploadImage = async (file?: File) => {
    setImageError('');
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    const expectedMime = extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg'
      : extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : '';
    if (!expectedMime || file.type !== expectedMime) {
      setImageError('Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP đúng định dạng.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setImageError('Ảnh không được vượt quá 2 MB.');
      return;
    }
    const preview = URL.createObjectURL(file);
    setPreviewUrl(preview);
    setImageSaving(true);
    try {
      const body = new FormData();
      body.append('file', file);
      await api<{imageUrl: string}>(imagePath, 'POST', body);
      refresh();
    } catch (error) {
      setImageError(apiMessage(error));
      setPreviewUrl('');
    } finally {
      setImageSaving(false);
    }
  };
  const resetImage = async () => {
    setImageError('');
    setImageSaving(true);
    try {
      await api<void>(imagePath, 'DELETE');
      setPreviewUrl('');
      refresh();
    } catch (error) {
      setImageError(apiMessage(error));
    } finally {
      setImageSaving(false);
    }
  };
  return <form className="p-5 space-y-3" onSubmit={submit(() => {
    if (!canEditPrice) return;
    const {amount} = parseMoneyDraft(unitPrice, true);
    if (!amount) return;
    void write.write(() => api(path, 'POST', {serviceId:service.serviceId, unitPrice:amount, availabilityStatus:state}), refresh);
  })}>
    <div className="flex flex-wrap items-center gap-3">
      <img src={previewUrl || getServiceImage(service.name, service.kind, offer?.imageUrl)} alt=""
        className="h-16 w-16 rounded-lg border border-line bg-white object-contain p-1"/>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">{service.name}</h2>
        <p className="text-sm text-ink-secondary">{serviceKinds.find(kind => kind.value === service.kind)?.label} · {service.unitLabel}</p>
      </div>
      {offer && <>
        <input ref={inputRef} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="hidden" onChange={event => {
            void uploadImage(event.target.files?.[0]);
            event.currentTarget.value = '';
          }}/>
        <Button type="button" variant="secondary" disabled={imageSaving} onClick={() => inputRef.current?.click()}>
          {imageSaving ? 'Đang tải…' : 'Đổi ảnh'}
        </Button>
        {offer.imageUrl && <Button type="button" variant="ghost" disabled={imageSaving} onClick={() => void resetImage()}>
          Đặt lại ảnh mặc định
        </Button>}
      </>}
    </div>
    {canEditPrice && <div className="flex flex-wrap gap-3 items-end">
      <MoneyInput label={`Giá / ${service.unitLabel} (VND)`} value={unitPrice} allowZero onChange={setUnitPrice}/>
      <SelectInput label="Khả dụng" options={offeringStates} value={state}
        onChange={e => setState(e.target.value as Offering['availabilityStatus'])}/>
      <Button variant="primary" type="submit" loading={write.pending}>Lưu giá chi nhánh</Button>
    </div>}
    {imageError && <InlineBanner tone="danger" title="Không thể cập nhật ảnh" description={imageError}/>}
    <Notice error={write.error}/>
  </form>;
}
