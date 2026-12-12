import { useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { adminBranch, api, opsBranch, type Account, type BranchOption, type Hour } from '../api/tv2';
import { Button, SelectInput, TextInput } from '../components/ui/Primitives';
import { Access, DataPanel, Notice, useList, useWrite } from './tv2/Shared';
import { Pagination, usePagination } from '../components/domain/Pagination';
import { useApp } from '../context/AppContext';

type Profile = { coachId: string; name: string; coachStatus: 'active' | 'inactive'; hourlyPrice: string; slots: Hour[] };
const weekdays = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'];

/** Mở trang hồ sơ hoặc lịch HLV theo vai trò của phiên hiện tại. */
export function LiveCoachesPage() {
  const admin = useLocation().pathname.startsWith('/admin/');
  return <Access roles={admin ? ['admin'] : ['admin', 'staff']}>
    {account => <Coaches account={account} admin={admin} />}
  </Access>;
}

/** Điều phối chọn chi nhánh, đọc hồ sơ và cập nhật lịch. */
function Coaches({ account, admin }: { account: Account; admin: boolean }) {
  const branches = useList<BranchOption>(account.role === 'admin' ? '/admin/branches' : null);
  const [choice, setChoice] = useState('');
  const branch = account.role === 'staff' ? account.staffBranchId ?? '' : choice || branches.data?.[0]?.branchId || '';
  const profilePath = branch ? (admin ? adminBranch(branch) : opsBranch(branch)) + '/coaches' : null;
  const profiles = useList<Profile>(profilePath);
  const [selection, setSelection] = useState('');
  const { items, controls } = usePagination(profiles.data ?? []);
  const { addToast } = useApp();

  const save = useWrite();
  const [adding, setAdding] = useState(false);
  const [savedCoachId, setSavedCoachId] = useState('');
  const coach = profiles.data?.find(row => row.coachId === savedCoachId) ?? items.find(row => row.coachId === selection) ?? items[0];
  const visibleCoaches = coach && !items.some(row => row.coachId === coach.coachId) ? [coach, ...items] : items;

  /** Lưu hồ sơ tạo mới hoặc cập nhật và tải lại danh sách. */
  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profilePath) return;
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    void save.write(async () => {
      const result = await api<Profile>(adding ? profilePath : profilePath + '/' + coach?.coachId,
        adding ? 'POST' : 'PUT', payload);
      setSelection(result.coachId);
      setSavedCoachId(result.coachId);
    }, () => { addToast('Đã lưu hồ sơ huấn luyện viên.', 'success'); setAdding(false); profiles.refresh(); });
  }

  return <div className="min-w-0 space-y-5">
    <h1 className="text-2xl font-semibold">Huấn luyện viên</h1>
    {account.role === 'admin' && <DataPanel {...branches}>
      <SelectInput label="Chi nhánh" value={branch} onChange={event => {
        controls.onChange(0); setChoice(event.target.value); setSelection(''); setSavedCoachId(""); setAdding(false);
      }} options={(branches.data ?? []).map(item => ({ value: item.branchId, label: item.name }))} />
    </DataPanel>}
    <Notice error={save.error} />
    <DataPanel {...profiles}>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {!!profiles.data?.length && <SelectInput label="HLV" value={coach?.coachId ?? ''}
          onChange={event => { setSelection(event.target.value); setSavedCoachId(""); setAdding(false); }}
          options={visibleCoaches.map(row => ({ value: row.coachId, label: row.name }))} />}
        {admin && branch && <Button variant="secondary" onClick={() => setAdding(true)}>Thêm HLV</Button>}
        {!profiles.data?.length && !adding && <p>Chi nhánh chưa có hồ sơ HLV.</p>}
      </div>
      <Pagination {...controls} disabled={save.pending} onChange={next => { controls.onChange(next); setSelection(""); setSavedCoachId(""); setAdding(false); save.reset(); }} />
      {admin && (adding || coach) && <form key={adding ? 'new' : coach?.coachId} onSubmit={saveProfile}
        className="card-surface grid items-end gap-4 p-4 sm:grid-cols-3">
        <TextInput label="Tên HLV" name="name" defaultValue={adding ? '' : coach?.name} maxLength={160} required />
        <TextInput label="Giá giờ" name="hourlyPrice" type="number" min={0} step="0.0001"
          defaultValue={adding ? '' : coach?.hourlyPrice} required />
        <SelectInput label="Trạng thái" name="coachStatus" defaultValue={adding ? 'active' : coach?.coachStatus}
          options={[{ value: 'active', label: 'Hoạt động' }, { value: 'inactive', label: 'Ngừng hoạt động' }]} />
        <Button type="submit" loading={save.pending}>Lưu hồ sơ</Button>
        {adding && <Button type="button" variant="secondary" onClick={() => setAdding(false)}>Hủy</Button>}
      </form>}
      {!adding && coach && <Availability key={branch + ':' + coach.coachId} coach={coach} branch={branch} refresh={profiles.refresh} />}
    </DataPanel>
  </div>;
}

/** Sửa và lưu danh sách khung khả dụng theo tuần. */
function Availability({ coach, branch, refresh }: { coach: Profile; branch: string; refresh: () => void }) {
  const [slots, setSlots] = useState(coach.slots);
  const { addToast } = useApp();
  const save = useWrite();

  /** Thay một khung giờ trong biểu mẫu trước khi lưu. */
  function update(index: number, slot: Hour) {
    setSlots(previous => previous.map((existing, current) => current === index ? slot : existing));
  }

  /** Ghi toàn bộ khung khả dụng đã chỉnh sửa lên REST. */
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save.write(() => api(opsBranch(branch) + '/coaches/' + coach.coachId + '/availability', 'PUT', { slots }), () => { addToast('Đã lưu lịch khả dụng.', 'success'); refresh(); });
  }

  return <form onSubmit={submit} className="card-surface space-y-3 p-4">
    <h2 className="font-semibold">Lịch khả dụng của {coach.name}</h2>
    {slots.length === 0 && <p className="text-sm text-ink-secondary">Chưa cấu hình giờ khả dụng.</p>}
    {slots.map((slot, index) => <div key={index} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <SelectInput label="Ngày" value={String(slot.isoWeekday)} options={weekdays.map((label, day) => ({ label, value: String(day + 1) }))}
        onChange={event => update(index, { ...slot, isoWeekday: Number(event.target.value) })} />
      <TextInput label="Bắt đầu" type="time" value={slot.openTime} required onChange={event => update(index, { ...slot, openTime: event.target.value })} />
      <TextInput label="Kết thúc" type="time" value={slot.closeTime} required onChange={event => update(index, { ...slot, closeTime: event.target.value })} />
      <Button type="button" variant="secondary" onClick={() => setSlots(previous => previous.filter((_, current) => current !== index))}>Bỏ khung</Button>
    </div>)}
    <Notice error={save.error} />
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="secondary" onClick={() => setSlots(previous => [...previous,
        { isoWeekday: 1, openTime: '08:00', closeTime: '12:00' }])}>Thêm khung</Button>
      <Button type="submit" loading={save.pending}>Lưu lịch</Button>
    </div>
  </form>;
}
