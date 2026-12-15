import { useState } from 'react';
import { Pagination, usePagination } from '../components/domain/Pagination';
import { useApp } from '../context/AppContext';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, CalendarDays, Plus, Users } from 'lucide-react';
import { api, ApiError, apiMessage } from '../api/tv2';
import type { Account, BranchOption, Court, Page } from '../api/tv2';
import { useBranchScope } from '../context/BranchScope';
import { Button, InlineBanner, SelectInput, Stepper, TextInput } from '../components/ui/Primitives';
import { ConfirmModal, EmptyStateBox, Modal } from '../components/ui/Overlays';
import { useOptionalFoundationSession } from '../context/foundationSessionContext';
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
  matches: Match[];
};
type Match = { courtCode?: string | null; matchNo: number; roundNo: number; teamNos: number[]; startsAt: string | null;
  endsAt: string | null; status: string; winnerTeamNo: number | null; score: string | null };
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
const registrationTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh', hourCycle: 'h23',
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
    ? <>{registrationTime.format(new Date(tournament.registrationStart))} – {registrationTime.format(new Date(tournament.registrationEnd))}</>
    : <>Chưa đặt mốc giờ</>;
}

function toInput(value?: string | null) {
  return value ? new Date(Date.parse(value) + 7 * 60 * 60 * 1000).toISOString().slice(0, 19) : '';
}

function registrationInstant(value: string) {
  return value ? new Date(value.slice(0, 19) + '+07:00').toISOString().replace('.000Z', 'Z') : null;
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
    const registrationStart = registrationInstant(draft.start);
    const registrationEnd = registrationInstant(draft.end);
    if (Boolean(registrationStart) !== Boolean(registrationEnd) ||
        (registrationStart && registrationEnd && registrationStart >= registrationEnd)) {
      setError('Nhập đủ hai mốc đăng ký và chọn mốc mở trước mốc đóng.');
      return;
    }
    await onSave({ maxTeams, registrationStart, registrationEnd, prizeDescription: draft.prize.trim() || null });
  }
  return <form onSubmit={submit} className="card-surface space-y-4 p-5">
    <h2 className="font-semibold text-ink">{initial ? `Cấu hình giải #${initial.tournamentId}` : 'Tạo bản nháp'}</h2>
    <div className="grid gap-4 sm:grid-cols-3">
      <TextInput label="Số đội tối đa" type="number" min={1} required value={draft.maxTeams} onChange={e => set('maxTeams', e.target.value)} />
      <TextInput label="Mở đăng ký (UTC+7)" type="datetime-local" step="1" value={draft.start} onChange={e => set('start', e.target.value.slice(0, 19))} />
      <TextInput label="Đóng đăng ký (UTC+7)" type="datetime-local" step="1" value={draft.end} onChange={e => set('end', e.target.value.slice(0, 19))} />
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
  const { branchId } = useBranchScope();
  return <BranchOperations key={branchId} account={account} adminMode={adminMode} />;
}

function BranchOperations({ account, adminMode }: { account: Account; adminMode: boolean }) {
  const admin = account.role === 'admin';
  const { catalog: branchOptions, branchId, chooseBranch, nameOf } = useBranchScope();
  const path = branchId ? scope(adminMode ? 'admin' : 'ops', branchId) : null;
  const [page, setPage] = useState(0);
  const list = useJson<Page<Tournament>>(path ? `${path}?page=${page}&size=20` : null);
  const [selectedId, setSelectedId] = useState('');
  const selected = list.data?.items.find(item => item.tournamentId === selectedId) ?? list.data?.items[0];
  const editable = adminMode && (selected?.status === 'draft' || selected?.status === 'registration_closed');
  const [editing, setEditing] = useState<'new' | Tournament | null>(null);
  const [action, setAction] = useState<PendingAction | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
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
        {adminMode && <Button variant="primary" disabled={!branchId || busy} leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => { setEditing('new'); clearFeedback(); }}>Tạo giải đấu</Button>}
      </div>
    </header>
    <section className="card-surface space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {admin ? <DataPanel {...branchOptions}>
          <SelectInput label="Chi nhánh" value={branchId} disabled={busy}
            options={[...(!branchId ? [{ value: '', label: 'Chọn chi nhánh' }] : []),
              ...(branchOptions.data ?? []).map(item => ({ value: item.branchId, label: item.name }))]}
            onChange={event => chooseBranch(event.target.value)} />
        </DataPanel> : <p className="text-sm font-semibold text-ink">{branchId ? nameOf(branchId) : 'Chưa được phân công chi nhánh'}</p>}
        <SelectInput label="Giải đấu" value={selected?.tournamentId ?? ''} disabled={busy || !selected}
          options={(list.data?.items ?? []).map(item => ({ value: item.tournamentId,
            label: `Giải #${item.tournamentId} · ${statusLabels[item.status]}` }))}
          onChange={event => { setSelectedId(event.target.value); setEditing(null); clearFeedback(); }} />
      </div>
      {list.data && <Pagination page={page} size={list.data.size} total={list.data.totalItems} disabled={busy}
        onChange={next => { setEditing(null); clearFeedback(); setPage(next); }} />}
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
                <Button variant="secondary" disabled={busy} onClick={() => setPreviewId(selected.tournamentId)}>Xem chi tiết giải</Button>}
            </div>
          </div>
          {selected.status !== 'cancelled' && <Stepper
            steps={['Bản nháp', 'Mở đăng ký', 'Đóng đăng ký', 'Đang diễn ra', 'Kết thúc']}
            currentStep={statusSteps[selected.status]} />}
          <TournamentFacts tournament={selected} />
          <ManagedBracket key={selected.tournamentId} tournament={selected} onChange={list.refresh} />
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
    {previewId && <PublishedTournamentDetailModal id={previewId} onClose={() => setPreviewId(null)} />}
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

/** Đọc nhánh từ REST và làm mới dữ liệu sau mỗi thao tác vận hành. */
function ManagedBracket({ tournament, onChange }: { tournament: Tournament; onChange: () => void }) {
  const ops = scope('ops', tournament.branchId);
  const base = `${ops}/${tournament.tournamentId}`;
  const detail = useJson<Tournament>(base);
  const courts = useList<Court>(ops.replace(/\/tournaments$/, '/courts'));
  const { pending, error, write } = useWrite();
  const { addToast } = useApp();
  const event = detail.data ?? tournament;

  /** Gửi thao tác giải đấu với CSRF và tải lại nhánh đã lưu. */
  function submit(path: string, payload?: unknown) {
    void write(() => api(base + path, 'POST', payload), () => {
      addToast(path === '/bracket' ? 'Đã xếp nhánh.' : path.endsWith('/schedule') ? 'Đã lưu lịch trận.' : 'Đã lưu kết quả.', 'success');
      detail.refresh();
      onChange();
    });
  }

  return <section className="space-y-4 border-t pt-4">
    <div className="flex items-center justify-between gap-3">
      <h3 className="font-semibold">Nhánh đấu</h3>
      {event.status === 'registration_closed' && <Button disabled={pending} onClick={() => submit('/bracket')}>Xếp nhánh</Button>}
    </div>
    {error != null && <div role="alert"><InlineBanner tone="danger" title={apiMessage(error)} /></div>}
    <DataPanel {...detail}>
      <TournamentResult tournament={event} />
      <BracketRounds matches={event.matches} renderMatch={match => <MatchCard match={match}
        courts={(courts.data ?? []).filter(court => court.courtStatus === 'active')}
        pending={pending} submit={submit} />} />
    </DataPanel>
  </section>;
}

/** Hiển thị kết quả chung kết đã được máy chủ xác nhận. */
function TournamentResult({ tournament }: { tournament: Tournament }) {
  if (tournament.status !== 'completed') return null;
  const lastRound = Math.max(...tournament.matches.map(match => match.roundNo));
  const finals = tournament.matches.filter(match => match.roundNo === lastRound);
  const final = finals.length === 1 ? finals[0] : undefined;
  if (!final || final.teamNos.length !== 2 || final.winnerTeamNo == null) return null;
  const runnerUp = final.teamNos.find(team => team !== final.winnerTeamNo);
  if (runnerUp == null || !final.teamNos.includes(final.winnerTeamNo)) return null;

  return <section aria-label="Kết quả chung kết" className="rounded-card border border-brand bg-brand-soft p-5">
    <h2 className="flex items-center gap-2 font-semibold text-brand">
      <Award className="h-5 w-5" aria-hidden="true" /> Kết quả chung kết
    </h2>
    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
      <div><dt className="text-ink-secondary">Vô địch</dt><dd className="font-bold">Đội #{final.winnerTeamNo}</dd></div>
      <div><dt className="text-ink-secondary">Á quân</dt><dd className="font-semibold">Đội #{runnerUp}</dd></div>
      <div><dt className="text-ink-secondary">Tỉ số</dt><dd className="font-semibold num-tabular">{final.score ?? '—'}</dd></div>
    </dl>
  </section>;
}

/** Nhóm trận theo vòng và cho phép cuộn ngang khi màn hình hẹp. */
function BracketRounds({ matches, renderMatch }: { matches: Match[]; renderMatch: (match: Match) => React.ReactNode }) {
  const rounds = [...new Set(matches.map(match => match.roundNo))].sort((a, b) => a - b);
  if (!rounds.length) return <p className="text-sm text-ink-secondary">Giải chưa có nhánh đấu.</p>;

  return <div tabIndex={0} role="region" aria-label="Nhánh đấu theo vòng"
    className="overflow-x-auto rounded-card border border-line bg-surface-muted p-4 focus-visible:outline-brand">
    <ol className="flex min-w-max items-stretch gap-4">
      {rounds.map(round => <li key={round} className="w-[min(78vw,22rem)] space-y-3">
        <h4 className="text-sm font-semibold text-ink">Vòng {round}</h4>
        <BracketMatchList matches={matches.filter(match => match.roundNo === round)} renderMatch={renderMatch} />
      </li>)}
    </ol>
  </div>;
}

/** Phân trang các trận trong cùng một vòng. */
function BracketMatchList({ matches, renderMatch }: { matches: Match[]; renderMatch: (match: Match) => React.ReactNode }) {
  const { items, controls } = usePagination(matches, 4);
  return <>
    <ol className="space-y-3">{items.map(match => <li key={match.matchNo}>{renderMatch(match)}</li>)}</ol>
    {matches.length > controls.size && <Pagination {...controls} />}
  </>;
}

/** Hiện trận, kết quả và các thao tác hợp lệ theo trạng thái máy chủ. */
function MatchCard({ match, courts = [], pending, submit }: { match: Match; courts?: Court[]; pending?: boolean;
  submit?: (path: string, payload: unknown) => void }) {
  const path = `/matches/${match.matchNo}`;

  /** Đọc khung giờ địa phương và sân từ biểu mẫu xếp lịch. */
  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit?.(path + '/schedule', Object.fromEntries(form));
  }

  /** Gửi điểm số và mã đội thắng đã chọn. */
  function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit?.(path + '/result', { score: form.get('score'), winnerTeamNo: Number(form.get('winnerTeamNo')) });
  }

  return <article className="card-surface space-y-3 p-4 num-tabular">
    <h5 className="font-semibold">Trận #{match.matchNo}{match.courtCode && ' · Sân '+match.courtCode}</h5>
    <ul className="divide-y divide-line rounded-control border border-line">
      {match.teamNos.map(team => <li key={team} className={`px-3 py-2 text-sm ${team === match.winnerTeamNo ? 'bg-brand-soft font-semibold text-brand' : ''}`}>
        Đội #{team}{match.winnerTeamNo != null && (team === match.winnerTeamNo ? ' · Thắng' : ' · Thua')}
      </li>)}
      {match.teamNos.length < 2 && <li className="px-3 py-2 text-sm text-ink-secondary">Chờ đội vào vòng</li>}
    </ul>
    {match.startsAt && match.endsAt && <p className="text-sm text-ink-secondary">{dateTime.format(new Date(match.startsAt))} – {dateTime.format(new Date(match.endsAt))}</p>}
    {match.score && <p className="text-sm">Điểm · {match.score}</p>}
    {submit && match.teamNos.length === 2 && (match.status === 'unscheduled' || (match.status === 'scheduled' && match.startsAt && Date.parse(match.startsAt)>Date.now())) &&
      <form className="flex flex-wrap items-end gap-2" onSubmit={schedule}>
        <label className="grid gap-1">Sân<select name="courtId" required defaultValue="">
          <option value="" disabled>Chọn sân</option>{courts.map(court => <option key={court.courtId} value={court.courtId}>{court.courtCode}</option>)}
        </select></label>
        <label className="grid gap-1">Ngày<input type="date" name="date" required /></label>
        <label className="grid gap-1">Bắt đầu<input type="time" name="startTime" required /></label>
        <label className="grid gap-1">Kết thúc<input type="time" name="endTime" required /></label>
        <Button type="submit" disabled={pending}>{match.status === 'scheduled' ? 'Đổi lịch' : 'Xếp lịch'}</Button>
      </form>}
    {submit && (match.status !== 'scheduled' || (match.startsAt && Date.parse(match.startsAt)<=Date.now())) && ['scheduled', 'in_play', 'result_recorded', 'finalized'].includes(match.status) &&
      <form className="flex flex-wrap items-end gap-2" onSubmit={record}>
        <label className="grid gap-1">Đội thắng<select name="winnerTeamNo" defaultValue={match.winnerTeamNo ?? ''} required>
          <option value="" disabled>Chọn đội</option>{match.teamNos.map(team => <option key={team} value={team}>Đội #{team}</option>)}
        </select></label>
        <label className="grid gap-1">Điểm<input name="score" defaultValue={match.score ?? ''} maxLength={1000} required /></label>
        <Button type="submit" disabled={pending}>Lưu kết quả</Button>
      </form>}
  </article>;
}

export function ManageTournamentLifecyclePage({ adminMode = false }: { adminMode?: boolean }) {
  return <Access roles={adminMode ? ['admin'] : ['admin', 'staff']}>
    {account => <Operations key={account.accountId + ':' + adminMode} account={account} adminMode={adminMode} />}
  </Access>;
}

function PublishedList() {
  const { id: detailId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const list = useList<Tournament>('/tournaments');
  const branches = useList<BranchOption>('/branches');
  const [status, setStatus] = useState('');
  const [branch, setBranch] = useState('');
  const filtered = (list.data ?? []).filter(item => (!status || status === item.status) && (!branch || branch === item.branchId));
  const { items, controls } = usePagination(filtered, 8);

  return <div className="mx-auto max-w-6xl space-y-5 px-4 py-8">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold text-ink sm:text-[28px]">Giải đấu Pickleball đôi</h1>
    </header>
    <section className="card-surface grid gap-4 p-4 sm:grid-cols-2">
      <SelectInput label="Chi nhánh" value={branch} onChange={event => { setBranch(event.target.value); controls.onChange(0); }}
        options={[{ value: '', label: 'Tất cả chi nhánh' }, ...(branches.data ?? []).map(item => ({ value: item.branchId, label: item.name }))]} />
      <SelectInput label="Trạng thái" value={status} onChange={event => { setStatus(event.target.value); controls.onChange(0); }}
        options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(statusLabels).filter(([key]) => !['draft', 'cancelled'].includes(key))
          .map(([value, label]) => ({ value, label }))]} />
    </section>
    <DataPanel {...list}>
      {items.length === 0 ? <EmptyStateBox title="Chưa có giải phù hợp" description="Thử đổi bộ lọc hoặc quay lại sau khi có giải được công bố." /> : <div className="grid gap-4 md:grid-cols-2">
        {items.map(item => <article className="card-surface flex h-full min-w-0 flex-col gap-4 p-5" key={item.tournamentId}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><Award className="h-5 w-5 text-brand" aria-hidden="true" />Giải #{item.tournamentId}</h2>
            <Label status={item.status} />
          </div>
          <p className="text-sm text-ink-secondary">{branches.data?.find(option => option.branchId === item.branchId)?.name ?? `Chi nhánh #${item.branchId}`}</p>
          <TournamentFacts tournament={item} />
          <Link className="mt-auto inline-flex self-start rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
            to={`/tournaments/${item.tournamentId}`}>Xem chi tiết</Link>
        </article>)}
      </div>}
      <Pagination {...controls} />
    </DataPanel>
    {detailId && <PublishedTournamentDetailModal id={detailId} branches={branches.data} onClose={() => navigate('/tournaments')} />}
  </div>;
}

export function PublishedTournamentHighlights({ branches }: { branches: BranchOption[] }) {
  const published = useJson<Page<Tournament>>('/tournaments?page=0&size=2');
  return <DataPanel {...published} empty={!published.data?.items.length}>
    <div className="grid gap-6 md:grid-cols-2">
      {published.data?.items.map(item => <article className="card-surface space-y-4 p-5" key={item.tournamentId}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">Giải #{item.tournamentId}</h3>
          <Label status={item.status} />
        </div>
        <p className="text-sm text-ink-secondary">{branches.find(branch => branch.branchId === item.branchId)?.name
          ?? `Chi nhánh #${item.branchId}`}</p>
        <TournamentFacts tournament={item} />
        <Link className="inline-flex text-sm font-semibold text-brand hover:underline"
          to={`/tournaments/${item.tournamentId}`}>Xem chi tiết giải</Link>
      </article>)}
    </div>
  </DataPanel>;
}

type TeamRegistration = { teamNo: number; registrationStatus: string };

const registrationLabels: Record<string, string> = {
  confirmed: 'Đã xác nhận',
  received: 'Đã nhận đăng ký',
  rejected: 'Đã từ chối',
  withdrawn: 'Đã rút đội',
  participation_ended: 'Đã kết thúc tham gia',
};

function TeamRegistrationForm({ tournament }: { tournament: Tournament }) {
  const base = `/tournaments/${encodeURIComponent(tournament.tournamentId)}`;
  const previous = useJson<TeamRegistration>(`${base}/team-registration`);
  const { pending, error, reset, write } = useWrite();
  const [opened, setOpened] = useState(false);
  const [name, setName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [firstPhone, setFirstPhone] = useState('');
  const [secondName, setSecondName] = useState('');
  const [secondPhone, setSecondPhone] = useState('');
  const [created, setCreated] = useState<TeamRegistration>();
  const registration = created ?? previous.data;
  const readError = previous.error instanceof ApiError && previous.error.status === 404
    ? undefined : previous.error;
  const now = Date.now();
  const canRegister = tournament.status === 'registration_open'
    && (!tournament.registrationStart || Date.parse(tournament.registrationStart) <= now)
    && (!tournament.registrationEnd || Date.parse(tournament.registrationEnd) > now);
  const duplicatePhone = Boolean(firstPhone.trim()) && firstPhone.replace(/\s+/g, '') === secondPhone.replace(/\s+/g, '');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRegister || duplicatePhone || !firstName.trim() || !secondName.trim()) return;
    void write(async () => {
      const result = await api<TeamRegistration>(`${base}/teams`, 'POST', {
        teamName: name.trim() || null,
        members: [
          { name: firstName.trim(), phone: firstPhone },
          { name: secondName.trim(), phone: secondPhone },
        ],
      });
      setCreated(result);
    }, () => setOpened(false));
  }

  return <section className="card-surface space-y-4 p-5" aria-labelledby="team-registration-heading">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 id="team-registration-heading" className="font-semibold text-ink">Đăng ký đội đôi</h2>
      </div>
      {canRegister && !opened && !previous.loading && !readError &&
        <Button variant="primary" onClick={() => { reset(); setOpened(true); }}>Đăng ký đội</Button>}
    </div>
    <DataPanel loading={previous.loading && !created} error={readError} refresh={previous.refresh}>
      {registration ? <div role="status"><InlineBanner
        tone={registration.registrationStatus === 'confirmed' ? 'success' : 'info'}
        title={`Đội #${registration.teamNo} · ${registrationLabels[registration.registrationStatus] ?? registration.registrationStatus}`} /></div>
        : null}
      {!canRegister ? <p className="text-sm text-ink-secondary">Giải hiện ngoài thời gian nhận đăng ký.</p>
        : opened && <form onSubmit={submit} className="space-y-4">
          <TextInput label="Tên đội (tùy chọn)" maxLength={160} value={name}
            onChange={event => { setName(event.target.value); reset(); }} />
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { label: 'Thành viên 1', name: firstName, phone: firstPhone, setName: setFirstName, setPhone: setFirstPhone },
              { label: 'Thành viên 2', name: secondName, phone: secondPhone, setName: setSecondName, setPhone: setSecondPhone },
            ].map(member => <fieldset key={member.label} className="min-w-0 space-y-3 rounded-card border border-line p-4">
              <legend className="px-1 font-semibold text-ink">{member.label}</legend>
              <TextInput label="Họ và tên" maxLength={160} required value={member.name}
                onChange={event => { member.setName(event.target.value); reset(); }} />
              <TextInput label="Số điện thoại" type="tel" maxLength={24} required value={member.phone}
                onChange={event => { member.setPhone(event.target.value); reset(); }} />
            </fieldset>)}
          </div>
          <p className="text-sm text-ink-secondary">Dùng số điện thoại đã đăng ký CourtLine của từng thành viên.</p>
          {duplicatePhone && <InlineBanner tone="warning" title="Hai thành viên cần dùng số điện thoại khác nhau." />}
          {error != null && <div role="alert"><InlineBanner tone="danger" title={apiMessage(error)} /></div>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={pending} onClick={() => setOpened(false)}>Hủy</Button>
            <Button type="submit" variant="primary" loading={pending} disabled={duplicatePhone}>Gửi đăng ký</Button>
          </div>
        </form>}
    </DataPanel>
  </section>;
}

/** Hiển thị hộp thoại Popup chi tiết và kết quả giải đã công bố từ máy chủ. */
export function PublishedTournamentDetailModal({ id, branches, onClose }: {
  id: string; branches?: BranchOption[]; onClose: () => void;
}) {
  const session = useOptionalFoundationSession();
  const account = session?.account ?? null;
  const { nameOf } = useBranchScope();
  const result = useJson<Tournament>(`/tournaments/${encodeURIComponent(id)}`);
  const tournament = result.data;
  const branchName = tournament
    ? branches?.find(branch => branch.branchId === tournament.branchId)?.name ?? nameOf(tournament.branchId)
    : undefined;

  return <Modal
    open
    onClose={onClose}
    size="xl" height="tall"
    title={`Giải Pickleball đôi #${id}`}
    description={branchName}
    footer={<Button variant="secondary" onClick={onClose}>Đóng</Button>}
  >
    <DataPanel {...result}>
      {tournament && <div className="space-y-5">
        <header className="space-y-3 rounded-card bg-brand-deep p-6 text-white">
          <Label status={tournament.status} />
          <h3 className="text-xl font-bold sm:text-2xl">Giải Pickleball đôi #{tournament.tournamentId}</h3>
          <p className="text-sm text-white/80">{branchName}</p>
        </header>
        <section className="card-surface space-y-4 p-5"><h3 className="font-semibold">Thông tin giải</h3>
          <TournamentFacts tournament={tournament} /></section>
        <TournamentResult tournament={tournament} />
        {tournament.matches.length > 0 && <section className="card-surface space-y-4 p-5">
          <h3 className="font-semibold">Nhánh đấu và kết quả</h3>
          <BracketRounds matches={tournament.matches} renderMatch={match => <MatchCard match={match} />} />
        </section>}
        {account?.role === 'customer' ? (
          <TeamRegistrationForm key={id + ':' + account.accountId}
            tournament={tournament} />
        ) : !account ? (
          <section className="card-surface p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-semibold text-ink">Đăng ký tham gia giải đấu</h3>
              <p className="text-sm text-ink-secondary mt-0.5">Đăng nhập tài khoản hội viên để đăng ký đội đôi cho giải đấu này.</p>
            </div>
            <Link to="/login" state={{ registrationTournamentId: id }}>
              <Button variant="primary">Đăng nhập để đăng ký</Button>
            </Link>
          </section>
        ) : null}
      </div>}
    </DataPanel>
  </Modal>;
}

export function PublishedTournamentListPage() {
  return <PublishedList />;
}
