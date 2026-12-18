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

const avatarLimit = 1024 * 1024;

async function prepareAvatar(file: File): Promise<File> {
  if (!file.size) throw new Error('Tệp ảnh trống. Hãy chọn ảnh khác.');
  // Check the file signature because some file pickers omit or misreport the MIME type.
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...header);
  const png = signature.startsWith('\x89PNG\r\n\x1a\n');
  const jpeg = signature.startsWith('\xff\xd8\xff');
  const webp = signature.startsWith('RIFF') && signature.slice(8) === 'WEBP';
  if (!png && !jpeg && !webp) throw new Error('Định dạng chưa hỗ trợ. Hãy chọn PNG, JPEG hoặc WebP.');

  const image = await createImageBitmap(file);
  try {
    const longest = Math.max(image.width, image.height);
    if (!webp && file.size <= avatarLimit && longest <= 1600) {
      const type = png ? 'image/png' : 'image/jpeg';
      return file.type === type ? file : new File([file], png ? 'avatar.png' : 'avatar.jpg', { type });
    }
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Trình duyệt không thể xử lý ảnh này.');
    for (const size of [1600, 1200, 900, 640]) {
      const scale = Math.min(1, size / longest);
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
      if (blob && blob.size > 0 && blob.size <= avatarLimit && blob.type === 'image/jpeg') {
        return new File([blob], 'avatar.jpg', { type: blob.type });
      }
    }
    throw new Error('Không thể nén ảnh xuống 1 MB. Hãy chọn ảnh nhỏ hơn.');
  } finally {
    image.close();
  }
}

function TransferCoach({ coach, path, close, done }: {
  coach: Profile; path: string; close: () => void; done: (name: string) => void;
}) {
  const { catalog, branchId, nameOf } = useBranchScope();
  const save = useWrite();
  const [target, setTarget] = useState('');
  const choices = (catalog.data ?? []).filter(b => b.branchId !== branchId && b.operatingStatus === 'active');
  const destination = choices.find(b => b.branchId === target);
  const conflicts = destination ? coach.slots.filter(slot => {
    let until = slot.openTime.slice(0, 5);
    const hours = destination.slots.filter(h => h.isoWeekday === slot.isoWeekday)
      .sort((a, b) => a.openTime.localeCompare(b.openTime));
    for (const h of hours) {
      if (h.openTime.slice(0, 5) <= until && h.closeTime.slice(0, 5) > until) until = h.closeTime.slice(0, 5);
    }
    return until < slot.closeTime.slice(0, 5);
  }) : [];
  return <Modal open title="Chuyển chi nhánh" onClose={() => { if (!save.pending) close(); }}
    footer={<>
      <Button variant="secondary" disabled={save.pending} onClick={close}>Hủy</Button>
      <Button loading={save.pending} disabled={!destination || !!conflicts.length || save.pending}
        onClick={() => destination && void save.write(() => api(path + '/' + coach.coachId + '/transfer', 'POST',
          { destinationId: destination.branchId }), () => done(destination.name))}>Xác nhận chuyển</Button>
    </>}>
    <div className="space-y-4 text-sm">
      <div className="flex items-center gap-3 rounded-xl bg-surface-muted p-4">
        <Portrait coach={coach}/><div><strong>{coach.name}</strong><p>Hiện tại · {nameOf(branchId)}</p></div>
      </div>
      {choices.length ? <SelectInput label="Chi nhánh nhận" required disabled={save.pending} value={target}
        options={[{value:'',label:'Chọn chi nhánh'}, ...choices.map(b => ({value:b.branchId,label:b.name}))]}
        onChange={event => { save.reset(); setTarget(event.target.value); }}/>
        : <p>Không có chi nhánh khác đang hoạt động.</p>}
      {conflicts.length > 0 ? <div role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">
        <strong>Hãy chỉnh lịch rảnh trước khi chuyển.</strong>
        <p>Các khung giờ sau nằm ngoài giờ mở cửa của {destination?.name}.</p>
        {conflicts.map(s => <p key={s.isoWeekday + s.openTime}>{weekdays[s.isoWeekday-1]} · {s.openTime.slice(0,5)} – {s.closeTime.slice(0,5)}</p>)}
      </div> : destination && <p className="rounded-lg bg-brand-soft p-3 text-brand-deep">
        Chuyển ngay sang {destination.name}. Giữ tài khoản, lịch rảnh, giá và tỷ lệ hưởng.
      </p>}
      <p className="text-ink-secondary">Lịch sử giữ ở chi nhánh cũ. Chỉ chuyển khi hết lịch dạy và giữ chỗ.</p>
      <Notice error={save.error}/>
    </div>
  </Modal>;
}

function ProfileForm({ coach, path, close, finish }: {
  coach?: Profile; path: string; close: () => void; finish: (id: string, message: string) => void;
}) {
  const save = useWrite();
  const [savedId, setSavedId] = useState('');
  const [photo, setPhoto] = useState<File>();
  const [preview, setPreview] = useState('');
  const [problem, setProblem] = useState('');
  const [checking, setChecking] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [share, setShare] = useState(String(coach?.sharePct ?? 70));
  const [price, setPrice] = useState(coach?.hourlyPrice.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') ?? '');

  useEffect(() => {
    if (!photo) { setPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function choose(file?: File) {
    save.reset();
    setProblem('');
    setPhoto(undefined);
    if (!file) return;
    setChecking(true);
    try {
      setPhoto(await prepareAvatar(file));
    } catch (error) {
      setProblem(error instanceof Error && !(error instanceof DOMException)
        ? error.message : 'Không đọc được ảnh. Hãy chọn tệp khác.');
    } finally {
      setChecking(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking || problem || (savedId && !photo)) return;
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    if (payload.experienceYears === '') delete payload.experienceYears;
    let id = savedId;
    void save.write(async () => {
      // Once the profile is persisted, a retry must only upload the image.
      if (!id) {
        const result = await api<Profile>(coach ? path + '/' + coach.coachId : path, coach ? 'PUT' : 'POST', payload);
        id = result.coachId;
        setSavedId(id);
      }
      if (photo) {
        const data = new FormData();
        data.append('file', photo);
        await api('/admin/coaches/' + id + '/avatar', 'PUT', data);
      }
    }, () => finish(id, coach ? 'Đã cập nhật hồ sơ.' : 'Đã tạo hồ sơ. Bạn có thể thiết lập lịch rảnh và cấp tài khoản cho HLV.'));
  }

  function cancel() {
    if (save.pending) return;
    if (savedId) finish(savedId, 'Đã lưu hồ sơ. Ảnh chưa được cập nhật.');
    else close();
  }

  return <Modal open size="lg" title={savedId ? 'Cập nhật ảnh đại diện' : coach ? 'Sửa hồ sơ' : 'Thêm huấn luyện viên'}
    description={!coach && !savedId ? 'Lưu hồ sơ trước khi cấp tài khoản và xếp lịch.' : undefined}
    onClose={cancel} footer={<>
      <Button variant="secondary" disabled={save.pending} onClick={cancel}>{savedId ? 'Để sau' : 'Hủy'}</Button>
      <Button type="submit" form="coach-profile" loading={save.pending} disabled={checking || !!problem || (!!savedId && !photo)}>
        {savedId ? 'Tải lại ảnh' : coach ? 'Lưu thay đổi' : 'Tạo hồ sơ'}
      </Button>
    </>}>
    <form id="coach-profile" className="space-y-5" onSubmit={submit}>
      {savedId && !save.pending && <p role="status" className="text-sm text-brand">Hồ sơ đã lưu. Chỉ cần tải lại ảnh hoặc chọn ảnh khác.</p>}
      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-surface-muted p-4">
        <Portrait coach={coach} preview={preview} large/>
        <div className="min-w-0 flex-1 basis-48 space-y-2">
          <p className="text-sm font-semibold">Ảnh đại diện</p>
          <input hidden ref={picker} type="file" accept="image/png,image/jpeg,image/webp,.jpg,.jpeg,.png,.webp" onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void choose(file);
          }}/>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" leftIcon={<Camera size={16}/>} disabled={checking || save.pending}
              onClick={() => picker.current?.click()}>{checking ? 'Đang kiểm tra…' : preview ? 'Chọn ảnh khác' : 'Chọn ảnh'}</Button>
            {(photo || problem) && <Button size="sm" variant="ghost" disabled={save.pending} onClick={() => void choose()}>Bỏ chọn</Button>}
          </div>
          <p className="text-xs leading-5 text-ink-secondary">PNG, JPEG, WebP · Tự nén còn tối đa 1 MB, 1.600 × 1.600 px.</p>
          {photo && <p className="text-xs text-brand" role="status">Ảnh đã sẵn sàng · {Math.ceil(photo.size / 1024)} KB</p>}
          {problem && <p className="text-sm text-state-danger" role="alert">{problem}</p>}
        </div>
      </div>
      {!savedId && <fieldset disabled={save.pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <TextInput label="Họ và tên" name="name" autoFocus required pattern=".*\S.*" maxLength={160} defaultValue={coach?.name} />
        <SelectInput label="Trạng thái" name="coachStatus" defaultValue={coach?.coachStatus ?? 'active'}
          options={[{value:'active', label:'Hoạt động'}, {value:'inactive', label:'Ngừng hoạt động'}]}/>
        <TextInput label="Giá mỗi giờ (VNĐ)" type="number" min={0} step="0.0001" required name="hourlyPrice"
          value={price} onChange={e => setPrice(e.target.value)} hint={/^\d+(\.\d+)?$/.test(price) ? vnd(price) + '/giờ' : undefined}/>
        <TextInput label="Tỷ lệ HLV nhận (%)" name="sharePct" type="number" min={0} max={100} step="0.01" required value={share} onChange={e => setShare(e.target.value)}/>
        <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 sm:col-span-2">
          <strong>HLV nhận {vnd(String(Math.round(+price * +share / 100)))}/giờ</strong> · Sân nhận {vnd(String(Math.round(+price) - Math.round(+price * +share / 100)))}/giờ
          <p className="mt-1 text-xs">Giá và tỷ lệ mới chỉ áp dụng cho lượt đặt mới.</p>
        </div>
        <TextInput label="Kinh nghiệm (năm)" type="number" min={0} max={80} name="experienceYears" defaultValue={coach?.experienceYears ?? ''}/>
        <div className="sm:col-span-2"><TextInput label="Chuyên môn" name="specialization" maxLength={160}
          placeholder="Ví dụ: kỹ thuật cơ bản, chiến thuật đánh đôi" defaultValue={coach?.specialization ?? ''}/></div>
        <label className="text-sm font-medium sm:col-span-2">Giới thiệu
          <textarea name="bio" maxLength={1000} rows={3} defaultValue={coach?.bio ?? ''}
            className="mt-1.5 block w-full resize-y rounded-control border border-line p-3 font-normal focus:border-brand"
            placeholder="Phong cách huấn luyện, bằng cấp hoặc thành tích…"/>
        </label>
      </fieldset>}
      <Notice error={save.error}/>
    </form>
  </Modal>;
}

function AccountForm({ coach, close, done }: { coach: Profile; close: () => void; done: (email: string) => void }) {
  const save = useWrite();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    let accountEmail = '';
    void save.write(async () => {
      const result = await api<{ email: string; status: string }>(
        '/admin/coaches/' + coach.coachId + '/account', 'POST', payload);
      if (result.status !== 'active') throw new Error('Tài khoản HLV chưa ở trạng thái hoạt động.');
      accountEmail = result.email;
    }, () => done(accountEmail));
  }
  return <Modal open title="Cấp tài khoản HLV" description={'Tài khoản của ' + coach.name + ' sẽ hoạt động ngay sau khi tạo.'}
    onClose={() => { if (!save.pending) close(); }} footer={<>
      <Button variant="secondary" disabled={save.pending} onClick={close}>Hủy</Button>
      <Button form="coach-account" type="submit" loading={save.pending}>Tạo tài khoản hoạt động ngay</Button>
    </>}>
    <form id="coach-account" onSubmit={submit}>
      <fieldset disabled={save.pending} className="min-w-0 space-y-4">
        <TextInput label="Tên hiển thị" name="name" autoFocus defaultValue={coach.name.slice(0,100)} minLength={2} maxLength={100} required/>
        <TextInput label="Điện thoại" name="phone" type="tel" required/>
        <TextInput label="Gmail của HLV" name="email" type="email" maxLength={150} required
          hint="Dùng để nhận thông báo nhắc lịch dạy trước 1 ngày."/>
        <TextInput label="Mật khẩu ban đầu" name="password" type="password" autoComplete="new-password"
          pattern="(?=.*[0-9])(?=.*[A-Za-zÀ-ỹ]).{8,72}" minLength={8} maxLength={72} required/>
        <Notice error={save.error}/>
      </fieldset>
    </form>
  </Modal>;
}
