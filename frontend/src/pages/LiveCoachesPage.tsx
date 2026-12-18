import { useBranchScope } from '../context/BranchScope';
import { ArrowRightLeft } from 'lucide-react';
import { Modal } from '../components/ui/Overlays';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarDays, Camera, Check, Pencil, Plus, Search, UserRound } from 'lucide-react';
import { adminBranch, api, opsBranch, vnd, type Hour } from '../api/tv2';
import { Button, SelectInput, TextInput } from '../components/ui/Primitives';
import { useCoachSync } from './useCoachSync';
import { Access, DataPanel, Notice, useList, useWrite } from './tv2/Shared';
import { OperatorBranch } from './tv2/Operations';
import { WeeklyAvailabilityEditor, weekdays } from './WeeklyAvailabilityEditor';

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
  const path = (admin ? adminBranch(branch) : opsBranch(branch)) + '/coaches';
  const profiles = useList<Profile>(path,true);
  const [selection, select] = useState('');
  const [query, search] = useState('');
  const [action, open] = useState<Action>();
  useCoachSync(profiles.refresh,!action);
  const [message, report] = useState('');
  const rows = profiles.data ?? [];
  const term = normalize(query);
  const visible = rows.filter(row => normalize(row.name).includes(term));
  const coach = visible.find(row => row.coachId === selection) ?? visible[0];

  function finish(id: string, message: string) {
    open(undefined);
    search('');
    select(id);
    report(message);
    profiles.refresh();
  }

  return <div className="col-span-full min-w-0">
    {message && <p role="status" className="mb-4 rounded-lg bg-brand-soft p-3 text-sm text-brand-deep">{message}</p>}
    <DataPanel {...profiles}>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(17rem,28%)_minmax(0,1fr)]">
        <aside className="card-surface min-w-0 overflow-hidden">
          <div className="space-y-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Danh sách ({rows.length})</h2>
              {admin && <Button size="sm" leftIcon={<Plus size={16}/>} onClick={() => open('create')}>Thêm HLV</Button>}
            </div>
            <TextInput type="search" label="Tìm huấn luyện viên" placeholder="Nhập tên HLV…"
              leftIcon={<Search size={16}/>} value={query} onChange={e => { search(e.target.value); report(''); }} />
          </div>
          <div className="max-h-48 divide-y divide-line overflow-y-auto border-t border-line lg:max-h-[60vh]">
            {visible.map(row => <button key={row.coachId} aria-pressed={coach === row}
              onClick={() => { select(row.coachId); report(''); }}
              className={'flex w-full items-center gap-3 border-l-[3px] p-4 text-left focus-visible:outline-offset-[-3px] ' +
                (coach === row ? 'border-brand bg-brand-soft' : 'border-transparent hover:bg-surface-muted')}>
              <Portrait coach={row}/>
              <span className="min-w-0 flex-1">
                <strong className="block break-words text-sm font-semibold">{row.name}</strong>
                <span className="text-xs text-ink-secondary">{row.coachStatus === 'active' ? vnd(row.hourlyPrice) + '/giờ' : 'Ngừng hoạt động'}</span>
              </span>
              {coach === row && <Check size={17} className="shrink-0 text-brand"/>}
            </button>)}
          </div>
        </aside>
        {!coach ? <div className="card-surface p-8 text-center text-sm">
          <UserRound className="mx-auto mb-3 text-brand"/>
          {rows.length ? <>Không tìm thấy HLV. <button className="text-brand underline" onClick={() => search('')}>Xóa tìm kiếm</button></>
            : 'Chi nhánh chưa có huấn luyện viên.'}
        </div> : <div className="min-w-0 space-y-4">

          <section className="card-surface overflow-hidden">
            <div className="flex flex-wrap items-center gap-4 bg-brand-deep p-5 text-white">
              <Portrait coach={coach} large/>
              <div className="min-w-0 flex-1 basis-44">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="min-w-0 break-words text-xl font-semibold">{coach.name}</h2>
                  <span className={'rounded-full px-2.5 py-1 text-xs font-medium text-ink ' + (coach.coachStatus === 'active' ? 'bg-lime-ball' : 'bg-surface-muted')}>
                    {coach.coachStatus === 'active' ? 'Hoạt động' : 'Ngừng hoạt động'}
                  </span>
                </div>
                <p className="mt-1 text-sm">{vnd(coach.hourlyPrice)}/giờ {admin && coach.sharePct != null && <>· HLV hưởng {coach.sharePct}%</>}</p>
              </div>
              {admin && <Button variant="secondary" leftIcon={<ArrowRightLeft size={15}/>} onClick={() => open('transfer')}>Chuyển chi nhánh</Button>}
              {admin && <Button variant="secondary" leftIcon={<Pencil size={15}/>} onClick={() => open('edit')}>Sửa hồ sơ</Button>}
            </div>
            <div className="space-y-4 p-5 text-sm">
              <dl className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                <div className="min-w-0"><dt className="mb-1 text-ink-secondary">Chuyên môn</dt><dd className="break-words font-medium">{coach.specialization || 'Chưa cập nhật'}</dd></div>
                <div><dt className="mb-1 text-ink-secondary">Kinh nghiệm</dt><dd className="font-medium">{coach.experienceYears == null ? 'Chưa cập nhật' : coach.experienceYears + ' năm'}</dd></div>
              </dl>
              {coach.bio && <p className="whitespace-pre-line break-words leading-relaxed text-ink-secondary">{coach.bio}</p>}
              {admin && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <div className="min-w-0 break-words">
                  <h3 className="font-medium">Tài khoản đăng nhập</h3>
                  <p className="mt-1 text-ink-secondary">{coach.linkedStatus ? accountLabels[coach.linkedStatus] ?? coach.linkedStatus : 'Chưa liên kết'}</p>
                  {coach.linkedStatus === 'active' && coach.linkedEmail && <>
                    <p className="mt-1">Gmail: <span className="font-medium">{coach.linkedEmail}</span></p>
                    <p className="mt-1 text-ink-secondary">Gmail chỉ dùng để gửi nhắc lịch dạy trước 1 ngày.</p>
                  </>}
                  {coach.linkedStatus && coach.linkedStatus !== 'active' &&
                    <p className="mt-1 text-ink-secondary">Tài khoản chưa sẵn sàng sử dụng.</p>}
                </div>
                {coach.coachStatus === 'active' && !coach.linkedStatus &&
                  <Button variant="secondary" onClick={() => open('account')}>Cấp tài khoản</Button>}
              </div>}
            </div>
          </section>
          <section className="card-surface p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-semibold"><CalendarDays size={19} className="text-brand"/>Lịch rảnh hằng tuần</h3>
              <Button variant="secondary" size="sm" onClick={() => open('schedule')}>{coach.slots.length ? 'Sửa lịch' : 'Thiết lập lịch'}</Button>
            </div>
            {weekdays.map((day, i) => {
              const hours = coach.slots.filter(slot => slot.isoWeekday === i + 1);
              return <div key={day} className="flex items-center gap-3 border-t border-line py-2 text-sm">
                <span className="w-20 shrink-0">{day}</span>
                <div className="flex flex-wrap gap-2">
                  {hours.length ? hours.map(slot => <span key={slot.openTime} className="rounded-md bg-brand-soft px-3 py-1 font-medium tabular-nums text-brand-deep">
                    {slot.openTime.slice(0,5)} – {slot.closeTime.slice(0,5)}
                  </span>) : <span className="py-1 text-ink-secondary">Chưa có lịch</span>}
                </div>
              </div>;
            })}
          </section>
        </div>}
      </div>
      {admin && (action === 'create' || (action === 'edit' && coach)) &&
        <ProfileForm coach={action === 'edit' ? coach : undefined} path={path} close={() => open(undefined)} finish={finish}/>}
      {admin && action === 'transfer' && coach && <TransferCoach coach={coach} path={path} close={() => open(undefined)}
        done={name => finish('', 'Đã chuyển ' + coach.name + ' sang ' + name + '. Lịch rảnh được giữ nguyên.')}/>}
      {admin && action === 'account' && coach && <AccountForm coach={coach} close={() => open(undefined)}
        done={email => finish(coach.coachId, 'Đã tạo tài khoản HLV hoạt động ngay. Gmail ' + email + ' chỉ dùng để gửi nhắc lịch dạy trước 1 ngày.')}/>}
      {action === 'schedule' && coach && <WeeklyAvailabilityEditor grouped initialSlots={coach.slots} title={'Lịch rảnh của ' + coach.name}
        onClose={() => open(undefined)}
        onSave={slots => api(opsBranch(branch) + '/coaches/' + coach.coachId + '/availability', 'PUT', { slots })}
        onSaved={() => finish(coach.coachId, 'Đã lưu lịch rảnh.')}/>}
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
        <TextInput label="Điện thoại" name="phone" type="tel" pattern="(0[0-9]{9}|\+[1-9][0-9]{1,14})" maxLength={32} required/>
        <TextInput label="Gmail của HLV" name="email" type="email" maxLength={150} required
          hint="Dùng để nhận thông báo nhắc lịch dạy trước 1 ngày."/>
        <TextInput label="Mật khẩu ban đầu" name="password" type="password" autoComplete="new-password"
          pattern="(?=.*[0-9])(?=.*[A-Za-zÀ-ỹ]).{8,72}" minLength={8} maxLength={72} required/>
        <Notice error={save.error}/>
      </fieldset>
    </form>
  </Modal>;
}
