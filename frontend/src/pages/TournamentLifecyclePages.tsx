import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, CalendarDays, Plus, Users } from 'lucide-react';
import { api, ApiError, apiMessage } from '../api/tv2';
import type { Account, BranchOption, Page } from '../api/tv2';
import { Button, InlineBanner, SelectInput, Stepper, TextInput } from '../components/ui/Primitives';
import { ConfirmModal, EmptyStateBox } from '../components/ui/Overlays';
import { tv2DemoLoginPath, useOptionalFoundationSession } from '../context/foundationSessionContext';
import { Access, DataPanel, useJson, useList, useWrite } from './tv2/Shared';

type Status = 'draft' | 'registration_open' | 'registration_closed' | 'in_progress' | 'completed' | 'cancelled';
type Tournament = {
  tournamentId: string;
  branchId: string;
  status: Status;
  maxTeams: number;
  registrationStart: string | null;
  registrationEnd: string | null;
  prizeDescription: string | null;
};
type Draft = { maxTeams: string; start: string; end: string; prize: string };
type DraftRequest = { maxTeams: number; registrationStart: string | null; registrationEnd: string | null; prizeDescription: string | null };
type PendingAction = { type: 'publish' | 'close-registration' | 'delete'; tournament: Tournament };

const statusLabels: Record<Status, string> = {
  draft: 'Bản nháp',
  registration_open: 'Đang mở đăng ký',
  registration_closed: 'Đã đóng đăng ký',
  in_progress: 'Đang diễn ra',
  completed: 'Đã kết thúc',
  cancelled: 'Đã hủy',
};
const actions = {
  publish: { title: 'Công bố giải đấu?', description: 'Giải sẽ xuất hiện trong danh sách giải đã công bố.', label: 'Công bố', success: 'Đã công bố giải.' },
  'close-registration': { title: 'Đóng đăng ký?', description: 'Giải sẽ chuyển sang trạng thái đã đóng đăng ký.', label: 'Đóng đăng ký', success: 'Đã đóng đăng ký.' },
  delete: { title: 'Xóa giải đấu?', description: 'Giải sẽ biến mất khỏi danh sách quản lý và trang công khai. Dữ liệu lịch sử được lưu lại.', label: 'Xóa giải', success: 'Đã xóa giải.' },
};

const statusSteps: Record<Exclude<Status, 'cancelled'>, number> = {
  draft: 1, registration_open: 2, registration_closed: 3, in_progress: 4, completed: 5,
};
const dateTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

function scope(role: 'admin' | 'ops', branchId: string) {
  return `/${role}/branches/${encodeURIComponent(branchId)}/tournaments`;
}

function Label({ status }: { status: Status }) {
  const style = status === 'registration_open' ? 'bg-brand-soft text-brand'
    : status === 'cancelled' ? 'bg-state-danger-bg text-state-danger' : 'bg-surface-muted text-ink-secondary';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${style}`}>{statusLabels[status]}</span>;
}

function RegistrationWindow({ tournament }: { tournament: Tournament }) {
  return tournament.registrationStart && tournament.registrationEnd
    ? <>{dateTime.format(new Date(tournament.registrationStart))} – {dateTime.format(new Date(tournament.registrationEnd))}</>
    : <>Chưa đặt mốc giờ</>;
}

function DemoLink({ to }: { to: string }) {
  return import.meta.env.DEV ? <Link className="text-sm font-semibold text-brand hover:underline" to={to}>Xem giao diện demo</Link> : null;
}

function toInput(value?: string | null) {
  return value ? new Date(new Date(value).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 23) : '';
}

function initialDraft(initial?: Tournament): Draft {
  return { maxTeams: initial ? String(initial.maxTeams) : '8', start: toInput(initial?.registrationStart),
    end: toInput(initial?.registrationEnd), prize: initial?.prizeDescription ?? '' };
}

function DraftForm({ initial, onSave, onCancel, busy }: {
  initial?: Tournament; onSave: (payload: DraftRequest) => Promise<void>; onCancel: () => void; busy: boolean;
}) {
  const [draft, setDraft] = useState<Draft>(() => initialDraft(initial));
  const [error, setError] = useState('');
  const set = (field: keyof Draft, value: string) => {
    setDraft(previous => ({ ...previous, [field]: value }));
    setError('');
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const maxTeams = Number(draft.maxTeams);
    if (!Number.isInteger(maxTeams) || maxTeams < 1 || maxTeams > 2147483647) {
      setError('Nhập số đội tối đa là số nguyên dương hợp lệ.');
      return;
    }
    if (Boolean(draft.start) !== Boolean(draft.end) || (draft.start && draft.start >= draft.end)) {
      setError('Nhập đủ hai mốc đăng ký và chọn mốc mở trước mốc đóng.');
      return;
    }
    const instant = (value: string) => value ? new Date(value + '+07:00').toISOString() : null;
    await onSave({ maxTeams, registrationStart: instant(draft.start),
      registrationEnd: instant(draft.end), prizeDescription: draft.prize.trim() || null });
  }
  return <form onSubmit={submit} className="card-surface space-y-4 p-5">
    <h2 className="font-semibold text-ink">{initial ? `Cấu hình giải #${initial.tournamentId}` : 'Tạo bản nháp'}</h2>
    <div className="grid gap-4 sm:grid-cols-3">
      <TextInput label="Số đội tối đa" type="number" min={1} required value={draft.maxTeams} onChange={e => set('maxTeams', e.target.value)} />
      <TextInput label="Mở đăng ký (UTC+7)" type="datetime-local" step="0.001" value={draft.start} onChange={e => set('start', e.target.value)} />
      <TextInput label="Đóng đăng ký (UTC+7)" type="datetime-local" step="0.001" value={draft.end} onChange={e => set('end', e.target.value)} />
    </div>
    <label className="block space-y-1">
      <span className="text-sm font-semibold text-ink">Mô tả giải thưởng</span>
      <textarea className="block w-full rounded-control border border-line bg-surface p-3 text-sm" rows={3}
        maxLength={1000} value={draft.prize} onChange={e => set('prize', e.target.value)} />
    </label>
    {error && <div role="alert"><InlineBanner tone="danger" title={error} /></div>}
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>Hủy</Button>
      <Button type="submit" variant="primary" loading={busy}>{initial ? 'Lưu thay đổi' : 'Lưu bản nháp'}</Button>
    </div>
  </form>;
}

function Operations({ account, adminMode }: { account: Account; adminMode: boolean }) {
  const admin = account.role === 'admin';
  const branchOptions = useList<BranchOption>(admin ? '/admin/branches' : null);
  const [selectedBranch, setSelectedBranch] = useState('');
  const branchId = admin ? selectedBranch || branchOptions.data?.[0]?.branchId || '' : account.staffBranchId || '';
  const path = branchId ? scope(adminMode ? 'admin' : 'ops', branchId) : null;
  const [page, setPage] = useState(0);
  const list = useJson<Page<Tournament>>(path ? `${path}?page=${page}&size=20` : null);
  const [selectedId, setSelectedId] = useState('');
  const selected = list.data?.items.find(item => item.tournamentId === selectedId) ?? list.data?.items[0];
  const editable = adminMode && (selected?.status === 'draft' || selected?.status === 'registration_closed');
  const [editing, setEditing] = useState<'new' | Tournament | null>(null);
  const [action, setAction] = useState<PendingAction | null>(null);
  const { pending: busy, error: writeError, reset: resetWrite, write } = useWrite();
  const [feedback, setFeedback] = useState<string | null>(null);

  function clearFeedback() {
    setFeedback(null);
    resetWrite();
  }

  async function mutate(path: string, method: 'POST' | 'PUT' | 'DELETE', success: string, payload?: DraftRequest) {
    clearFeedback();
    await write(async () => {
      const saved = await api<Tournament | undefined>(path, method, payload);
      setSelectedId(saved?.tournamentId ?? '');
    }, () => {
      setEditing(null);
      if (editing === 'new' || method === 'DELETE') setPage(0);
      setFeedback(success);
      list.refresh();
    });
  }

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold text-ink sm:text-[28px]">{adminMode ? 'Quản trị giải đấu' : 'Vận hành giải đấu'}</h1>
      <div className="flex flex-wrap items-center gap-3">
        <DemoLink to={adminMode ? '/demo/admin/tournaments' : '/demo/ops/tournaments'} />
        {adminMode && <Button variant="primary" disabled={!branchId || busy} leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => { setEditing('new'); clearFeedback(); }}>Tạo giải đấu</Button>}
      </div>
    </header>
    <section className="card-surface space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {admin ? <DataPanel {...branchOptions}>
          <SelectInput label="Chi nhánh" value={branchId} disabled={busy}
            options={(branchOptions.data ?? []).map(item => ({ value: item.branchId, label: item.name }))}
            onChange={event => {
              setSelectedBranch(event.target.value); setPage(0); setSelectedId(''); setEditing(null); clearFeedback();
            }} />
        </DataPanel> : <p className="text-sm font-semibold text-ink">Chi nhánh #{branchId || 'chưa được phân công'}</p>}
        <SelectInput label="Giải đấu" value={selected?.tournamentId ?? ''} disabled={busy || !selected}
          options={(list.data?.items ?? []).map(item => ({ value: item.tournamentId,
            label: `Giải #${item.tournamentId} · ${statusLabels[item.status]}` }))}
          onChange={event => { setSelectedId(event.target.value); setEditing(null); clearFeedback(); }} />
      </div>
      {list.data && list.data.totalItems > list.data.size && <div className="flex items-center gap-3">
        <Button variant="secondary" size="sm" disabled={page === 0 || busy} onClick={() => { setEditing(null); setPage(page - 1); }}>Trang trước</Button>
        <span className="text-sm">Trang {page + 1}</span>
        <Button variant="secondary" size="sm" disabled={(page + 1) * list.data.size >= list.data.totalItems || busy}
          onClick={() => { setEditing(null); setPage(page + 1); }}>Trang sau</Button>
      </div>}
    </section>
    {feedback && <div role="status"><InlineBanner tone="success" title={feedback} /></div>}
    {writeError != null && <div role="alert"><InlineBanner tone="danger" title={apiMessage(writeError)} /></div>}
    {editing && <DraftForm key={editing === 'new' ? `new-${branchId}` : editing.tournamentId}
      initial={editing === 'new' ? undefined : editing} busy={busy} onCancel={() => setEditing(null)}
      onSave={payload => editing === 'new'
        ? mutate(scope('admin', branchId), 'POST', 'Đã tạo giải nháp.', payload)
        : mutate(`${scope('admin', editing.branchId)}/${editing.tournamentId}`, 'PUT', 'Đã lưu cấu hình giải.', payload)} />}
    <DataPanel {...list}>
      {!selected ? <EmptyStateBox title={branchId ? 'Chi nhánh chưa có giải đấu' : 'Chưa có chi nhánh để quản lý'} description={adminMode ? 'Chọn chi nhánh khác hoặc tạo bản nháp mới.' : 'Các giải do Admin tạo sẽ xuất hiện tại đây.'} />
        : <section className="card-surface space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2"><h2 className="text-lg font-semibold">Giải #{selected.tournamentId}</h2><Label status={selected.status} /></div>
            <div className="flex flex-wrap items-center gap-2">
              {editable && <>
                <Button variant="secondary" disabled={busy} onClick={() => { setEditing(selected); clearFeedback(); }}>Chỉnh sửa</Button>
                <Button variant="danger" disabled={busy || Boolean(editing)}
                  onClick={() => setAction({ type: 'delete', tournament: selected })}>Xóa giải</Button>
              </>}
              {adminMode && selected.status === 'draft' &&
                <Button variant="primary" disabled={busy || Boolean(editing)}
                  onClick={() => setAction({ type: 'publish', tournament: selected })}>Công bố</Button>}
              {selected.status === 'registration_open' &&
                <Button variant="secondary" disabled={busy} onClick={() => setAction({ type: 'close-registration', tournament: selected })}>Đóng đăng ký</Button>}
              {selected.status !== 'draft' && selected.status !== 'cancelled' &&
                <Link className="text-sm font-semibold text-brand hover:underline" to={`/tournaments/${selected.tournamentId}`}>Xem trang giải</Link>}
            </div>
          </div>
          {selected.status !== 'cancelled' && <Stepper
            steps={['Bản nháp', 'Mở đăng ký', 'Đóng đăng ký', 'Đang diễn ra', 'Kết thúc']}
            currentStep={statusSteps[selected.status]} />}
          <TournamentFacts tournament={selected} />
        </section>}
    </DataPanel>
    {action && <ConfirmModal open onClose={() => setAction(null)}
      title={actions[action.type].title}
      description={actions[action.type].description}
      confirmLabel={actions[action.type].label}
      danger={action.type === 'delete'}
      onConfirm={() => {
        const base = `${scope(action.type === 'close-registration' ? 'ops' : 'admin', action.tournament.branchId)}/${action.tournament.tournamentId}`;
        void mutate(
          action.type === 'delete' ? base : `${base}/${action.type}`,
          action.type === 'delete' ? 'DELETE' : 'POST',
          actions[action.type].success
        );
      }} />}
  </div>;
}

function TournamentFacts({ tournament }: { tournament: Tournament }) {
  return <dl className="grid gap-4 text-sm sm:grid-cols-2">
    <div><dt className="flex items-center gap-2 font-semibold text-ink"><Users className="h-4 w-4" aria-hidden="true" />Số đội tối đa</dt>
      <dd className="mt-1 text-ink-secondary">{tournament.maxTeams} đội</dd></div>
    <div><dt className="flex items-center gap-2 font-semibold text-ink"><CalendarDays className="h-4 w-4" aria-hidden="true" />Thời gian đăng ký</dt>
      <dd className="mt-1 text-ink-secondary"><RegistrationWindow tournament={tournament} /></dd></div>
    {tournament.prizeDescription && <div className="sm:col-span-2"><dt className="font-semibold text-ink">Giải thưởng</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words text-ink-secondary">{tournament.prizeDescription}</dd></div>}
  </dl>;
}

export function ManageTournamentLifecyclePage({ adminMode = false }: { adminMode?: boolean }) {
  return <Access roles={adminMode ? ['admin'] : ['admin', 'staff']}>
    {account => <Operations key={account.accountId + ':' + adminMode} account={account} adminMode={adminMode} />}
  </Access>;
}

function PublishedList() {
  const [page, setPage] = useState(0);
  const list = useJson<Page<Tournament>>(`/tournaments?page=${page}&size=20`);
  const branches = useList<BranchOption>('/branches');
  const [status, setStatus] = useState('');
  const [branch, setBranch] = useState('');
  const items = (list.data?.items ?? []).filter(item => (!status || status === item.status) && (!branch || branch === item.branchId));

  return <div className="mx-auto max-w-6xl space-y-5 px-4 py-8">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold text-ink sm:text-[28px]">Giải đấu Pickleball đôi</h1>
      <DemoLink to="/demo/tournaments" />
    </header>
    <section className="card-surface grid gap-4 p-4 sm:grid-cols-2">
      <SelectInput label="Chi nhánh trên trang" value={branch} onChange={event => setBranch(event.target.value)}
        options={[{ value: '', label: 'Tất cả chi nhánh' }, ...(branches.data ?? []).map(item => ({ value: item.branchId, label: item.name }))]} />
      <SelectInput label="Trạng thái trên trang" value={status} onChange={event => setStatus(event.target.value)}
        options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(statusLabels).filter(([key]) => !['draft', 'cancelled'].includes(key))
          .map(([value, label]) => ({ value, label }))]} />
    </section>
    <DataPanel {...list}>
      {items.length === 0 ? <EmptyStateBox title="Chưa có giải phù hợp trên trang này" description="Thử đổi bộ lọc hoặc quay lại sau khi có giải được công bố." /> : <div className="grid gap-4 md:grid-cols-2">
        {items.map(item => <article className="card-surface space-y-4 p-5" key={item.tournamentId}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><Award className="h-5 w-5 text-brand" aria-hidden="true" />Giải #{item.tournamentId}</h2>
            <Label status={item.status} />
          </div>
          <p className="text-sm text-ink-secondary">{branches.data?.find(option => option.branchId === item.branchId)?.name ?? `Chi nhánh #${item.branchId}`}</p>
          <TournamentFacts tournament={item} />
          <Link className="inline-flex rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
            to={`/tournaments/${item.tournamentId}`}>Xem chi tiết</Link>
        </article>)}
      </div>}
      {list.data && list.data.totalItems > list.data.size && <div className="mt-4 flex items-center gap-3">
        <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</Button>
        <span className="text-sm">Trang {page + 1}</span>
        <Button variant="secondary" disabled={(page + 1) * list.data.size >= list.data.totalItems} onClick={() => setPage(page + 1)}>Trang sau</Button>
      </div>}
    </DataPanel>
  </div>;
}

type TeamRegistration = { teamNo: number; registrationStatus: string };

const registrationLabels: Record<string, string> = {
  confirmed: 'Đã xác nhận',
  received: 'Đã nhận đăng ký',
  rejected: 'Đã từ chối',
  withdrawn: 'Đã rút đội',
  participation_ended: 'Đã kết thúc tham gia',
};

function TeamRegistrationForm({ accountId, tournament }: { accountId: string; tournament: Tournament }) {
  const base = `/tournaments/${encodeURIComponent(tournament.tournamentId)}`;
  const previous = useJson<TeamRegistration>(`${base}/team-registration`);
  const { pending, error, reset, write } = useWrite();
  const [opened, setOpened] = useState(false);
  const [name, setName] = useState('');
  const [partnerId, setPartnerId] = useState('');
  const [created, setCreated] = useState<TeamRegistration>();
  const registration = created ?? previous.data;
  const readError = previous.error instanceof ApiError && previous.error.status === 404
    ? undefined : previous.error;
  const now = Date.now();
  const canRegister = tournament.status === 'registration_open'
    && (!tournament.registrationStart || Date.parse(tournament.registrationStart) <= now)
    && (!tournament.registrationEnd || Date.parse(tournament.registrationEnd) > now);
  const partner = partnerId.trim();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRegister || !/^[1-9]\d{0,18}$/.test(partner) || partner === accountId) return;
    void write(async () => {
      const result = await api<TeamRegistration>(`${base}/teams`, 'POST', {
        teamName: name.trim() || null,
        memberAccountIds: [accountId, partner],
      });
      setCreated(result);
    }, () => setOpened(false));
  }

  return <section className="card-surface space-y-4 p-5" aria-labelledby="team-registration-heading">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 id="team-registration-heading" className="font-semibold text-ink">Đăng ký đội đôi</h2>
        <p className="mt-1 text-sm text-ink-secondary">Mã Customer của bạn: <strong>#{accountId}</strong></p>
      </div>
      {canRegister && !registration && !opened && !previous.loading && !readError &&
        <Button variant="primary" onClick={() => { reset(); setOpened(true); }}>Đăng ký đội</Button>}
    </div>
    <DataPanel loading={previous.loading && !created} error={readError} refresh={previous.refresh}>
      {registration ? <div role="status"><InlineBanner
        tone={registration.registrationStatus === 'confirmed' ? 'success' : 'info'}
        title={`Đội #${registration.teamNo} · ${registrationLabels[registration.registrationStatus] ?? registration.registrationStatus}`} /></div>
        : !canRegister ? <p className="text-sm text-ink-secondary">Giải hiện ngoài thời gian nhận đăng ký.</p>
        : opened && <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Tên đội (tùy chọn)" maxLength={160} value={name}
              onChange={event => { setName(event.target.value); reset(); }} />
            <TextInput label="Mã Customer của đồng đội" inputMode="numeric" pattern="[1-9][0-9]{0,18}" required
              maxLength={19} value={partnerId} onChange={event => { setPartnerId(event.target.value); reset(); }} />
          </div>
          <p className="text-sm text-ink-secondary">Nhờ đồng đội gửi mã Customer hiển thị trên cùng trang giải.</p>
          {partner === accountId && <InlineBanner tone="warning" title="Chọn tài khoản khác mã Customer của bạn." />}
          {error != null && <div role="alert"><InlineBanner tone="danger" title={apiMessage(error)} /></div>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={pending} onClick={() => setOpened(false)}>Hủy</Button>
            <Button type="submit" variant="primary" loading={pending} disabled={!partner || partner === accountId}>Gửi đăng ký</Button>
          </div>
        </form>}
    </DataPanel>
  </section>;
}

function PublishedDetail({ id, account }: { id: string; account: Account | null }) {
  const result = useJson<Tournament>(`/tournaments/${encodeURIComponent(id)}`);
  const tournament = result.data;
  return <div className="mx-auto max-w-6xl space-y-5 px-4 py-8">
    <Link className="text-sm font-semibold text-brand hover:underline" to="/tournaments">Quay lại danh sách giải</Link>
    <DataPanel {...result}>
      {tournament && <>
        <header className="space-y-3 rounded-card bg-brand-deep p-6 text-white sm:p-8">
          <Label status={tournament.status} />
          <h1 className="text-2xl font-bold sm:text-3xl">Giải Pickleball đôi #{tournament.tournamentId}</h1>
          <p className="text-sm text-white/80">Chi nhánh #{tournament.branchId}</p>
        </header>
        <section className="card-surface space-y-4 p-5"><h2 className="font-semibold">Thông tin giải</h2>
          <TournamentFacts tournament={tournament} /></section>
        {account?.role === 'customer' ? (
          <TeamRegistrationForm key={id + ':' + account.accountId}
            accountId={account.accountId} tournament={tournament} />
        ) : !account ? (
          <section className="card-surface p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold text-ink">Đăng ký tham gia giải đấu</h2>
              <p className="text-sm text-ink-secondary mt-0.5">Đăng nhập tài khoản hội viên để đăng ký đội đôi cho giải đấu này.</p>
            </div>
            <Link to={tv2DemoLoginPath} state={{ fromTournament: true, registrationTournamentId: id }}>
              <Button variant="primary">Đăng nhập để đăng ký</Button>
            </Link>
          </section>
        ) : null}
      </>}
    </DataPanel>
  </div>;
}

export function PublishedTournamentListPage() {
  return <PublishedList />;
}

export function PublishedTournamentDetailPage() {
  const { id = '' } = useParams();
  const session = useOptionalFoundationSession();
  return <PublishedDetail id={id} account={session?.account ?? null} />;
}
