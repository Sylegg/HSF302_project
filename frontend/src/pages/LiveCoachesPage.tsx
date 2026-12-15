import { AvatarEditor } from './CoachPortalPage';
import { useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { adminBranch, api, opsBranch, type Hour } from '../api/tv2';
import { Button, SelectInput, TextInput } from '../components/ui/Primitives';
import { Access, DataPanel, Notice, useList, useWrite } from './tv2/Shared';
import { OperatorBranch } from './tv2/Operations';

type Profile = { coachId: string; name: string; coachStatus: 'active' | 'inactive'; hourlyPrice: string; slots: Hour[]; bio: string; specialization:string; experienceYears:number; linkedStatus:string|null };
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
  const coach = profiles.data?.find(row => row.coachId === selection) ?? profiles.data?.[0];
  const save = useWrite();
  const [adding, setAdding] = useState(false);
  const [challenge, setChallenge] = useState<{ email: string; devOtp?: string | null }>();

  /** Lưu hồ sơ tạo mới hoặc cập nhật và tải lại danh sách. */
  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    if (payload.experienceYears === '') delete payload.experienceYears;
    void save.write(async () => {
      const result = await api<Profile>(adding ? profilePath : profilePath + '/' + coach?.coachId,
        adding ? 'POST' : 'PUT', payload);
      setSelection(result.coachId);
    }, () => { setAdding(false); profiles.refresh(); });
  }

  return <div className="space-y-5">
    <Notice error={save.error} />
    <DataPanel {...profiles}>
      <div className="flex flex-wrap items-end gap-3">
        {!!profiles.data?.length && <SelectInput label="HLV" value={coach?.coachId ?? ''}
          onChange={event => { setSelection(event.target.value); setAdding(false); setChallenge(undefined); }}
          options={profiles.data.map(row => ({ value: row.coachId, label: row.name }))} />}
        {admin && branch && <Button variant="secondary" onClick={() => { setAdding(true); setChallenge(undefined); }}>Thêm HLV</Button>}
        {!profiles.data?.length && !adding && <p>Chi nhánh chưa có hồ sơ HLV.</p>}
      </div>
      {admin && (adding || coach) && <form key={adding ? 'new' : coach?.coachId} onSubmit={saveProfile}
        className="card-surface grid gap-3 p-4 sm:grid-cols-3">
        <TextInput label="Tên HLV" name="name" defaultValue={adding ? '' : coach?.name} maxLength={160} required />
        <TextInput label="Giá giờ" name="hourlyPrice" type="number" min={0} step="0.0001"
          defaultValue={adding ? '' : coach?.hourlyPrice} required />
        <SelectInput label="Trạng thái" name="coachStatus" defaultValue={adding ? 'active' : coach?.coachStatus}
          options={[{ value: 'active', label: 'Hoạt động' }, { value: 'inactive', label: 'Ngừng hoạt động' }]} />
        <TextInput label="Giới thiệu" name="bio" maxLength={1000} defaultValue={adding?'':coach?.bio ?? ''}/>
        <TextInput label="Chuyên môn" name="specialization" maxLength={160} defaultValue={adding?'':coach?.specialization ?? ''}/>
        <TextInput label="Kinh nghiệm (năm)" name="experienceYears" type="number" min={0} max={80} defaultValue={adding?'':coach?.experienceYears ?? ''}/>
        <Button type="submit" loading={save.pending}>Lưu hồ sơ</Button>
        {adding && <Button type="button" variant="secondary" onClick={() => setAdding(false)}>Hủy</Button>}
      </form>}
      {admin && !adding && coach && <section className="card-surface p-4 space-y-4">
        <AvatarEditor path={'/admin/coaches/'+coach.coachId+'/avatar'} coachId={coach.coachId}/>
        <h2>Tài khoản · {coach.linkedStatus ?? 'Chưa liên kết'}</h2>
        {coach.linkedStatus==='pending_verification' && <p>HLV dùng mã OTP gửi tới email tại <a className="underline" href="/register/verify">trang kích hoạt tài khoản</a>.</p>}
        {!coach.linkedStatus && <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{
          e.preventDefault(); const body=Object.fromEntries(new FormData(e.currentTarget));
          void save.write(async () => {
            const result = await api<{ email: string; devOtp?: string | null }>(
              '/admin/coaches/'+coach.coachId+'/account','POST',body);
            setChallenge(result);
          },profiles.refresh);
        }}>
          <TextInput label="Tên hiển thị tài khoản" name="name" defaultValue={coach.name.slice(0,100)} minLength={2} maxLength={100} required/>
          <TextInput label="Điện thoại" name="phone" type="tel" pattern="(0[0-9]{9}|\+[1-9][0-9]{1,14})" maxLength={32} required/><TextInput label="Email nhận OTP" name="email" type="email" maxLength={150} required/>
          <TextInput label="Mật khẩu ban đầu" name="password" type="password" autoComplete="new-password" pattern="(?=.*[0-9])(?=.*[A-Za-zÀ-ỹ]).{8,72}" minLength={8} maxLength={72} required/>
          <Button type="submit" loading={save.pending}>Cấp tài khoản</Button>
        </form>}
        {challenge?.devOtp && <p role="status">OTP dev cho {challenge.email}: <strong>{challenge.devOtp}</strong></p>}
      </section>}
      {!adding && coach && <Availability key={branch + ':' + coach.coachId} coach={coach} branch={branch} refresh={profiles.refresh} />}
    </DataPanel>
  </div>;
}

/** Sửa và lưu danh sách khung khả dụng theo tuần. */
function Availability({ coach, branch, refresh }: { coach: Profile; branch: string; refresh: () => void }) {
  const [slots, setSlots] = useState(coach.slots);
  const save = useWrite();

  /** Thay một khung giờ trong biểu mẫu trước khi lưu. */
  function update(index: number, slot: Hour) {
    setSlots(previous => previous.map((existing, current) => current === index ? slot : existing));
  }

  /** Ghi toàn bộ khung khả dụng đã chỉnh sửa lên REST. */
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save.write(() => api(opsBranch(branch) + '/coaches/' + coach.coachId + '/availability', 'PUT', { slots }), refresh);
  }

  return <form onSubmit={submit} className="card-surface space-y-3 p-4">
    <h2 className="font-semibold">Lịch khả dụng của {coach.name}</h2>
    {slots.map((slot, index) => <div key={index} className="flex flex-wrap items-end gap-3">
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
