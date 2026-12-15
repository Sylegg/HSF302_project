import { useEffect, useState } from 'react';
import { Pagination, usePagination } from '../components/domain/Pagination';
import { useApp } from '../context/AppContext';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, CalendarDays, Plus, Users } from 'lucide-react';
import { api, ApiError, localDate, opsBranch } from '../api/tv2';
import type { Account, BranchOption, Court, CourtSchedule, Page } from '../api/tv2';
import { useBranchScope } from '../context/BranchScope';
import { Button, InlineBanner, SelectInput, Stepper, TextInput } from '../components/ui/Primitives';
import { ConfirmModal, EmptyStateBox, Modal } from '../components/ui/Overlays';
import { useOptionalFoundationSession } from '../context/foundationSessionContext';
import { Access, DataPanel, OperationError, useJson, useList, useWrite } from './tv2/Shared';
import { scheduleCellIsOpen, scheduleRangeIsFree } from './tv2/scheduleState';
import { timeToMinutes } from '../utils/format';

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
type MatchSchedule = { courtId: string; date: string; startTime: string; endTime: string };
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
  publish: { title: 'Công bố giải đấu?', description: 'Giải sẽ xuất hiện trong danh sách giải đã công bố.', label: 'Công bố', success: 'Đã công bố giải.', failure: 'Không thể công bố giải' },
  'close-registration': { title: 'Đóng đăng ký?', description: 'Giải sẽ chuyển sang trạng thái đã đóng đăng ký.', label: 'Đóng đăng ký', success: 'Đã đóng đăng ký.', failure: 'Không thể đóng đăng ký giải' },
  delete: { title: 'Xóa giải đấu?', description: 'Giải sẽ biến mất khỏi danh sách quản lý và trang công khai. Dữ liệu lịch sử được lưu lại.', label: 'Xóa giải', success: 'Đã xóa giải.', failure: 'Không thể xóa giải' },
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
  const date = new Date(value + '+07:00');
  return Number.isFinite(date.getTime()) && date.getUTCFullYear() >= 1 && date.getUTCFullYear() <= 9999
    ? date.toISOString() : null;
}

function initialDraft(initial?: Tournament): Draft {
  return { maxTeams: initial ? String(initial.maxTeams) : '8', start: toInput(initial?.registrationStart),
    end: toInput(initial?.registrationEnd), prize: initial?.prizeDescription ?? '' };
}

function DraftForm({ initial, onSave, onCancel, busy, saveError, clearError }: {
  initial?: Tournament; onSave: (payload: DraftRequest) => Promise<void>; onCancel: () => void; busy: boolean;
  saveError: unknown; clearError: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => initialDraft(initial));
  const [issues, setIssues] = useState<string[]>([]);
  const set = (field: keyof Draft, value: string) => {
    setDraft(previous => ({ ...previous, [field]: value }));
    setIssues([]);
    clearError();
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    clearError();
    const problems: string[] = [];
    const maxTeams = Number(draft.maxTeams);
    if (!Number.isInteger(maxTeams) || maxTeams < 1 || maxTeams > 2147483647) {
      problems.push('Số đội tối đa phải là số nguyên từ 1 đến 2.147.483.647.');
    }
    const registrationStart = registrationInstant(draft.start);
    const registrationEnd = registrationInstant(draft.end);
    if (draft.start && !registrationStart) problems.push('Thời điểm mở đăng ký không hợp lệ.');
    if (draft.end && !registrationEnd) problems.push('Thời điểm đóng đăng ký không hợp lệ.');
    if (draft.end && !draft.start) problems.push('Nhập thời điểm mở đăng ký.');
    if (draft.start && !draft.end) problems.push('Nhập thời điểm đóng đăng ký.');
    if (registrationStart && registrationEnd && registrationStart >= registrationEnd) {
      problems.push('Thời điểm đóng đăng ký phải sau thời điểm mở.');
    }
    setIssues(problems);
    if (problems.length) return;
    await onSave({ maxTeams, registrationStart, registrationEnd, prizeDescription: draft.prize.trim() || null });
  }
  return <form noValidate onSubmit={submit} className="card-surface space-y-4 p-5">
    <h2 className="font-semibold text-ink">{initial ? `Cấu hình giải #${initial.tournamentId}` : 'Tạo bản nháp'}</h2>
    <div className="grid gap-4 sm:grid-cols-3">
      <TextInput label="Số đội tối đa" type="number" min={1} required value={draft.maxTeams} onChange={e => set('maxTeams', e.target.value)} />
      <TextInput label="Mở đăng ký (UTC+7)" type="datetime-local" step="1" value={draft.start} onChange={e => set('start', e.target.value)} />
      <TextInput label="Đóng đăng ký (UTC+7)" type="datetime-local" step="1" value={draft.end} onChange={e => set('end', e.target.value)} />
    </div>
    <label className="block space-y-1">
      <span className="text-sm font-semibold text-ink">Mô tả giải thưởng</span>
      <textarea className="block w-full rounded-control border border-line bg-surface p-3 text-sm" rows={3}
        maxLength={1000} value={draft.prize} onChange={e => set('prize', e.target.value)} />
    </label>
    <OperationError title={initial ? 'Không thể lưu cấu hình giải' : 'Không thể tạo giải đấu'}
      error={saveError} issues={issues} notFound={initial ? 'Giải không còn ở chi nhánh này. Hãy tải lại danh sách.' : 'Chi nhánh đã chọn không còn tồn tại. Hãy chọn chi nhánh khác.'} />
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>Hủy</Button>
      <Button type="submit" variant="primary" loading={busy}>{initial ? 'Lưu thay đổi' : 'Lưu bản nháp'}</Button>
    </div>
  </form>;
}

function Operations({ account }: { account: Account }) {
  const { branchId } = useBranchScope();
  return <BranchOperations key={branchId} account={account} />;
}

function BranchOperations({ account }: { account: Account }) {
  const admin = account.role === 'admin';
  const { catalog: branchOptions, branchId, chooseBranch, nameOf } = useBranchScope();
  const path = branchId ? scope(admin ? 'admin' : 'ops', branchId) : null;
  const [page, setPage] = useState(0);
  const list = useJson<Page<Tournament>>(path ? `${path}?page=${page}&size=20` : null);
  const [selectedId, setSelectedId] = useState('');
  const selected = list.data?.items.find(item => item.tournamentId === selectedId) ?? list.data?.items[0];
  const editable = admin && (selected?.status === 'draft' || selected?.status === 'registration_closed');
  const [editing, setEditing] = useState<'new' | Tournament | null>(null);
  const [action, setAction] = useState<PendingAction | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const { pending: busy, error: writeError, reset: resetWrite, write } = useWrite();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionErrorTitle, setActionErrorTitle] = useState('');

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
        {admin && <Button variant="primary" disabled={!branchId || busy} leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => { setEditing('new'); clearFeedback(); }}>Tạo giải đấu</Button>}
      </div>
    </header>
    <section className="card-surface space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {admin ? <DataPanel {...branchOptions} notice={props => <OperationError {...props} title="Không thể tải danh sách chi nhánh để quản lý giải" />}>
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
    {!editing && <OperationError error={writeError} title={actionErrorTitle}
      notFound="Giải không còn ở chi nhánh này. Hãy tải lại danh sách." />}
    {editing && <DraftForm key={editing === 'new' ? `new-${branchId}` : editing.tournamentId}
      initial={editing === 'new' ? undefined : editing} busy={busy} saveError={writeError} clearError={resetWrite}
      onCancel={() => { setEditing(null); clearFeedback(); }}
      onSave={payload => editing === 'new'
        ? mutate(scope('admin', branchId), 'POST', 'Đã tạo giải nháp.', payload)
        : mutate(`${scope('admin', editing.branchId)}/${editing.tournamentId}`, 'PUT', 'Đã lưu cấu hình giải.', payload)} />}
    <DataPanel {...list} notice={props => <OperationError {...props} title="Không thể tải danh sách giải của chi nhánh"
      notFound="Chi nhánh đã chọn không còn tồn tại. Hãy chọn chi nhánh khác." />}>
      {!selected ? <EmptyStateBox title={branchId ? 'Chi nhánh chưa có giải đấu' : 'Chưa có chi nhánh để quản lý'} description={admin ? 'Chọn chi nhánh khác hoặc tạo bản nháp mới.' : 'Các giải do Admin tạo sẽ xuất hiện tại đây.'} />
        : <section className="card-surface space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2"><h2 className="text-lg font-semibold">Giải #{selected.tournamentId}</h2><Label status={selected.status} /></div>
            <div className="flex flex-wrap items-center gap-2">
              {editable && <>
                <Button variant="secondary" disabled={busy} onClick={() => { setEditing(selected); clearFeedback(); }}>Chỉnh sửa</Button>
                <Button variant="danger" disabled={busy || Boolean(editing)}
                  onClick={() => setAction({ type: 'delete', tournament: selected })}>Xóa giải</Button>
              </>}
              {admin && selected.status === 'draft' &&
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
        setActionErrorTitle(`${actions[action.type].failure} #${action.tournament.tournamentId}`);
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
  const [failedAction, setFailedAction] = useState<{ title: string; matchNo?: number; kind?: 'schedule' | 'result' }>();

  function submitSchedule(match: Match, slot: MatchSchedule) {
    setFailedAction({ title: `Không thể lưu lịch trận #${match.matchNo}`, matchNo: match.matchNo, kind: 'schedule' });
    void write(async () => {
      const issues = [];
      if (!slot.courtId) issues.push('Chọn sân thi đấu.');
      if (!slot.date) issues.push('Chọn ngày thi đấu.');
      if (!slot.startTime || !slot.endTime) issues.push('Nhập đủ giờ bắt đầu và kết thúc.');
      if (issues.length) throw new ApiError(422, { detail: issues.join(' ') });
      const start = timeToMinutes(slot.startTime);
      const duration = timeToMinutes(slot.endTime) - start;
      if (duration <= 0) {
        throw new ApiError(422, { detail: 'Giờ kết thúc phải sau giờ bắt đầu.' });
      }
      const day = await api<CourtSchedule>(opsBranch(tournament.branchId) + '/court-schedule?' +
        new URLSearchParams({ date: slot.date }));
      if (Date.parse(day.dayStartsAt) + start * 60_000 <= Date.parse(day.checkedAt)) {
        throw new ApiError(422, { detail: 'Chọn giờ bắt đầu trong tương lai.' });
      }
      const court = day.courts.find(item => item.courtId === slot.courtId);
      if (!court || court.courtStatus !== 'active' || day.operatingStatus !== 'active') {
        throw new ApiError(409, { detail: 'Sân đã chọn hiện không hoạt động. Vui lòng chọn sân khác.' });
      }
      if (!scheduleCellIsOpen(day, court, start, duration)) {
        throw new ApiError(409, { detail: 'Khung giờ nằm ngoài giờ mở cửa của chi nhánh.' });
      }
      const movingMatch = match.status === 'scheduled' ? { tournamentId: tournament.tournamentId, matchNo: match.matchNo } : undefined;
      if (!scheduleRangeIsFree(day, court, start, duration, movingMatch)) {
        throw new ApiError(409, { detail: 'Sân đã có lịch trong khung giờ này. Vui lòng chọn sân hoặc giờ khác.' });
      }
      return api(`${base}/matches/${match.matchNo}/schedule`, 'POST', slot);
    }, () => {
      addToast('Đã lưu lịch trận.', 'success');
      detail.refresh();
      onChange();
    });
  }

  /** Gửi thao tác giải đấu với CSRF và tải lại nhánh đã lưu. */
  function submit(result?: { matchNo: number; score: string; winnerTeamNo: number }) {
    setFailedAction(result
      ? { title: `Không thể lưu kết quả trận #${result.matchNo}`, matchNo: result.matchNo, kind: 'result' }
      : { title: 'Không thể xếp nhánh đấu' });
    const path = result ? `/matches/${result.matchNo}/result` : '/bracket';
    void write(() => {
      if (result && (!result.score || !result.winnerTeamNo)) {
        const detail = [!result.winnerTeamNo && 'Chọn đội thắng.', !result.score && 'Nhập tỉ số.'].filter(Boolean).join(' ');
        throw new ApiError(422, { detail });
      }
      return api(base + path, 'POST', result && { score: result.score, winnerTeamNo: result.winnerTeamNo });
    }, () => {
      addToast(result ? `Đã lưu kết quả trận #${result.matchNo}.` : 'Đã xếp nhánh đấu.', 'success');
      detail.refresh();
      onChange();
    });
  }

  return <section className="space-y-4 border-t pt-4">
    <div className="flex items-center justify-between gap-3">
      <h3 className="font-semibold">Nhánh đấu</h3>
      {event.status === 'registration_closed' && <Button disabled={pending} onClick={() => submit()}>Xếp nhánh</Button>}
    </div>
    {failedAction?.matchNo === undefined && <OperationError error={error} title={failedAction?.title ?? 'Thao tác thất bại'} />}
    <OperationError error={courts.error} retry={courts.refresh} title="Không thể tải danh sách sân" />
    <DataPanel {...detail} notice={props => <OperationError {...props} title="Không thể tải nhánh đấu"
      notFound="Giải không còn ở chi nhánh này. Hãy tải lại danh sách." />}>
      <TournamentResult tournament={event} />
      <BracketRounds matches={event.matches} renderMatch={match => <MatchCard match={match}
        courts={(courts.data ?? []).filter(court => court.courtStatus === 'active')}
        pending={pending} submit={submit} submitSchedule={submitSchedule}
        scheduleError={failedAction?.matchNo === match.matchNo && failedAction.kind === 'schedule' ? error : undefined}
        resultError={failedAction?.matchNo === match.matchNo && failedAction.kind === 'result' ? error : undefined} />} />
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
function MatchCard({ match, courts = [], pending, submit, submitSchedule, scheduleError, resultError }: {
  match: Match; courts?: Court[]; pending?: boolean;
  submit?: (result: { matchNo: number; score: string; winnerTeamNo: number }) => void;
  submitSchedule?: (match: Match, slot: MatchSchedule) => void; scheduleError?: unknown; resultError?: unknown;
}) {
  const start = toInput(match.startsAt);
  const end = toInput(match.endsAt);
  const currentCourt = courts.find(court => court.courtCode === match.courtCode)?.courtId ?? '';
  const [now, setNow] = useState(Date.now);
  const scheduledStart = match.status === 'scheduled' && match.startsAt ? Date.parse(match.startsAt) : NaN;
  const waitingForStart = scheduledStart > now;
  const managed = Boolean(submit);

  useEffect(() => {
    if (!managed || !waitingForStart) return;
    const remaining = Math.max(0, scheduledStart - Date.now());
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(remaining, 60_000));
    return () => window.clearTimeout(timer);
  }, [managed, waitingForStart, scheduledStart, now]);

  /** Đọc khung giờ địa phương và sân từ biểu mẫu xếp lịch. */
  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submitSchedule?.(match, {
      courtId: String(form.get('courtId') ?? ''),
      date: String(form.get('date') ?? ''),
      startTime: String(form.get('startTime') ?? ''),
      endTime: String(form.get('endTime') ?? ''),
    });
  }

  /** Gửi điểm số và mã đội thắng đã chọn. */
  function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submit?.({ matchNo: match.matchNo, score: String(form.get('score') ?? '').trim(), winnerTeamNo: Number(form.get('winnerTeamNo')) });
  }

  return <article className="card-surface space-y-3 p-4 num-tabular">
    <h5 className="font-semibold">Trận #{match.matchNo}{match.courtCode && ` · ${match.courtCode}`}</h5>
    <ul className="divide-y divide-line rounded-control border border-line">
      {match.teamNos.map(team => <li key={team} className={`px-3 py-2 text-sm ${team === match.winnerTeamNo ? 'bg-brand-soft font-semibold text-brand' : ''}`}>
        Đội #{team}{match.winnerTeamNo != null && (team === match.winnerTeamNo ? ' · Thắng' : ' · Thua')}
      </li>)}
      {match.teamNos.length < 2 && <li className="px-3 py-2 text-sm text-ink-secondary">Chờ đội vào vòng</li>}
    </ul>
    {match.startsAt && match.endsAt && <p className="text-sm text-ink-secondary">{dateTime.format(new Date(match.startsAt))} – {dateTime.format(new Date(match.endsAt))}</p>}
    {match.score && <p className="text-sm">Điểm · {match.score}</p>}
    {managed && waitingForStart && <p className="text-sm text-ink-secondary">
      Đã xếp lịch. Mục ghi kết quả sẽ tự mở khi đến giờ bắt đầu.
    </p>}
    {submitSchedule && match.teamNos.length === 2 && (match.status === 'unscheduled' || waitingForStart) &&
      <form noValidate key={start + end} className="flex flex-wrap items-end gap-2" onSubmit={schedule}>
        <label className="grid gap-1">Sân<select key={currentCourt} name="courtId" required defaultValue={currentCourt}>
          <option value="" disabled>Chọn sân</option>{courts.map(court => <option key={court.courtId} value={court.courtId}>{court.courtCode}</option>)}
        </select></label>
        <label className="grid gap-1">Ngày<input type="date" name="date" min={localDate()} defaultValue={start.slice(0, 10)} required /></label>
        <label className="grid gap-1">Bắt đầu<input type="time" name="startTime" defaultValue={start.slice(11, 16)} required /></label>
        <label className="grid gap-1">Kết thúc<input type="time" name="endTime" defaultValue={end.slice(11, 16)} required /></label>
        <Button type="submit" disabled={pending}>{match.status === 'scheduled' ? 'Đổi lịch' : 'Xếp lịch'}</Button>
        {scheduleError != null && <div className="basis-full">
          <OperationError error={scheduleError} title={`Không thể lưu lịch trận #${match.matchNo}`}
            notFound="Sân hoặc trận đấu đã thay đổi. Hãy tải lại trang và chọn lại." />
        </div>}
      </form>}
    {submit && (scheduledStart <= now || ['in_play', 'result_recorded', 'finalized'].includes(match.status)) &&
      <form noValidate className="flex flex-wrap items-end gap-2" onSubmit={record}>
        <label className="grid gap-1">Đội thắng<select name="winnerTeamNo" defaultValue={match.winnerTeamNo ?? ''} required>
          <option value="" disabled>Chọn đội</option>{match.teamNos.map(team => <option key={team} value={team}>Đội #{team}</option>)}
        </select></label>
        <label className="grid gap-1">Điểm<input name="score" defaultValue={match.score ?? ''} maxLength={1000} required /></label>
        <Button type="submit" disabled={pending}>Lưu kết quả</Button>
        {resultError != null && <div className="basis-full"><OperationError error={resultError}
          title={`Không thể lưu kết quả trận #${match.matchNo}`} notFound="Trận đấu không còn tồn tại. Hãy tải lại trang." /></div>}
      </form>}
  </article>;
}

export function ManageTournamentLifecyclePage() {
  return <Access roles={['admin', 'staff']}>
    {account => <Operations key={account.accountId + ':' + account.role} account={account} />}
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
    <OperationError error={branches.error} retry={branches.refresh} title="Không thể tải bộ lọc chi nhánh" />
    <DataPanel {...list} notice={props => <OperationError {...props} title="Không thể tải danh sách giải đã công bố" />}>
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
  return <DataPanel {...published} empty={!published.data?.items.length}
    notice={props => <OperationError {...props} title="Không thể tải các giải nổi bật" />}>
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
  const [issues, setIssues] = useState<string[]>([]);
  const registration = created ?? previous.data;
  const readError = previous.error instanceof ApiError && previous.error.status === 404
    ? undefined : previous.error;
  const now = Date.now();
  const canRegister = tournament.status === 'registration_open'
    && (!tournament.registrationStart || Date.parse(tournament.registrationStart) <= now)
    && (!tournament.registrationEnd || Date.parse(tournament.registrationEnd) > now);
  const registrationMessage = tournament.status !== 'registration_open' ? 'Giải hiện không nhận đăng ký đội.'
    : tournament.registrationStart && Date.parse(tournament.registrationStart) > now
      ? `Giải mở đăng ký lúc ${registrationTime.format(new Date(tournament.registrationStart))}.`
      : 'Đã hết hạn đăng ký đội.';

  function clearRegistrationErrors() {
    reset();
    setIssues([]);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearRegistrationErrors();
    const problems: string[] = [];
    const phone1 = firstPhone.replace(/\s+/g, '');
    const phone2 = secondPhone.replace(/\s+/g, '');
    if (!canRegister) problems.push(registrationMessage);
    [[firstName, phone1], [secondName, phone2]].forEach(([memberName, phone], index) => {
      if (!memberName.trim()) problems.push(`Nhập họ tên thành viên ${index + 1}.`);
      if (!/^(?:0\d{9}|\+[1-9]\d{1,14})$/.test(phone)) {
        problems.push(`Số điện thoại thành viên ${index + 1} phải có 10 chữ số bắt đầu bằng 0 hoặc dùng mã quốc gia dạng +84.`);
      }
    });
    if (phone1 && phone1 === phone2) problems.push('Hai thành viên cần dùng số điện thoại khác nhau.');
    setIssues(problems);
    if (problems.length) return;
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
        <Button variant="primary" onClick={() => { clearRegistrationErrors(); setOpened(true); }}>Đăng ký đội</Button>}
    </div>
    <DataPanel loading={previous.loading && !created} error={readError} refresh={previous.refresh}
      notice={props => <OperationError {...props} title="Không thể kiểm tra đăng ký của bạn" />}>
      {registration ? <div role="status"><InlineBanner
        tone={registration.registrationStatus === 'confirmed' ? 'success' : 'info'}
        title={`Đội #${registration.teamNo} · ${registrationLabels[registration.registrationStatus] ?? registration.registrationStatus}`} /></div>
        : null}
      {!canRegister ? <p className="text-sm text-ink-secondary">{registrationMessage}</p>
        : opened && <form noValidate onSubmit={submit} className="space-y-4">
          <TextInput label="Tên đội (tùy chọn)" maxLength={160} value={name}
            onChange={event => { setName(event.target.value); clearRegistrationErrors(); }} />
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { label: 'Thành viên 1', name: firstName, phone: firstPhone, setName: setFirstName, setPhone: setFirstPhone },
              { label: 'Thành viên 2', name: secondName, phone: secondPhone, setName: setSecondName, setPhone: setSecondPhone },
            ].map(member => <fieldset key={member.label} className="min-w-0 space-y-3 rounded-card border border-line p-4">
              <legend className="px-1 font-semibold text-ink">{member.label}</legend>
              <TextInput label="Họ và tên" maxLength={160} required value={member.name}
                onChange={event => { member.setName(event.target.value); clearRegistrationErrors(); }} />
              <TextInput label="Số điện thoại" type="tel" maxLength={24} required value={member.phone}
                onChange={event => { member.setPhone(event.target.value); clearRegistrationErrors(); }} />
            </fieldset>)}
          </div>
          <p className="text-sm text-ink-secondary">Dùng số điện thoại đã đăng ký CourtLine của từng thành viên.</p>
          <OperationError title="Không thể đăng ký đội đôi" error={error} issues={issues}
            notFound="Giải đã bị gỡ hoặc không còn nhận đăng ký." />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={pending} onClick={() => setOpened(false)}>Hủy</Button>
            <Button type="submit" variant="primary" loading={pending}>Gửi đăng ký</Button>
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
    <DataPanel {...result} notice={props => <OperationError {...props} title={`Không thể tải giải #${id}`}
      notFound="Giải chưa được công bố hoặc đã bị gỡ khỏi danh sách." />}>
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
