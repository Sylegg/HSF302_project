import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api, adminBranch, localDate, vnd } from '../../api/tv2';
import type { Active, Branch, Court, CourtType, Hour, Offering, Price, PriceRule, Service } from '../../api/tv2';
import { Button, SelectInput, Tabs, TextInput } from '../../components/ui/Primitives';
import { Drawer, Modal } from '../../components/ui/Overlays';
import { Access, activeOptions, BranchSelect, Cell, DataPanel, Heading, Notice, Table,
  submit, useList, useWrite } from './Shared';
import { QuoteForm } from './Operations';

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

export const AdminBranchesPage = () => <Access roles={[...admin]}>{() => <Branches />}</Access>;
export const AdminCourtsPage = () => <Access roles={[...admin]}>{() => <Courts />}</Access>;
export const AdminPricesPage = () => <Access roles={[...admin]}>{() => <Prices />}</Access>;
export const AdminServicesPage = () => <Access roles={[...admin]}>{() => <Services />}</Access>;

function Branches() {
  const query = useList<Branch>(branchesPath);
  const branches = query.data ?? [];
  const [tab, setTab] = useState('list');
  const [selected, setSelected] = useState('');
  const branch = branches.find(row => row.branchId === selected) ?? branches[0];
  const [editor, setEditor] = useState<{id?: string; name: string; operatingStatus: Active} | null>(null);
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
          <Cell><Button variant="secondary" onClick={() => {
            save.reset(); setEditor({ id: row.branchId, name: row.name, operatingStatus: row.operatingStatus });
          }}>Chỉnh sửa</Button></Cell>
        </tr>)}
      </Table> : branch && <div className="space-y-4">
        <BranchSelect branches={branches} value={branch.branchId} onChange={setSelected} />
        <Hours key={branch.branchId} branch={branch} onSaved={query.refresh} />
      </div>}
    </DataPanel>
    <Drawer open={!!editor} title={editor?.id ? 'Chỉnh sửa chi nhánh' : 'Thêm chi nhánh mới'}
      onClose={() => { if (!save.pending) setEditor(null); }}
      footer={<Button variant="primary" form="branch-editor" type="submit" loading={save.pending}>Lưu chi nhánh</Button>}>
      {editor && <form id="branch-editor" className="space-y-4" onSubmit={submit(() => {
        const {id, ...payload} = editor;
        void save.write(() => api(id ? adminBranch(id) : branchesPath, id ? 'PUT' : 'POST', payload),
          () => { setEditor(null); query.refresh(); });
      })}>
        <TextInput label="Tên chi nhánh" required maxLength={160} value={editor.name}
          onChange={event => setEditor({...editor, name: event.target.value})}/>
        <SelectInput label="Trạng thái" options={activeOptions} value={editor.operatingStatus}
          onChange={event => setEditor({...editor, operatingStatus: event.target.value as Active})}/>
        <Notice error={save.error}/>
      </form>}
    </Drawer>
  </div>;
}

function Hours({branch, onSaved}: {branch: Branch; onSaved: () => void}) {
  const [hours, setHours] = useState(branch.slots);
  const write = useWrite();
  function update(index: number, change: Partial<Hour>) {
    setHours(current => current.map((row, i) => i === index ? {...row, ...change} : row));
  }
  return <form className="card-surface p-5 space-y-4" onSubmit={submit(() =>
    void write.write(() => api(adminBranch(branch.branchId) + '/hours', 'PUT', {slots: hours}), onSaved))}>
    {days.map((day, index) => <section key={day} className="border-b border-line pb-3 space-y-2">
      <div className="flex justify-between items-center">
        <h2 className="font-semibold text-sm">{day}</h2>
        <Button type="button" variant="secondary" onClick={() => setHours(current =>
          [...current, {isoWeekday: index + 1, openTime: '07:00', closeTime: '22:00'}])}>Thêm khung giờ</Button>
      </div>
      {hours.map((row, i) => row.isoWeekday !== index + 1 ? null :
        <div key={i} className="flex flex-wrap items-end gap-2">
          <TextInput label="Mở cửa" type="time" required value={row.openTime}
            onChange={event => update(i, {openTime: event.target.value})}/>
          <TextInput label="Đóng cửa" type="time" required value={row.closeTime}
            onChange={event => update(i, {closeTime: event.target.value})}/>
          <Button type="button" variant="secondary" onClick={() => setHours(xs => xs.filter((_, n) => n !== i))}>
            Bỏ khung
          </Button>
        </div>)}
    </section>)}
    <Notice error={write.error}/>
    <Button type="submit" variant="primary" loading={write.pending}>Lưu giờ hoạt động</Button>
  </form>;
}

function Courts() {
  const branches = useList<Branch>(branchesPath);
  const types = useList<CourtType>(typesPath);
  const [tab, setTab] = useState('courts');
  const [chosen, setChosen] = useState('');
  const branch = branches.data?.find(row => row.branchId === chosen) ?? branches.data?.[0];
  const path = branch ? adminBranch(branch.branchId) + '/courts' : null;
  const courts = useList<Court>(path);
  const [court, setCourt] = useState<Partial<Court> | null>(null);
  const [type, setType] = useState<Partial<CourtType> | null>(null);
  const save = useWrite();
  const options = typeOptions(types.data ?? []);
  return <div className="space-y-6">
    <Heading title="Quản lý Loại sân & Danh sách sân">
      {tab === 'courts' ? <Button variant="primary" disabled={!path || !options.length} leftIcon={<Plus size={16}/>}
        onClick={() => {save.reset(); setCourt({courtTypeId: options[0]?.value, courtCode: '', courtStatus: 'active'});}}>
        Thêm sân mới
      </Button> : <Button variant="primary" leftIcon={<Plus size={16}/>}
        onClick={() => {save.reset(); setType({name:'', description:''});}}>Thêm Loại sân mới</Button>}
    </Heading>
    <Tabs tabs={[{id:'courts',label:'Danh sách sân'}, {id:'types',label:'Loại sân'}]} activeId={tab} onChange={setTab}/>
    <Notice error={types.error} retry={types.refresh}/>
    {tab === 'courts' ? <DataPanel {...branches} empty={!branch}>
      {branch && <BranchSelect branches={branches.data ?? []} value={branch.branchId} onChange={setChosen}/>}
      <DataPanel {...courts} empty={!courts.data?.length}>
        <Table headings={['Mã sân','Loại sân','Trạng thái','Thao tác']}>
          {courts.data?.map(row => <tr key={row.courtId}>
            <Cell>{row.courtCode}</Cell><Cell>{options.find(t => t.value === row.courtTypeId)?.label ?? row.courtTypeId}</Cell>
            <Cell>{stateLabel(row.courtStatus)}</Cell>
            <Cell><Button variant="secondary" onClick={() => {save.reset(); setCourt(row);}}>Chỉnh sửa</Button></Cell>
          </tr>)}
        </Table>
      </DataPanel>
    </DataPanel> : <DataPanel {...types} empty={!types.data?.length}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{types.data?.map(row =>
        <div className="card-surface p-5 space-y-3" key={row.courtTypeId}>
          <h2 className="font-semibold">{row.name}</h2><p className="text-sm text-ink-secondary">{row.description}</p>
          <Button variant="secondary" onClick={() => {save.reset(); setType(row);}}>Chỉnh sửa Loại sân</Button>
        </div>)}</div>
    </DataPanel>}
    <Drawer open={!!court} title={court?.courtId ? 'Chỉnh sửa sân' : 'Thêm sân mới'}
      onClose={() => {if (!save.pending) setCourt(null);}}
      footer={<Button variant="primary" type="submit" form="court-editor" loading={save.pending}>Lưu thông tin sân</Button>}>
      {court && path && <form id="court-editor" className="space-y-4" onSubmit={submit(() => {
        const {courtId, courtTypeId, courtCode, courtStatus} = court;
        void save.write(() => api(path + (courtId ? '/' + courtId : ''), courtId ? 'PUT' : 'POST',
          {courtTypeId, courtCode, courtStatus}), () => {setCourt(null); courts.refresh();});
      })}>
        <TextInput label="Mã sân" value={court.courtCode} required maxLength={64}
          onChange={e => setCourt({...court, courtCode:e.target.value})}/>
        <SelectInput label="Loại sân" options={options} value={court.courtTypeId} required
          onChange={e => setCourt({...court, courtTypeId:e.target.value})}/>
        <SelectInput label="Trạng thái" options={activeOptions} value={court.courtStatus}
          onChange={e => setCourt({...court, courtStatus:e.target.value as Active})}/>
        <Notice error={save.error}/>
      </form>}
    </Drawer>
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
  const branches = useList<Branch>(branchesPath);
  const types = useList<CourtType>(typesPath);
  const [chosen, setChosen] = useState('');
  const branch = branches.data?.find(row => row.branchId === chosen) ?? branches.data?.[0];
  const path = branch ? adminBranch(branch.branchId) + '/prices' : null;
  const prices = useList<Price>(path);
  const [editor, setEditor] = useState<{id?: string; rule: PriceRule} | null>(null);
  const save = useWrite();
  const options = typeOptions(types.data ?? []);
  function edit(rule: Partial<PriceRule>) {
    if (editor) setEditor({...editor, rule: {...editor.rule, ...rule}});
  }
  return <div className="space-y-6">
    <Heading title="Cấu hình Biểu giá Sân">
      <Button variant="primary" disabled={!path || !options.length} leftIcon={<Plus size={16}/>}
        onClick={() => {save.reset(); setEditor({rule:{courtTypeId:options[0].value, dayGroup:'weekday',
          startTime:'08:00',endTime:'09:00',effectiveFrom:localDate(),blockPrice:''}});}}>Thêm quy tắc giá</Button>
    </Heading>
    <Notice error={types.error} retry={types.refresh}/>
    <DataPanel {...branches} empty={!branch}>
      {branch && <BranchSelect branches={branches.data ?? []} value={branch.branchId} onChange={setChosen}/>}
      <DataPanel {...prices} empty={!prices.data?.length}>
        <Table headings={['Loại sân','Khung giờ','Hiệu lực','Giá / 30 phút','Thao tác']}>
          {prices.data?.map(({priceId, rule}) => <tr key={priceId}>
            <Cell>{options.find(t => t.value === rule.courtTypeId)?.label ?? rule.courtTypeId}</Cell>
            <Cell>{groups.find(g => g.value === rule.dayGroup)?.label} · {rule.startTime}–{rule.endTime}</Cell>
            <Cell>{rule.effectiveFrom} – {rule.effectiveUntil ?? 'Không giới hạn'}</Cell><Cell>{vnd(rule.blockPrice)}</Cell>
            <Cell><Button variant="secondary" onClick={() => {save.reset(); setEditor({id:priceId, rule});}}>Chỉnh sửa</Button></Cell>
          </tr>)}
        </Table>
      </DataPanel>
      {branch && <QuoteForm key={branch.branchId} branchId={branch.branchId} />}
    </DataPanel>
    <Drawer open={!!editor} title={editor?.id ? 'Chỉnh sửa biểu giá' : 'Thêm quy tắc giá'}
      onClose={() => {if (!save.pending) setEditor(null);}}
      footer={<Button variant="primary" form="price-editor" type="submit" loading={save.pending}>Lưu quy tắc giá</Button>}>
      {editor && path && <form id="price-editor" className="space-y-4" onSubmit={submit(() =>
        void save.write(() => api(path + (editor.id ? '/' + editor.id : ''), editor.id ? 'PUT' : 'POST',
          {...editor.rule, effectiveUntil: editor.rule.effectiveUntil || null}),
        () => {setEditor(null); prices.refresh();}))}>
        <SelectInput label="Loại sân" options={options} value={editor.rule.courtTypeId} onChange={e => edit({courtTypeId:e.target.value})}/>
        <SelectInput label="Nhóm ngày" options={groups} value={editor.rule.dayGroup}
          onChange={e => edit({dayGroup:e.target.value as PriceRule['dayGroup']})}/>
        <TextInput label="Bắt đầu" type="time" value={editor.rule.startTime} required onChange={e => edit({startTime:e.target.value})}/>
        <TextInput label="Kết thúc" type="time" value={editor.rule.endTime} required onChange={e => edit({endTime:e.target.value})}/>
        <TextInput label="Từ ngày" type="date" value={editor.rule.effectiveFrom} required onChange={e => edit({effectiveFrom:e.target.value})}/>
        <TextInput label="Đến ngày" type="date" value={editor.rule.effectiveUntil ?? ''} onChange={e => edit({effectiveUntil:e.target.value})}/>
        <TextInput label="Giá mỗi block 30 phút (VND)" inputMode="decimal" value={editor.rule.blockPrice} required
          onChange={e => edit({blockPrice:e.target.value})}/>
        <Notice error={save.error}/>
      </form>}
    </Drawer>
  </div>;
}

function Services() {
  const branches = useList<Branch>(branchesPath);
  const services = useList<Service>(servicesPath);
  const [tab, setTab] = useState('catalog');
  const [chosen, setChosen] = useState('');
  const branch = branches.data?.find(row => row.branchId === chosen) ?? branches.data?.[0];
  const path = branch ? adminBranch(branch.branchId) + '/service-offerings' : null;
  const offerings = useList<Offering>(tab === 'by_branch' ? path : null);
  const [editor, setEditor] = useState<Partial<Service> | null>(null);
  const save = useWrite();
  return <div className="space-y-6">
    <Heading title="Danh mục Dịch vụ Phụ trợ">
      {tab === 'catalog' && <Button variant="primary" leftIcon={<Plus size={16}/>}
        onClick={() => {save.reset(); setEditor({name:'',kind:'sale',unitLabel:''});}}>Thêm dịch vụ</Button>}
    </Heading>
    <Tabs tabs={[{id:'catalog',label:'Danh mục gốc toàn chuỗi'}, {id:'by_branch',label:'Cấu hình giá theo chi nhánh'}]}
      activeId={tab} onChange={setTab}/>
    <DataPanel {...services} empty={!services.data?.length}>
      {tab === 'catalog' ? <Table headings={['Tên dịch vụ','Nhóm hình thức','Đơn vị tính','Thao tác']}>
        {services.data?.map(item => <tr key={item.serviceId}><Cell>{item.name}</Cell>
          <Cell>{serviceKinds.find(k => k.value === item.kind)?.label}</Cell><Cell>{item.unitLabel}</Cell>
          <Cell><Button variant="secondary" onClick={() => {save.reset();setEditor(item);}}>Chỉnh sửa</Button></Cell>
        </tr>)}
      </Table> : <DataPanel {...branches} empty={!branch}>
        {branch && <BranchSelect branches={branches.data ?? []} value={branch.branchId} onChange={setChosen}/>}
        <DataPanel {...offerings}>
          {path && <div className="card-surface divide-y divide-line">
            {services.data?.map(service => <OfferingForm key={path + service.serviceId} path={path} service={service}
              offer={offerings.data?.find(row => row.serviceId === service.serviceId)} refresh={offerings.refresh}/>)}
          </div>}
        </DataPanel>
      </DataPanel>}
    </DataPanel>
    <Drawer open={!!editor} title={editor?.serviceId ? 'Chỉnh sửa dịch vụ' : 'Thêm dịch vụ'}
      onClose={() => {if (!save.pending) setEditor(null);}}
      footer={<Button variant="primary" type="submit" form="service-editor" loading={save.pending}>Lưu dịch vụ</Button>}>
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
    </Drawer>
  </div>;
}

function OfferingForm({path, service, offer, refresh}: {path:string; service:Service; offer?:Offering; refresh:()=>void}) {
  const [unitPrice, setUnitPrice] = useState(offer?.unitPrice ?? '');
  const [state, setState] = useState<Offering['availabilityStatus']>(offer?.availabilityStatus ?? 'unavailable');
  const write = useWrite();
  return <form className="p-5 space-y-2" onSubmit={submit(() =>
    void write.write(() => api(path, 'POST', {serviceId:service.serviceId, unitPrice, availabilityStatus:state}), refresh))}>
    <h2 className="font-semibold">{service.name}</h2>
    <div className="flex flex-wrap gap-3 items-end">
      <TextInput label={`Giá / ${service.unitLabel} (VND)`} inputMode="decimal" value={unitPrice} required
        onChange={e => setUnitPrice(e.target.value)}/>
      <SelectInput label="Khả dụng" options={offeringStates} value={state}
        onChange={e => setState(e.target.value as Offering['availabilityStatus'])}/>
      <Button variant="primary" type="submit" loading={write.pending}>Lưu giá chi nhánh</Button>
    </div>
    <Notice error={write.error}/>
  </form>;
}
