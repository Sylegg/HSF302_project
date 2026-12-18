import { useVenueClock } from '../utils/useVenueClock';
import { futureSlot } from '../utils/inputValidation';
import { Time24Input } from '../components/ui/Time24Input';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, CalendarDays, Plus, Users } from 'lucide-react';
import { api, ApiError, apiMessage } from '../api/tv2';
import type { Account, BranchOption, Court, Page } from '../api/tv2';
import { useBranchScope } from '../context/BranchScope';
import { Button, InlineBanner, SelectInput, Stepper, Tabs, TextInput } from '../components/ui/Primitives';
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
  dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23', timeZone: 'Asia/Ho_Chi_Minh',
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
  const instant = Date.parse(value + '+07:00');
  return Number.isFinite(instant) ? new Date(instant).toISOString().replace('.000Z', 'Z') : null;
}

function initialDraft(initial?: Tournament): Draft {
  return { maxTeams: initial ? String(initial.maxTeams) : '8', start: toInput(initial?.registrationStart),
    end: toInput(initial?.registrationEnd), prize: initial?.prizeDescription ?? '' };
}

function RegistrationDateTime({ label, value, onChange, min, original }: {
  min: string; original: string;
  label: string; value: string; onChange: (value: string) => void;
}) {
  const [date, time = ''] = value.split('T');
  const retained = value === original && date && date < min;
  return <div className="min-w-0 space-y-2">
    <TextInput label={label} type="date" min={min} max="9999-12-31" value={retained ? '' : date}
      hint={retained ? 'Đang giữ mốc cũ ' + value.replace('T', ' ') : undefined}
      onChange={event => onChange(event.target.value ? event.target.value + 'T' + time : '')}/>
    <Time24Input compact seconds disabled={!date || !!retained} label={label} value={time}
      onChange={next => onChange(date + 'T' + next)}/>
  </div>;
}

function DraftForm({ initial, onSave, onCancel, busy }: {
  initial?: Tournament; onSave: (payload: DraftRequest) => Promise<void>; onCancel: () => void; busy: boolean;
}) {
  const {today} = useVenueClock();
  const original = initialDraft(initial);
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
    if (!Number.isInteger(maxTeams) || maxTeams < 2 || maxTeams > 2147483647) {
      setError('Số đội tối đa phải là số nguyên từ 2 đến 2.147.483.647.');
      return;
    }
    // The editor shows seconds. Keep stored milliseconds for unchanged timestamps.
    const registrationStart = draft.start === original.start ? initial?.registrationStart ?? null : registrationInstant(draft.start);
    const registrationEnd = draft.end === original.end ? initial?.registrationEnd ?? null : registrationInstant(draft.end);
    if ((draft.start && !registrationStart) || (draft.end && !registrationEnd)) {
      setError('Nhập đủ ngày và giờ đăng ký.');
      return;
    }
    if ((registrationStart && draft.start !== original.start && Date.parse(registrationStart) <= Date.now())
        || (registrationEnd && draft.end !== original.end && Date.parse(registrationEnd) <= Date.now())) {
      setError('Mốc đăng ký mới phải sau thời điểm hiện tại.');
      return;
    }
    if (Boolean(registrationStart) !== Boolean(registrationEnd) ||
        (registrationStart && registrationEnd && Date.parse(registrationStart) >= Date.parse(registrationEnd))) {
      setError('Nhập đủ hai mốc đăng ký và chọn mốc mở trước mốc đóng.');
      return;
    }
    await onSave({ maxTeams, registrationStart, registrationEnd, prizeDescription: draft.prize.trim() || null });
  }
  return <form onSubmit={submit} className="card-surface space-y-4 p-5">
    <h2 className="font-semibold text-ink">{initial ? `Cấu hình giải #${initial.tournamentId}` : 'Tạo bản nháp'}</h2>
    <div className="grid gap-4 sm:grid-cols-3">
      <TextInput label="Số đội tối đa" type="number" min={2} max={2147483647} hint="Tối thiểu 2 đội." required value={draft.maxTeams} onChange={e => set('maxTeams', e.target.value)} />
      <RegistrationDateTime label="Mở đăng ký (UTC+7)" value={draft.start} min={today} original={original.start} onChange={value => set('start', value)} />
      <RegistrationDateTime label="Đóng đăng ký (UTC+7)" value={draft.end} min={draft.start.slice(0, 10) > today ? draft.start.slice(0, 10) : today} original={original.end} onChange={value => set('end', value)} />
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
  const [workspaceTab, setWorkspaceTab] = useState('overview');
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
      <h1 className="text-2xl font-semibold text-ink sm:text-[28px]">Quản lý giải đấu</h1>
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
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-brand-deep p-5 text-white">
            <div className="space-y-2">
              <Label status={selected.status} />
              <h2 className="text-xl font-bold">Giải Pickleball đôi #{selected.tournamentId}</h2>
              <p className="text-sm text-white/85">{nameOf(selected.branchId)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {editable && <>
                <Button variant="secondary" disabled={busy} onClick={() => { setEditing(selected); clearFeedback(); }}>Chỉnh sửa</Button>
                <Button variant="danger" disabled={busy || Boolean(editing)}
                  onClick={() => setAction({ type: 'delete', tournament: selected })}>Xóa giải</Button>
              </>}
              {adminMode && selected.status === 'draft' &&
                <Button variant="primary" disabled={busy || Boolean(editing) || selected.maxTeams < 2}
                  onClick={() => setAction({ type: 'publish', tournament: selected })}>Công bố</Button>}
              {selected.status === 'registration_open' &&
                <Button variant="secondary" disabled={busy} onClick={() => setAction({ type: 'close-registration', tournament: selected })}>Đóng đăng ký</Button>}
              {selected.status !== 'draft' && selected.status !== 'cancelled' &&
                <Button variant="secondary" disabled={busy} onClick={() => setPreviewId(selected.tournamentId)}>Xem chi tiết giải</Button>}
            </div>
          </div>
          <Tabs tabs={[{ id: 'overview', label: 'Thông tin giải' }, { id: 'bracket', label: 'Nhánh đấu & vận hành' }]}
            activeId={workspaceTab} onChange={setWorkspaceTab} />
          {workspaceTab === 'overview' ? <div className="space-y-5">
            {selected.status !== 'cancelled' && <Stepper
              steps={['Bản nháp', 'Mở đăng ký', 'Đóng đăng ký', 'Đang diễn ra', 'Kết thúc']}
              currentStep={statusSteps[selected.status]} />}
            {selected.status === 'draft' && selected.maxTeams < 2 && <InlineBanner tone="warning"
              title="Chỉnh số đội tối đa lên ít nhất 2 trước khi công bố." />}
            <TournamentFacts tournament={selected} />
          </div> : <ManagedBracket key={selected.tournamentId} tournament={selected} onChange={list.refresh} />}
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
  const {today} = useVenueClock();
  const ops = scope('ops', tournament.branchId);
  const base = `${ops}/${tournament.tournamentId}`;
  const detail = useJson<Tournament>(base);
  const courts = useList<Court>(ops.replace(/\/tournaments$/, '/courts'));
  const { pending, error, write } = useWrite();
  const event = detail.data ?? tournament;

  /** Gửi thao tác giải đấu với CSRF và tải lại nhánh đã lưu. */
  function submit(path: string, payload?: unknown) {
    void write(() => api(base + path, 'POST', payload), () => { detail.refresh(); onChange(); });
  }

  return <section className="space-y-4 border-t pt-4">
    <div className="flex items-center justify-between gap-3">
      <h3 className="font-semibold">Nhánh đấu</h3>
      {event.status === 'registration_closed' && <Button disabled={pending} onClick={() => submit('/bracket')}>Xếp nhánh</Button>}
    </div>
    {error != null && <div role="alert"><InlineBanner tone="danger" title={apiMessage(error)} /></div>}
    <DataPanel {...detail}>
      <BracketRounds matches={event.matches} renderMatch={match => <MatchCard match={match} today={today}
        courts={(courts.data ?? []).filter(court => court.courtStatus === 'active')}
        pending={pending} submit={submit} />} />
    </DataPanel>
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
        <ol className="space-y-3">{matches.filter(match => match.roundNo === round).map(match =>
          <li key={match.matchNo}>{renderMatch(match)}</li>)}</ol>
      </li>)}
    </ol>
  </div>;
}

/** Hiện trận, kết quả và các thao tác hợp lệ theo trạng thái máy chủ. */
function MatchCard({ match, courts = [], pending, submit, today }: { match: Match; today?: string; courts?: Court[]; pending?: boolean;
  submit?: (path: string, payload: unknown) => void }) {
  const [scheduleError, setScheduleError] = useState('');
  const path = `/matches/${match.matchNo}`;

  /** Đọc khung giờ địa phương và sân từ biểu mẫu xếp lịch. */
  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const start = String(form.get('startTime'));
    if (!futureSlot(String(form.get('date')), start) || start >= String(form.get('endTime'))) {
      setScheduleError('Chọn giờ bắt đầu trong tương lai và giờ kết thúc sau giờ bắt đầu.');
      return;
    }
    setScheduleError('');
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
        Đội #{team}{team === match.winnerTeamNo && ' · Thắng'}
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
        <label className="grid gap-1">Ngày<input type="date" name="date" min={today} required /></label>
        <div className="min-w-28 flex-1"><Time24Input label="Bắt đầu" name="startTime" /></div>
        <div className="min-w-28 flex-1"><Time24Input label="Kết thúc" name="endTime" /></div>
        {scheduleError && <p role="alert" className="text-sm text-state-danger">{scheduleError}</p>}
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
  const [page, setPage] = useState(0);
  const list = useJson<Page<Tournament>>(`/tournaments?page=${page}&size=20`);
  const branches = useList<BranchOption>('/branches');
  const [status, setStatus] = useState('');
  const [branch, setBranch] = useState('');
  const items = (list.data?.items ?? []).filter(item => (!status || status === item.status) && (!branch || branch === item.branchId));

  return <div className="mx-auto max-w-[1320px] space-y-6 px-4 py-8 sm:px-6">
    <header>
      <h1 className="text-2xl font-semibold text-ink sm:text-[28px]">Giải đấu Đôi Pickleball Cộng đồng</h1>
      <p className="mt-1 text-sm text-ink-secondary">Xem lịch thi đấu, nhánh đấu và đăng ký đội đôi theo chi nhánh.</p>
    </header>
    <section className="card-surface grid max-w-2xl gap-4 p-4 sm:grid-cols-2">
      <SelectInput label="Chi nhánh trên trang" value={branch} onChange={event => setBranch(event.target.value)}
        options={[{ value: '', label: 'Tất cả chi nhánh' }, ...(branches.data ?? []).map(item => ({ value: item.branchId, label: item.name }))]} />
      <SelectInput label="Trạng thái trên trang" value={status} onChange={event => setStatus(event.target.value)}
        options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(statusLabels).filter(([key]) => !['draft', 'cancelled'].includes(key))
          .map(([value, label]) => ({ value, label }))]} />
    </section>
    <DataPanel {...list}>
      {items.length === 0 ? <EmptyStateBox title="Chưa có giải phù hợp trên trang này" description="Thử đổi bộ lọc hoặc quay lại sau khi có giải được công bố." /> : <div className="grid gap-6 md:grid-cols-2">
        {items.map(item => <article className="card-surface interactive-lift flex flex-col overflow-hidden" key={item.tournamentId}>
          <div className="flex min-h-32 flex-col justify-between gap-4 bg-brand-deep p-5 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label status={item.status} />
              <span className="text-xs font-semibold text-white/85">Đôi loại trực tiếp</span>
            </div>
            <h2 className="flex items-center gap-2 text-lg font-bold"><Award className="h-5 w-5" aria-hidden="true" />Giải Pickleball đôi #{item.tournamentId}</h2>
          </div>
          <div className="flex flex-1 flex-col gap-4 p-5">
            <p className="text-sm font-semibold text-ink">{branches.data?.find(option => option.branchId === item.branchId)?.name ?? `Chi nhánh #${item.branchId}`}</p>
            <TournamentFacts tournament={item} />
            <Link className="mt-auto block rounded-control bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover"
              to={`/tournaments/${item.tournamentId}`}>{item.status === 'registration_open' ? 'Xem giải và đăng ký' : 'Xem chi tiết'}</Link>
          </div>
        </article>)}
      </div>}
      {list.data && list.data.totalItems > list.data.size && <div className="mt-4 flex items-center gap-3">
        <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</Button>
        <span className="text-sm">Trang {page + 1}</span>
        <Button variant="secondary" disabled={(page + 1) * list.data.size >= list.data.totalItems} onClick={() => setPage(page + 1)}>Trang sau</Button>
      </div>}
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

function registrationIsOpen(tournament: Tournament) {
  const now = Date.now();
  return tournament.status === 'registration_open'
    && (!tournament.registrationStart || Date.parse(tournament.registrationStart) <= now)
    && (!tournament.registrationEnd || Date.parse(tournament.registrationEnd) > now);
}

function TeamRegistrationForm({ tournament, onCancel }: { tournament: Tournament; onCancel: () => void }) {
  const base = `/tournaments/${encodeURIComponent(tournament.tournamentId)}`;
  const previous = useJson<TeamRegistration>(`${base}/team-registration`);
  const { pending, error, reset, write } = useWrite();
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [created, setCreated] = useState<TeamRegistration>();
  const registration = created ?? previous.data;
  const readError = previous.error instanceof ApiError && previous.error.status === 404
    ? undefined : previous.error;
  const canRegister = registrationIsOpen(tournament);
  const showForm = canRegister && !registration && !previous.loading && !readError;
  useEffect(() => {
    if (showForm) formRef.current?.querySelector<HTMLInputElement>('input[type="tel"]')?.focus();
  }, [showForm]);
  const phone = partnerPhone.replace(/\s+/g, '');
  const validPhone = /^(?:0\d{9}|\+[1-9]\d{1,14})$/.test(phone);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRegister || !validPhone) return;
    void write(async () => {
      const result = await api<TeamRegistration>(`${base}/teams`, 'POST', {
        teamName: name.trim() || null,
        partnerPhone: phone,
      });
      setCreated(result);
    }, () => {
      setName('');
      setPartnerPhone('');
    });
  }

  return <section className="card-surface space-y-4 p-5" aria-labelledby="team-registration-heading">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 id="team-registration-heading" className="font-semibold text-ink">Đăng ký đội đôi</h2>
        <p className="mt-1 text-sm text-ink-secondary">Dùng số điện thoại đã đăng ký tài khoản của đồng đội.</p>
      </div>
    </div>
    <DataPanel loading={previous.loading && !created} error={readError} refresh={previous.refresh}>
      {registration ? <div role="status"><InlineBanner
        tone={registration.registrationStatus === 'confirmed' ? 'success' : 'info'}
        title={`Đội #${registration.teamNo} · ${registrationLabels[registration.registrationStatus] ?? registration.registrationStatus}`} /></div>
        : !canRegister ? <p className="text-sm text-ink-secondary">Giải hiện ngoài thời gian nhận đăng ký.</p>
        : <form ref={formRef} onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Tên đội (tùy chọn)" maxLength={160} value={name}
              onChange={event => { setName(event.target.value); reset(); }} />
            <TextInput label="Số điện thoại đồng đội" type="tel" autoComplete="off" required
              maxLength={24} value={partnerPhone} onChange={event => { setPartnerPhone(event.target.value); reset(); }} />
          </div>
          {phone.length > 0 && !validPhone && <p className="text-sm text-ink-secondary">Nhập số Việt Nam 10 chữ số hoặc số có mã quốc gia.</p>}
          {error != null && <div role="alert"><InlineBanner tone="danger" title={apiMessage(error)} /></div>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>Hủy</Button>
            <Button type="submit" variant="primary" loading={pending} disabled={!validPhone}>Gửi đăng ký</Button>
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
  const [tab, setTab] = useState('bracket');
  const registrationPanel = useRef<HTMLDivElement>(null);
  const { nameOf } = useBranchScope();
  const result = useJson<Tournament>(`/tournaments/${encodeURIComponent(id)}`);
  const tournament = result.data;
  const branchName = tournament
    ? branches?.find(branch => branch.branchId === tournament.branchId)?.name ?? nameOf(tournament.branchId)
    : undefined;

  function focusRegistration() {
    const panel = registrationPanel.current;
    if (!panel) return;
    const field = panel.querySelector<HTMLInputElement>('input[type="tel"]');
    (field ?? panel).focus();
  }

  useEffect(() => {
    if (tab === 'registration') focusRegistration();
  }, [tab]);

  function openRegistration() {
    if (tab === 'registration') focusRegistration();
    else setTab('registration');
  }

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
        <header className="flex flex-col justify-between gap-5 rounded-card bg-brand-deep p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div className="space-y-3">
            <Label status={tournament.status} />
            <h3 className="text-xl font-bold sm:text-2xl">Giải Pickleball đôi #{tournament.tournamentId}</h3>
            <p className="text-sm text-white/85">{branchName}</p>
          </div>
          <div className="rounded-control border border-white/20 bg-white/10 p-4">
            <p className="text-sm">Quy mô nhánh</p>
            <p className="text-lg font-bold">{tournament.maxTeams} đội tối đa</p>
            {registrationIsOpen(tournament) && (!account || account.role === 'customer') &&
              <Button className="mt-3" variant="accent-dark" onClick={openRegistration}>Đăng ký đội đôi</Button>}
          </div>
        </header>
        <Tabs key={id} activeId={tab} onChange={setTab} tabs={[
          { id: 'bracket', label: 'Sơ đồ thi đấu' },
          { id: 'registration', label: 'Đăng ký của tôi' },
          { id: 'schedule', label: 'Lịch & kết quả trận' },
          { id: 'info', label: 'Thông tin giải' },
        ]} />
        {tab === 'bracket' && <section className="card-surface p-5">
          <BracketRounds matches={tournament.matches} renderMatch={match => <MatchCard match={match} />} />
        </section>}
        {tab === 'schedule' && <section className="card-surface space-y-4 p-5">
          {tournament.matches.some(match => match.startsAt) ? <div className="grid gap-4 sm:grid-cols-2">
            {tournament.matches.filter(match => match.startsAt)
              .sort((left, right) => Date.parse(left.startsAt!) - Date.parse(right.startsAt!))
              .map(match => <MatchCard key={match.matchNo} match={match} />)}
          </div> : <p className="text-sm text-ink-secondary">Chưa có trận nào được xếp lịch.</p>}
        </section>}
        {tab === 'info' && <section className="card-surface p-5"><TournamentFacts tournament={tournament} /></section>}
        {tab === 'registration' && <div ref={registrationPanel} tabIndex={-1} aria-label="Đăng ký đội đôi">
          {account?.role === 'customer' ? (
          <TeamRegistrationForm key={id + ':' + account.accountId} tournament={tournament}
            onCancel={() => setTab('bracket')} />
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
          ) : <p className="text-sm text-ink-secondary">Chức năng đăng ký dành cho tài khoản khách hàng.</p>}
        </div>}
      </div>}
    </DataPanel>
  </Modal>;
}

export function PublishedTournamentListPage() {
  return <PublishedList />;
}
