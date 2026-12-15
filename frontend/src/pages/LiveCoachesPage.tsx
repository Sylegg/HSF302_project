import { useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { adminBranch, api, opsBranch, type Hour } from '../api/tv2';
import { Button, SelectInput, TextInput } from '../components/ui/Primitives';
import { Access, DataPanel, OperationError, useList, useWrite } from './tv2/Shared';
import { Pagination, usePagination } from '../components/domain/Pagination';
import { useApp } from '../context/AppContext';
import { OperatorBranch } from './tv2/Operations';

type Profile = { coachId: string; name: string; coachStatus: 'active' | 'inactive'; hourlyPrice: string; slots: Hour[] };
const weekdays = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'];

/** Mở trang hồ sơ hoặc lịch HLV theo vai trò của phiên hiện tại. */
export function LiveCoachesPage() {
  const admin = useLocation().pathname.startsWith('/admin/');
  return <Access roles={admin ? ['admin'] : ['admin', 'staff']}>
    {account => <main className="space-y-5">
      <h1 className="text-2xl font-semibold">Huấn luyện viên</h1>
      <OperatorBranch account={account}>
        {branch => <Coaches key={branch} branch={branch} admin={admin} />}
      </OperatorBranch>
    </main>}
  </Access>;
}

/** Điều phối chọn chi nhánh, đọc hồ sơ và cập nhật lịch. */
function Coaches({ branch, admin }: { branch: string; admin: boolean }) {
  const profilePath = (admin ? adminBranch(branch) : opsBranch(branch)) + '/coaches';
  const profiles = useList<Profile>(profilePath);
  const [selection, setSelection] = useState('');
  const { items, controls } = usePagination(profiles.data ?? []);
  const { addToast } = useApp();

  const save = useWrite();
  const [profileIssues, setProfileIssues] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [savedCoachId, setSavedCoachId] = useState('');
  const coach = profiles.data?.find(row => row.coachId === savedCoachId) ?? items.find(row => row.coachId === selection) ?? items[0];
  const visibleCoaches = coach && !items.some(row => row.coachId === coach.coachId) ? [coach, ...items] : items;

  function clearProfileErrors() {
    save.reset();
    setProfileIssues([]);
  }

  /** Lưu hồ sơ tạo mới hoặc cập nhật và tải lại danh sách. */
  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    clearProfileErrors();
    const issues: string[] = [];
    if (!String(payload.name ?? '').trim()) issues.push('Nhập tên huấn luyện viên.');
    const price = event.currentTarget.elements.namedItem('hourlyPrice') as HTMLInputElement;
    if (price.validity.badInput || !price.value) issues.push('Nhập giá theo giờ bằng số.');
    else if (price.valueAsNumber < 0 || price.validity.stepMismatch) {
      issues.push('Giá theo giờ phải từ 0 đến 999.999.999.999.999,9999 và có tối đa 4 chữ số thập phân.');
    }
    setProfileIssues(issues);
    if (issues.length) return;
    void save.write(async () => {
      const result = await api<Profile>(adding ? profilePath : profilePath + '/' + coach?.coachId,
        adding ? 'POST' : 'PUT', payload);
      setSelection(result.coachId);
      setSavedCoachId(result.coachId);
    }, () => { addToast(adding ? 'Đã tạo hồ sơ huấn luyện viên.' : 'Đã cập nhật hồ sơ huấn luyện viên.', 'success'); setAdding(false); profiles.refresh(); });
  }

  return <div className="min-w-0 space-y-5">
    <DataPanel {...profiles} notice={props => <OperationError {...props} title="Không thể tải danh sách huấn luyện viên"
      notFound="Chi nhánh đã chọn không còn tồn tại. Hãy chọn chi nhánh khác." />}>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {!!profiles.data?.length && <SelectInput label="HLV" value={coach?.coachId ?? ''}
          disabled={save.pending}
          onChange={event => { setSelection(event.target.value); setSavedCoachId(''); setAdding(false); clearProfileErrors(); }}
          options={visibleCoaches.map(row => ({ value: row.coachId, label: row.name }))} />}
        {admin && branch && <Button variant="secondary" disabled={save.pending}
          onClick={() => { clearProfileErrors(); setAdding(true); }}>Thêm HLV</Button>}
        {!profiles.data?.length && !adding && <p>Chi nhánh chưa có hồ sơ HLV.</p>}
      </div>
      <Pagination {...controls} disabled={save.pending} onChange={next => { controls.onChange(next); setSelection(''); setSavedCoachId(''); setAdding(false); clearProfileErrors(); }} />
      {admin && (adding || coach) && <form noValidate key={adding ? 'new' : coach?.coachId} onSubmit={saveProfile} onChange={clearProfileErrors}
        className="card-surface grid items-end gap-4 p-4 sm:grid-cols-3">
        <TextInput label="Tên HLV" name="name" defaultValue={adding ? '' : coach?.name} maxLength={160} required />
        <TextInput label="Giá giờ" name="hourlyPrice" type="number" min={0} step="0.0001"
          defaultValue={adding ? '' : coach?.hourlyPrice} required />
        <SelectInput label="Trạng thái" name="coachStatus" defaultValue={adding ? 'active' : coach?.coachStatus}
          options={[{ value: 'active', label: 'Hoạt động' }, { value: 'inactive', label: 'Ngừng hoạt động' }]} />
        {(save.error != null || profileIssues.length > 0) && <div className="sm:col-span-3">
          <OperationError title={adding ? 'Không thể tạo hồ sơ huấn luyện viên' : `Không thể lưu hồ sơ của ${coach?.name}`}
            error={save.error} issues={profileIssues} notFound={adding ? 'Chi nhánh đã chọn không còn tồn tại.' : 'Hồ sơ không còn ở chi nhánh này. Hãy tải lại danh sách.'} />
        </div>}
        <Button type="submit" loading={save.pending}>Lưu hồ sơ</Button>
        {adding && <Button type="button" variant="secondary" disabled={save.pending}
          onClick={() => { setAdding(false); clearProfileErrors(); }}>Hủy</Button>}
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
  const [issues, setIssues] = useState<string[]>([]);

  function clearErrors() {
    setIssues([]);
    save.reset();
  }

  /** Thay một khung giờ trong biểu mẫu trước khi lưu. */
  function update(index: number, slot: Hour) {
    clearErrors();
    setSlots(previous => previous.map((existing, current) => current === index ? slot : existing));
  }

  /** Ghi toàn bộ khung khả dụng đã chỉnh sửa lên REST. */
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearErrors();
    const problems: string[] = [];
    if (slots.length > 336) problems.push('Lịch tuần chỉ được có tối đa 336 khung giờ.');
    const valid: { slot: Hour; row: number }[] = [];
    slots.forEach((slot, index) => {
      const row = index + 1;
      const openTime = slot.openTime.length === 5 ? slot.openTime + ':00' : slot.openTime;
      const closeTime = slot.closeTime.length === 5 ? slot.closeTime + ':00' : slot.closeTime;
      if (!slot.openTime || !slot.closeTime) problems.push(`Khung ${row} cần đủ giờ bắt đầu và kết thúc.`);
      else if (openTime >= closeTime) problems.push(`Khung ${row} phải có giờ kết thúc sau giờ bắt đầu.`);
      else valid.push({ slot: { ...slot, openTime, closeTime }, row });
    });
    valid.sort((first, second) => first.slot.isoWeekday - second.slot.isoWeekday ||
      first.slot.openTime.localeCompare(second.slot.openTime));
    let previous = valid[0];
    for (const entry of valid.slice(1)) {
      if (previous.slot.isoWeekday === entry.slot.isoWeekday && previous.slot.closeTime > entry.slot.openTime) {
        problems.push(`Khung ${previous.row} và khung ${entry.row} bị chồng giờ vào ${weekdays[entry.slot.isoWeekday - 1]}.`);
        if (previous.slot.closeTime >= entry.slot.closeTime) continue;
      }
      previous = entry;
    }
    setIssues(problems);
    if (problems.length) return;
    void save.write(() => api(opsBranch(branch) + '/coaches/' + coach.coachId + '/availability', 'PUT', { slots }), () => { addToast('Đã lưu lịch khả dụng.', 'success'); refresh(); });
  }

  return <form noValidate onSubmit={submit} className="card-surface space-y-3 p-4">
    <h2 className="font-semibold">Lịch khả dụng của {coach.name}</h2>
    {slots.length === 0 && <p className="text-sm text-ink-secondary">Chưa cấu hình giờ khả dụng.</p>}
    {slots.map((slot, index) => <div key={index} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <SelectInput label="Ngày" value={String(slot.isoWeekday)} options={weekdays.map((label, day) => ({ label, value: String(day + 1) }))}
        onChange={event => update(index, { ...slot, isoWeekday: Number(event.target.value) })} />
      <TextInput label="Bắt đầu" type="time" step="1" value={slot.openTime} required onChange={event => update(index, { ...slot, openTime: event.target.value })} />
      <TextInput label="Kết thúc" type="time" step="1" value={slot.closeTime} required onChange={event => update(index, { ...slot, closeTime: event.target.value })} />
      <Button type="button" variant="secondary" onClick={() => { clearErrors(); setSlots(previous => previous.filter((_, current) => current !== index)); }}>Bỏ khung</Button>
    </div>)}
    <OperationError title={`Không thể lưu lịch khả dụng của ${coach.name}`} error={save.error} issues={issues}
      notFound="Hồ sơ HLV không còn ở chi nhánh này. Hãy tải lại danh sách." />
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="secondary" onClick={() => { clearErrors(); setSlots(previous => [...previous,
        { isoWeekday: 1, openTime: '08:00', closeTime: '12:00' }]); }}>Thêm khung</Button>
      <Button type="submit" loading={save.pending}>Lưu lịch</Button>
    </div>
  </form>;
}
