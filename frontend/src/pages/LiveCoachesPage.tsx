import { useBranchScope } from '../context/BranchScope';
import { ArrowRightLeft } from 'lucide-react';
import { Modal } from '../components/ui/Overlays';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarDays, Camera, Check, Pencil, Plus, Search, UserRound } from 'lucide-react';
import { adminBranch, api, opsBranch, vnd, type Hour } from '../api/tv2';
import { Button, SelectInput, TextInput } from '../components/ui/Primitives';
import { Access, DataPanel, Notice, useList, useWrite } from './tv2/Shared';
import { OperatorBranch } from './tv2/Operations';
import { WeeklyAvailabilityEditor, weekdays } from './WeeklyAvailabilityEditor';
import { AvatarEditor } from './CoachPortalPage';

type Profile = {
  coachId: string; name: string; coachStatus: 'active' | 'inactive'; hourlyPrice: string; sharePct?: number;
  slots: Hour[]; bio: string | null; specialization: string | null;
  experienceYears: number | null; linkedStatus: string | null; linkedEmail: string | null;
};
type Action = 'transfer' | 'create' | 'edit' | 'account' | 'schedule';
const accountLabels: Record<string, string> = {
  active: 'Đang hoạt động', pending_verification: 'Chưa sẵn sàng', locked: 'Đã khóa', inactive: 'Ngừng hoạt động',
};
const normalize = (text: string) => text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

export function LiveCoachesPage() {
  const admin = useLocation().pathname.startsWith('/admin/');
  return <Access roles={admin ? ['admin'] : ['admin', 'staff']}>
    {account => <main className="grid min-w-0 grid-cols-1 items-center gap-5 md:grid-cols-[1fr_minmax(16rem,20rem)]">
      <div className="flex flex-wrap items-center gap-4"><h1 className="text-2xl font-semibold tracking-tight">Huấn luyện viên</h1>
        {admin && <Link className="text-sm font-semibold text-brand underline" to="/admin/coach-payroll">Bảng lương & đề xuất giá</Link>}</div>
      <OperatorBranch account={account}>
        {branch => <Coaches key={branch} branch={branch} admin={admin} />}
      </OperatorBranch>
    </main>}
  </Access>;
}

function Portrait({ coach, preview, large }: { coach?: Profile; preview?: string; large?: boolean }) {
  const src = preview || (coach && '/api/v1/coach-avatars/' + coach.coachId);
  const initials = coach?.name.trim().split(/\s+/).slice(-2).map(word => word[0]).join('').toUpperCase();
  return <span className={'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft font-semibold text-brand ' +
    (large ? 'size-20 text-xl' : 'size-10 text-sm')}>
    {initials || <UserRound aria-hidden="true" />}
    {src && <img key={src} src={src} alt={preview ? 'Xem trước ảnh đại diện' : ''} loading={large ? 'eager' : 'lazy'}
      className="absolute inset-0 size-full object-cover" onError={event => { event.currentTarget.style.display = 'none'; }} />}
  </span>;
}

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
          <TextInput label="Điện thoại" name="phone" type="tel" pattern="(0[0-9]{9}|\\+[1-9][0-9]{1,14})" maxLength={32} required/>
          <TextInput label="Email nhận OTP" name="email" type="email" maxLength={150} required/>
          <TextInput label="Mật khẩu ban đầu" name="password" type="password" autoComplete="new-password" pattern="(?=.*[0-9])(?=.*[A-Za-zÀ-ỹ]).{8,72}" minLength={8} maxLength={72} required/>
          <Button type="submit" loading={save.pending}>Cấp tài khoản</Button>
        </form>}
        {challenge?.devOtp && <p role="status">OTP dev cho {challenge.email}: <strong>{challenge.devOtp}</strong></p>}
      </section>}
      {!adding && coach && <WeeklyAvailabilityEditor key={branch + ':' + coach.coachId}
        initialSlots={coach.slots} title={'Lịch khả dụng của ' + coach.name}
        onSave={slots => api(opsBranch(branch) + '/coaches/' + coach.coachId + '/availability', 'PUT', { slots })}
        onSaved={profiles.refresh}/>}
    </DataPanel>
  </div>;
}
