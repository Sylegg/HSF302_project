import { futureSlot } from '../utils/inputValidation';
import { useVenueClock } from '../utils/useVenueClock';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Medal,
  Plus,
  Shuffle,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { tv2DemoLoginPath, useAccountSession } from '../context/foundationSessionContext';
import { TODAY_STR } from '../data/mockData';
import {
  Coach,
  Tournament,
  TournamentMatch,
  TournamentStatus,
} from '../types/domain';
import {
  formatDateVN,
  formatVND,
  generateHalfHourSlots,
  timeToMinutes,
} from '../utils/format';
import {
  Button,
  InlineBanner,
  SelectInput,
  StatCard,
  StatusBadge,
  Stepper,
  SwitchToggle,
  Tabs,
  TextInput,
  Timeline,
} from '../components/ui/Primitives';
import {
  ConfirmModal,
  EmptyStateBox,
  ErrorStateScreen,
  Modal,
  PageStateBoundary,
} from '../components/ui/Overlays';
import { CourtScheduleGrid } from '../components/domain/CourtScheduleGrid';
import { Access } from './tv2/Shared';
import { findTournamentCourtConflict } from '../utils/tournamentSchedule';
import { applyTournamentResult, buildTournamentBracket, getMatchOutcome, getTournamentResult, isPlayableMatch } from '../utils/tournamentBracket';

/* =========================================================
   REUSABLE SINGLE-ELIMINATION BRACKET COMPONENT (With BYE & Connector Lines)
========================================================= */
function TournamentResultSummary({ tournament }: { tournament: Tournament }) {
  const result = getTournamentResult(tournament);
  if (!result) return null;

  return (
    <section aria-label="Kết quả giải đấu" className="card-surface border border-brand/40 p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
        <Trophy className="h-5 w-5 text-brand" aria-hidden="true" />
        Kết quả giải đấu
      </h2>
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-ink-secondary">Vô địch</dt>
          <dd className="font-bold text-brand">{result.winner}</dd>
        </div>
        <div>
          <dt className="text-ink-secondary">Á quân</dt>
          <dd className="font-semibold text-ink">{result.loser}</dd>
        </div>
        <div>
          <dt className="text-ink-secondary">Tỉ số chung kết</dt>
          <dd className="font-semibold text-ink">{result.score}</dd>
        </div>
      </dl>
    </section>
  );
}

function MatchOutcomeLabels({ match }: { match: TournamentMatch }) {
  const result = getMatchOutcome(match);
  if (!result) return null;

  return (
    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
      <span className="font-semibold text-brand">Thắng: {result.winner}</span>
      <span className="text-ink-secondary">Thua: {result.loser}</span>
    </div>
  );
}

const SingleEliminationBracket: React.FC<{
  matches: TournamentMatch[];
  onSelectMatch?: (m: TournamentMatch) => void;
}> = ({ matches, onSelectMatch }) => {
  const rounds = [...new Set(matches.map(match => match.round))]
    .sort((a, b) => a - b)
    .map(round => matches.filter(match => match.round === round).sort((a, b) => a.matchOrder - b.matchOrder));

  if (matches.length === 0) {
    return (
      <EmptyStateBox
        title="Chưa xếp sơ đồ nhánh thi đấu"
        description="Ban tổ chức sẽ chốt danh sách đội được duyệt và tạo sơ đồ nhánh loại trực tiếp ngay sau khi đóng cổng đăng ký."
      />
    );
  }

  const renderMatchCard = (m: TournamentMatch) => (
    <div
      key={m.id}
      onClick={() => onSelectMatch?.(m)}
      role={onSelectMatch ? 'button' : undefined}
      tabIndex={onSelectMatch ? 0 : undefined}
      onKeyDown={(e) => {
        if (onSelectMatch && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelectMatch(m);
        }
      }}
      className={`w-64 rounded-control border bg-surface shadow-card overflow-hidden ${
        onSelectMatch ? 'cursor-pointer hover:border-brand transition-colors duration-150' : 'border-line'
      }`}
    >
      <div className="px-3 py-1.5 bg-surface-muted border-b border-line flex items-center justify-between text-[11px] text-ink-secondary num-tabular">
        <span className="font-semibold">{m.roundLabel}</span>
        <span>{m.courtCode ? `${m.courtCode} · ${m.scheduledTime || ''}` : m.isBye ? 'Đặc cách' : 'Chờ lịch'}</span>
      </div>
      <div className="divide-y divide-line text-xs">
        <div
          className={`px-3 py-2 flex items-center justify-between gap-2 ${
            m.winner === 'A' ? 'bg-brand-soft/60 font-bold text-ink' : 'text-ink'
          }`}
        >
          <span className="truncate">{m.teamAName}</span>
          {m.winner === 'A' && <span className="text-[10px] text-brand font-bold shrink-0">THẮNG</span>}
        </div>
        <div
          className={`px-3 py-2 flex items-center justify-between gap-2 ${
            m.isBye
              ? 'text-ink-muted italic bg-canvas'
              : m.winner === 'B'
              ? 'bg-brand-soft/60 font-bold text-ink'
              : 'text-ink'
          }`}
        >
          <span className="truncate">{m.teamBName}</span>
          {m.winner === 'B' && <span className="text-[10px] text-brand font-bold shrink-0">THẮNG</span>}
        </div>
      </div>
      {m.setScores && (
        <div className="px-3 py-1.5 bg-canvas border-t border-line text-[11px] font-semibold text-brand num-tabular">
          Tỉ số: {m.setScores}
        </div>
      )}
    </div>
  );

  return (
    <div className="overflow-x-auto pb-4">
      <div className="grid w-max gap-8 p-4" style={{ gridTemplateColumns: `repeat(${rounds.length}, minmax(16rem, 1fr))` }}>
        {rounds.map((round, index) => (
          <div key={round[0].round} className="space-y-4">
            <p className="text-xs font-bold text-ink-secondary">
              {index === rounds.length - 1 ? 'Chung kết' : round[0].roundLabel.replace(/\s+\d+$/, '')}
            </p>
            <div className="space-y-4">{round.map(renderMatchCard)}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* =========================================================
   1. DANH SÁCH GIẢI ĐẤU CÔNG KHAI (/tournaments)
========================================================= */
export const TournamentsListPage: React.FC = () => {
  const { branches, tournaments, simState, setSimState } = useApp();
  const navigate = useNavigate();
  const { id: detailId } = useParams<{ id?: string }>();

  const [branchFilter, setBranchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const publicTournaments = tournaments.filter((t) => {
    if (t.status === 'draft') return false;
    if (branchFilter !== 'all' && t.branchId !== branchFilter) return false;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    return true;
  });

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-[28px] font-semibold text-ink">Giải đấu Đôi Pickleball Cộng đồng</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Giải Đôi loại trực tiếp miễn phí tham gia trong phạm vi từng chi nhánh. Có xử lý nhánh BYE công bằng.
          </p>
        </div>

        <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
          <SelectInput
            label="Lọc theo chi nhánh tổ chức"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Tất cả chi nhánh' },
              ...branches.map((b) => ({ value: b.id, label: b.name })),
            ]}
          />
          <SelectInput
            label="Trạng thái giải đấu"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Mọi trạng thái' },
              { value: 'upcoming', label: 'Sắp mở đăng ký' },
              { value: 'open', label: 'Đang mở đăng ký' },
              { value: 'closed', label: 'Đã đóng đăng ký' },
              { value: 'ongoing', label: 'Đang diễn ra' },
              { value: 'finished', label: 'Đã kết thúc' },
            ]}
          />
        </div>

        {publicTournaments.length === 0 ? (
          <EmptyStateBox
            title="Chưa có giải đấu nào khớp bộ lọc"
            description="Thử chọn Tất cả chi nhánh hoặc Tất cả trạng thái để xem các giải hiện có."
            actionLabel="Xem tất cả giải"
            onAction={() => {
              setBranchFilter('all');
              setStatusFilter('all');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {publicTournaments.map((trn) => {
              const br = branches.find((b) => b.id === trn.branchId);
              const regCount = trn.teams.filter((t) => t.status !== 'rejected').length;
              return (
                <article key={trn.id} className="card-surface overflow-hidden flex flex-col interactive-lift">
                  <div className="h-32 bg-[#073B2A] p-5 flex flex-col justify-between text-white">
                    <div className="flex items-center justify-between">
                      <StatusBadge status={trn.status} />
                      <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-semibold">
                        Đôi loại trực tiếp · Miễn phí
                      </span>
                    </div>
                    <h2 className="text-lg font-bold leading-snug">{trn.name}</h2>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="grid grid-cols-2 gap-3 text-xs num-tabular">
                      <div>
                        <span className="text-ink-secondary block">Chi nhánh</span>
                        <strong className="text-ink">{br?.name}</strong>
                      </div>
                      <div>
                        <span className="text-ink-secondary block">Ngày thi đấu</span>
                        <strong className="text-ink">{formatDateVN(trn.tournamentDate)}</strong>
                      </div>
                      <div>
                        <span className="text-ink-secondary block">Hạn đăng ký</span>
                        <strong className="text-ink">{formatDateVN(trn.registrationDeadline)}</strong>
                      </div>
                      <div>
                        <span className="text-ink-secondary block">Quy mô nhánh</span>
                        <strong className="text-brand">
                          Đã đăng ký {regCount}/{trn.maxTeams} đội
                        </strong>
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-line">
                      <div className="w-full h-2 rounded-full bg-surface-muted overflow-hidden">
                        <div
                          className="h-full bg-brand rounded-full"
                          style={{ width: `${Math.min(100, (regCount / trn.maxTeams) * 100)}%` }}
                        />
                      </div>
                      <Button
                        variant="primary"
                        fullWidth
                        onClick={() => navigate(`/demo/tournaments/${trn.id}`)}
                      >
                        {trn.status === 'open' && regCount < trn.maxTeams ? 'Xem giải và đăng ký' : 'Xem chi tiết'}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {detailId && (
          <TournamentDetailModal id={detailId} onClose={() => navigate('/demo/tournaments')} />
        )}
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   2. POPUP CHI TIẾT GIẢI ĐẤU & ĐĂNG KÝ ĐỘI ĐÔI (/demo/tournaments/:id)
========================================================= */
export const TournamentDetailModal: React.FC<{ id: string; onClose: () => void }> = ({ id, onClose }) => {
  const navigate = useNavigate();
  const session = useAccountSession();
  const {
    role,
    currentUser,
    branches,
    tournaments,
    setTournaments,
    addToast,
  } = useApp();

  const [tab, setTab] = useState<'info' | 'teams' | 'bracket' | 'schedule'>('bracket');
  const [regModalOpen, setRegModalOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [regError, setRegError] = useState<string | undefined>();

  const {today} = useVenueClock();
  const trn = tournaments.find((t) => t.id === id && t.status !== 'draft');
  if (!trn) {
    return (
      <Modal
        open
        onClose={onClose}
        size="md"
        title="Không tìm thấy giải đấu"
        footer={<Button variant="secondary" onClick={onClose}>Đóng</Button>}
      >
        <InlineBanner
          tone="warning"
          title="Giải đấu không tồn tại hoặc chưa công bố"
          description="Mã giải đấu bạn yêu cầu không khả dụng."
        />
      </Modal>
    );
  }

  const br = branches.find((b) => b.id === trn.branchId);
  const activeTeamCount = trn.teams.filter((t) => t.status !== 'rejected').length;
  const demoAccount = session?.account;
  const member = (import.meta.env.DEV || demoAccount)
    ? demoAccount?.role === 'customer' && session?.identifier
      ? { accountId: demoAccount.accountId, name: demoAccount.displayName || 'Khách hàng', phone: session.identifier }
      : null
    : role === 'Customer' && currentUser
      ? { accountId: currentUser.id, name: currentUser.name, phone: currentUser.phone }
      : null;
  const memberPhone = member?.phone.replace(/\s+/g, '');
  const myTeam = member && trn.teams.find(team =>
    team.registeredByAccountId === member.accountId
    || [team.member1Phone, team.member2Phone].some(phone => phone.replace(/\s+/g, '') === memberPhone)
  );

  const registrationOpen = trn.status === 'open' && trn.registrationOpen <= today &&
    today <= trn.registrationDeadline && today <= trn.tournamentDate;
  const handleOpenRegister = () => {
    if (!member) {
      if (import.meta.env.DEV) {
        navigate(tv2DemoLoginPath, { state: { fromTournament: true, demoTournamentMode: true, registrationTournamentId: trn.id } });
      } else {
        addToast('Vui lòng đăng nhập bằng tài khoản Customer để đăng ký đội thi đấu.', 'info');
        navigate('/login');
      }
      return;
    }
    setRegError(undefined);
    setRegModalOpen(true);
  };

  const handleSubmitTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!member) {
      setRegError('Vui lòng đăng nhập bằng tài khoản Customer để đăng ký đội.');
      return;
    }
    if (!registrationOpen) {
      setRegError('Giải đấu này hiện không trong thời gian mở cổng đăng ký.');
      return;
    }
    if (activeTeamCount >= trn.maxTeams) {
      setRegError(`Giải đấu đã đủ tối đa ${trn.maxTeams} đội đăng ký.`);
      return;
    }
    if (teamName.trim().length < 3 || partnerName.trim().length < 3) {
      setRegError('Vui lòng nhập đầy đủ Tên đội và Họ tên vận động viên 2.');
      return;
    }

    const cleanM1Phone = member.phone.replace(/\s+/g, '');
    const cleanM2Phone = partnerPhone;
    if (!/^0\d{9}$/.test(cleanM2Phone)) {
      setRegError('Số điện thoại thành viên 2 phải gồm 10 chữ số hợp lệ.');
      return;
    }
    if (cleanM1Phone === cleanM2Phone) {
      setRegError('Hai thành viên trong một đội đôi không được trùng cùng một số điện thoại.');
      return;
    }

    // Validate duplicate player across all non-rejected teams in this tournament!
    for (const existing of trn.teams.filter((t) => t.status !== 'rejected')) {
      const p1 = existing.member1Phone.replace(/\s+/g, '');
      const p2 = existing.member2Phone.replace(/\s+/g, '');
      if (cleanM1Phone === p1 || cleanM1Phone === p2) {
        setRegError(
          `Thành viên 1 (${member.name}) đã có tên trong đội "${existing.name}". Mỗi người chỉ được tham gia 01 đội trong cùng giải.`
        );
        return;
      }
      if (cleanM2Phone === p1 || cleanM2Phone === p2) {
        setRegError(
          `Thành viên 2 (SĐT ${partnerPhone}) đã đăng ký ở đội "${existing.name}". Mỗi vận động viên chỉ được thuộc 01 đội.`
        );
        return;
      }
    }

    setTournaments((prev) =>
      prev.map((t) =>
        t.id === trn.id
          ? {
              ...t,
              teams: [
                ...t.teams,
                {
                  id: `tm-${Date.now()}`,
                  name: teamName.trim(),
                  member1Name: member.name,
                  member1Phone: member.phone,
                  member2Name: partnerName.trim(),
                  member2Phone: partnerPhone.trim(),
                  registeredAt: '07/12/2026',
                  status: 'pending',
                  registeredByAccountId: member.accountId,
                },
              ],
            }
          : t
      )
    );
    setRegModalOpen(false);
    setTab('teams');
    addToast('Đã gửi đơn đăng ký đội — Trạng thái: Chờ duyệt', 'success');
  };

  return (
    <>
      <Modal
        open
        onClose={onClose}
        size="xl" height="tall"
        title={trn.name}
        description={`${br?.name || ''} · Ngày thi đấu: ${formatDateVN(trn.tournamentDate)}`}
        footer={<Button variant="secondary" onClick={onClose}>Đóng</Button>}
      >
        <div className="space-y-6">
          {/* Hero Banner */}
        <section className="rounded-card bg-[#073B2A] text-white p-6 sm:p-8 border border-[#125841] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2.5 flex-wrap">
              <StatusBadge status={trn.status} />
              <span className="text-xs text-white/80 num-tabular">
                {br?.name} · Ngày thi đấu: {formatDateVN(trn.tournamentDate)}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight">{trn.name}</h1>
            <p className="text-xs sm:text-sm text-white/85 leading-relaxed">{trn.formatDescription}</p>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-control p-4 space-y-3 min-w-[250px]">
            <div className="flex justify-between text-xs num-tabular">
              <span className="text-white/75">Đội đã đăng ký</span>
              <strong className="text-lime-ball">
                {activeTeamCount}/{trn.maxTeams} đội
              </strong>
            </div>
            <div className="flex justify-between text-xs num-tabular">
              <span className="text-white/75">Lệ phí tham dự</span>
              <strong>Miễn phí 100%</strong>
            </div>
            {registrationOpen && !myTeam ? (
              <Button variant="accent-dark" fullWidth disabled={import.meta.env.DEV && session?.loading} onClick={handleOpenRegister}>
                Đăng ký đội đôi ngay
              </Button>
            ) : myTeam ? (
              <div className="text-xs text-center py-1.5 px-2 rounded bg-white/15 font-semibold">
                Đội của bạn: {myTeam.name} ({myTeam.status === 'approved' ? 'Đã duyệt' : 'Chờ duyệt'})
              </div>
            ) : null}
          </div>
        </section>

        <TournamentResultSummary tournament={trn} />

        {/* Prizes Description Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { rank: 'Giải Nhất', desc: trn.prizes.first, tone: 'border-brand bg-brand-soft/40' },
            { rank: 'Giải Nhì', desc: trn.prizes.second, tone: 'border-line bg-surface' },
            { rank: 'Đồng Giải Ba', desc: trn.prizes.third, tone: 'border-line bg-surface' },
          ].map((p) => (
            <div key={p.rank} className={`rounded-card border p-4 space-y-1.5 ${p.tone}`}>
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <Medal className="w-4 h-4 text-brand" aria-hidden="true" />
                <span>{p.rank} (Mô tả giải thưởng)</span>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </section>

        <Tabs
          tabs={[
            { id: 'bracket', label: 'Sơ đồ thi đấu (Bracket)' },
            { id: 'teams', label: 'Đội tham gia & Đăng ký của tôi', count: trn.teams.length },
            { id: 'schedule', label: 'Lịch & Kết quả trận', count: trn.matches.length },
            { id: 'info', label: 'Thông tin & Thể thức' },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as 'info' | 'teams' | 'bracket' | 'schedule')}
        />

        {tab === 'bracket' && (
          <section className="card-surface p-5">
            <SingleEliminationBracket matches={trn.matches} />
          </section>
        )}

        {tab === 'teams' && (
          <div className="space-y-5">
            {myTeam && (
              <InlineBanner
                tone={myTeam.status === 'approved' ? 'success' : myTeam.status === 'rejected' ? 'danger' : 'info'}
                title={`Đăng ký của tôi: Đội "${myTeam.name}" — ${
                  myTeam.status === 'approved'
                    ? 'Đã được duyệt chính thức'
                    : myTeam.status === 'rejected'
                    ? `Từ chối (${myTeam.rejectReason || 'Không hợp lệ'})`
                    : 'Đang chờ nhân viên chi nhánh duyệt'
                }`}
                description={`Thành viên: ${myTeam.member1Name} (${myTeam.member1Phone}) & ${myTeam.member2Name} (${myTeam.member2Phone})`}
              />
            )}

            <div className="card-surface overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                    <th className="py-3.5 px-4">Tên đội đôi</th>
                    <th className="py-3.5 px-4">Vận động viên 1</th>
                    <th className="py-3.5 px-4">Vận động viên 2</th>
                    <th className="py-3.5 px-4">Ngày đăng ký</th>
                    <th className="py-3.5 px-4">Trạng thái duyệt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {trn.teams.map((tm) => (
                    <tr key={tm.id}>
                      <td className="py-3.5 px-4 font-bold text-ink">{tm.name}</td>
                      <td className="py-3.5 px-4">{tm.member1Name}</td>
                      <td className="py-3.5 px-4">{tm.member2Name}</td>
                      <td className="py-3.5 px-4 text-xs text-ink-secondary num-tabular">{tm.registeredAt}</td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={tm.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'schedule' && (
          <div className="card-surface divide-y divide-line">
            {trn.matches.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-secondary">Chưa có lịch thi đấu chi tiết.</div>
            ) : (
              trn.matches.map((m) => (
                <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-brand">{m.roundLabel}</span>
                    <p className="font-semibold text-ink">
                      {m.teamAName} <span className="text-ink-secondary mx-1">vs</span> {m.teamBName}
                    </p>
                    <MatchOutcomeLabels match={m} />
                  </div>
                  <div className="flex items-center gap-4 text-xs num-tabular">
                    <span className="text-ink-secondary">
                      {m.courtCode ? `Sân ${m.courtCode} · ${m.scheduledTime}` : 'Suất BYE đặc cách'}
                    </span>
                    <span className="px-2.5 py-1 rounded bg-surface-muted font-bold text-ink">
                      {m.setScores || 'Chưa đấu'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'info' && (
          <div className="card-surface p-6 space-y-3 text-sm leading-relaxed max-w-3xl">
            <h2 className="text-base font-bold text-ink">Điều lệ giải đấu đôi chi nhánh</h2>
            <p className="text-ink-secondary">{trn.formatDescription}</p>
            <ul className="list-disc pl-5 space-y-1.5 text-ink-secondary">
              <li>Mỗi vận động viên chỉ được đứng tên trong duy nhất 01 đội của giải đấu này.</li>
              <li>Không thu phí tham gia, không có vòng bảng, thi đấu loại trực tiếp ngay từ vòng đầu.</li>
              <li>Khi số đội được duyệt lẻ (ví dụ 7 đội trên khung 8), hệ thống cấp suất BYE ở vòng Tứ kết.</li>
            </ul>
          </div>
        )}
        </div>
      </Modal>

      {/* Sub-Modal: Đăng ký đội 2 người (Validate trùng thành viên!) */}
      <Modal
        open={regModalOpen}
        onClose={() => setRegModalOpen(false)}
        title={`Đăng ký đội đôi — ${trn.code}`}
        description="Mỗi người chỉ được tham gia tối đa 01 đội trong cùng một giải."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRegModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" type="submit" form="demo-team-reg-form">
              Gửi đăng ký đội
            </Button>
          </>
        }
      >
        <form id="demo-team-reg-form" onSubmit={handleSubmitTeam} className="space-y-4">
          <TextInput
            label="Tên đội thi đấu"
            required
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="Ví dụ: Thủ Đức Dinkers…"
          />
          <div className="p-3.5 rounded-control bg-canvas border border-line text-xs space-y-1">
            <span className="font-semibold text-ink-secondary block">Thành viên 1 (Đội trưởng — Tài khoản của bạn)</span>
            <p className="text-sm font-bold text-ink num-tabular">
              {member?.name} · {member?.phone}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <TextInput
              label="Họ tên Thành viên 2"
              required
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              placeholder="Lê Quốc Trung…"
            />
            <TextInput
              label="SĐT Thành viên 2"
              type="tel"
              required
              value={partnerPhone}
              onChange={(e) => setPartnerPhone(e.target.value)}
              placeholder="0919882110 (Thử trùng)…"
              hint="Thử nhập 0919882110 để kiểm tra lỗi trùng đội"
            />
          </div>
          {regError && <InlineBanner tone="danger" title="Không thể đăng ký đội" description={regError} />}
        </form>
      </Modal>
    </>
  );
};

/* =========================================================
   3. QUẢN TRỊ & VẬN HÀNH GIẢI ĐẤU (/admin/tournaments & /ops/tournaments)
========================================================= */
export const ManageTournamentsPage: React.FC<{ adminMode?: boolean }> = ({ adminMode = false }) => (
  <Access roles={adminMode ? ['admin'] : ['admin', 'staff']}>
    {account => (
      <ManageTournamentsContent
        adminMode={adminMode}
        role={account.role === 'admin' ? 'Admin' : 'Staff'}
        staffBranchId={account.staffBranchId}
      />
    )}
  </Access>
);

const ManageTournamentsContent = ({ adminMode, role, staffBranchId }: {
  adminMode: boolean;
  role: 'Admin' | 'Staff';
  staffBranchId?: string;
}) => {
  const {
    effectiveBranchId: selectedBranchId,
    branches,
    courts,
    bookings,
    maintenanceBlocks,
    tournaments,
    setTournaments,
    simState,
    setSimState,
    addToast,
  } = useApp();
  const effectiveBranchId = role === 'Staff' ? staffBranchId : selectedBranchId;

  const [selectedTrnId, setSelectedTrnId] = useState(tournaments[0]?.id || 'trn-1');
  const [opsTab, setOpsTab] = useState<'teams' | 'bracket' | 'matches'>('teams');

  // Admin Create/Publish states
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('Giải Đôi Mở Rộng Quý 1/2027');
  const [newPrize, setNewPrize] = useState('Cúp vô địch + 2 vợt Carbon T700');
  const {today, now} = useVenueClock();
  const [newDate, setNewDate] = useState(today);
  const [publishTarget, setPublishTarget] = useState<Tournament | null>(null);
  const [closeRegConfirm, setCloseRegConfirm] = useState(false);
  const [previewTrnId, setPreviewTrnId] = useState<string | null>(null);

  // Match Schedule & Score Revision states
  const [scheduleMatch, setScheduleMatch] = useState<TournamentMatch | null>(null);
  const [schedCourtCode, setSchedCourtCode] = useState('Q1-04');
  const [schedTime, setSchedTime] = useState('18:00');
  const [schedConflict409, setSchedConflict409] = useState<string | null>(null);

  const [scoreMatch, setScoreMatch] = useState<TournamentMatch | null>(null);
  const [set1A, setSet1A] = useState('11');
  const [set1B, setSet1B] = useState('8');
  const [set2A, setSet2A] = useState('11');
  const [set2B, setSet2B] = useState('7');
  const [set3A, setSet3A] = useState('');
  const [set3B, setSet3B] = useState('');
  const needsThirdSet = (Number(set1A) - Number(set1B)) * (Number(set2A) - Number(set2B)) < 0;
  const [revisionNote, setRevisionNote] = useState('Cập nhật kết quả chính thức từ trọng tài sân');

  const visibleTournaments =
    role === 'Staff' ? tournaments.filter((t) => t.branchId === effectiveBranchId) : tournaments;
  const activeTrn = visibleTournaments.find((t) => t.id === selectedTrnId) || visibleTournaments[0];

  const lifecycleStep = (st: TournamentStatus): number => {
    if (st === 'draft') return 1;
    if (st === 'upcoming' || st === 'open') return 2;
    if (st === 'closed') return 3;
    if (st === 'ongoing') return 4;
    return 5;
  };

  const hasValidResults = activeTrn?.matches.some(match => isPlayableMatch(match) && match.winner);
  const hasInvalidResults = activeTrn?.matches.some(match => !match.isBye && !isPlayableMatch(match) && match.setScores);

  const handleGenerateBracket = () => {
    if (!activeTrn || hasValidResults || !['closed', 'ongoing'].includes(activeTrn.status)) return;
    const approved = activeTrn.teams.filter(team => team.status === 'approved');
    if (approved.length < 2) {
      addToast('Cần tối thiểu 2 đội được duyệt để xếp nhánh thi đấu', 'warning');
      return;
    }

    const matches = buildTournamentBracket(approved.map(team => team.name));
    setTournaments(previous => previous.map(tournament =>
      tournament.id === activeTrn.id ? { ...tournament, status: 'ongoing', matches } : tournament
    ));
    setOpsTab('matches');
    addToast(`Đã xếp nhánh cho ${approved.length} đội`, 'success');
  };

  // Save Match Schedule with 409 Conflict Check
  const handleSaveMatchSchedule = () => {
    if (!activeTrn || !scheduleMatch || !isPlayableMatch(scheduleMatch)) return;
    const courtObj = courts.find(court =>
      court.code === schedCourtCode && court.branchId === activeTrn.branchId
    );
    if (!courtObj) {
      setSchedConflict409('Chọn sân thuộc chi nhánh tổ chức giải.');
      return;
    }
    if (!futureSlot(activeTrn.tournamentDate, schedTime)) {
      setSchedConflict409('Chọn thời gian thi đấu chưa qua.');
      return;
    }
    const sMin = timeToMinutes(schedTime);
    const eMin = sMin + 60;

    const bkConflict = bookings.find(
      (b) =>
        b.courtId === courtObj.id &&
        b.date === activeTrn.tournamentDate &&
        ['held', 'confirmed', 'checked-in'].includes(b.status) &&
        timeToMinutes(b.startTime) < eMin &&
        timeToMinutes(b.endTime) > sMin
    );
    if (bkConflict) {
      setSchedConflict409(
        `Sân ${schedCourtCode} khung ${schedTime} đang có Booking ${bkConflict.code} (${bkConflict.customerName}).`
      );
      return;
    }

    const mntConflict = maintenanceBlocks.find(
      (m) =>
        m.courtIds.includes(courtObj.id) &&
        m.date === activeTrn.tournamentDate &&
        timeToMinutes(m.startTime) < eMin &&
        timeToMinutes(m.endTime) > sMin
    );
    if (mntConflict) {
      setSchedConflict409(
        `Sân ${schedCourtCode} đang có lịch bảo trì (${mntConflict.reason}).`
      );
      return;
    }

    const scheduledConflict = findTournamentCourtConflict(
      tournaments, activeTrn, scheduleMatch.id, courtObj.code, schedTime
    );
    if (scheduledConflict) {
      setSchedConflict409(
        `Sân ${schedCourtCode} đã có trận ${scheduledConflict.match.roundLabel} của giải ${scheduledConflict.tournament.code} lúc ${scheduledConflict.match.scheduledTime}.`
      );
      return;
    }

    setSchedConflict409(null);
    setTournaments((prev) =>
      prev.map((t) =>
        t.id === activeTrn.id
          ? {
              ...t,
              matches: t.matches.map((m) =>
                m.id === scheduleMatch.id
                  ? {
                      ...m,
                      courtCode: schedCourtCode,
                      scheduledDate: activeTrn.tournamentDate,
                      scheduledTime: schedTime,
                    }
                  : m
              ),
            }
          : t
      )
    );
    setScheduleMatch(null);
    addToast(`Đã xếp sân ${schedCourtCode} lúc ${schedTime} cho ${scheduleMatch.roundLabel}`, 'success');
  };

  // Save Match Score & Auto-advance Winner + Record Revision History
  const openMatchScore = (match: TournamentMatch) => {
    if (!isPlayableMatch(match)) return;
    const sets = match.setScores?.match(/\d+-\d+/g)?.map(set => set.split('-')) ?? [];
    setSet1A(sets[0]?.[0] ?? '11');
    setSet1B(sets[0]?.[1] ?? '8');
    setSet2A(sets[1]?.[0] ?? '11');
    setSet2B(sets[1]?.[1] ?? '7');
    setSet3A(sets[2]?.[0] ?? '');
    setSet3B(sets[2]?.[1] ?? '');
    setRevisionNote('');
    setScoreMatch(match);
  };

  const handleSaveMatchScore = () => {
    if (!activeTrn || !scoreMatch) return;
    const sets = [[set1A, set1B], [set2A, set2B]];
    if (needsThirdSet) sets.push([set3A, set3B]);
    if (sets.some(([a, b]) => !/^\d+$/.test(a) || !/^\d+$/.test(b) || Number(a) === Number(b))) {
      addToast('Nhập điểm hợp lệ và xác định đội thắng cho từng set.', 'warning');
      return;
    }
    if (scoreMatch.setScores && !revisionNote.trim()) {
      addToast('Nhập lý do sửa tỉ số.', 'warning');
      return;
    }
    const winsA = sets.filter(([a, b]) => Number(a) > Number(b)).length;
    const winner = winsA > sets.length / 2 ? 'A' : 'B';
    const newScore = sets.map(([a, b]) => `${Number(a)}-${Number(b)}`).join(', ');
    const updated = applyTournamentResult(activeTrn, scoreMatch.id, winner, newScore, {
      time: new Date().toLocaleString('vi-VN'),
      actor: role === 'Admin' ? 'Admin' : 'Staff Chi nhánh',
      note: revisionNote.trim(),
    });
    if (!updated) {
      addToast('Không thể lưu kết quả. Kiểm tra cặp đấu hoặc kết quả của trận ở vòng sau.', 'warning');
      return;
    }
    setTournaments(previous => previous.map(tournament => tournament.id === updated.id ? updated : tournament));
    setScoreMatch(null);
    const winnerName = winner === 'A' ? scoreMatch.teamAName : scoreMatch.teamBName;
    addToast(updated.status === 'finished'
      ? `Giải đã kết thúc. Đội vô địch: ${winnerName}`
      : `Đã lưu kết quả. Đội thắng: ${winnerName}`, 'success');
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">
              {adminMode ? 'Quản trị Vòng đời Giải đấu' : 'Vận hành Giải đấu tại Chi nhánh'}
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              {adminMode
                ? 'Tạo giải đôi theo chi nhánh, công bố mở cổng đăng ký và theo dõi vòng đời 5 giai đoạn.'
                : 'Duyệt đội đăng ký, xếp nhánh tự động có BYE, gán lịch sân (kiểm tra trùng lịch) và nhập kết quả.'}
            </p>
          </div>
          {adminMode && (
            <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>
              Tạo giải đấu mới
            </Button>
          )}
        </div>

        {/* Tournament Selector & Lifecycle Stepper */}
        {activeTrn && (
          <div className="card-surface p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="w-full md:w-96">
                <SelectInput
                  label="Chọn giải đấu thao tác"
                  value={activeTrn.id}
                  onChange={(e) => { setSelectedTrnId(e.target.value); setOpsTab('teams'); }}
                  options={visibleTournaments.map(t => {
                    const pending = t.teams.filter(team => team.status === 'pending').length;
                    return {
                      value: t.id,
                      label: `${t.code} — ${t.name}${pending ? ` (${pending} đội chờ duyệt)` : ''}`,
                    };
                  })}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasInvalidResults && !hasValidResults && (
                  <Button variant="secondary" size="sm" onClick={handleGenerateBracket}>
                    Xếp lại nhánh lỗi
                  </Button>
                )}
                {activeTrn.status === 'draft' && role === 'Admin' && (
                  <Button variant="primary" size="sm" onClick={() => setPublishTarget(activeTrn)}>
                    Công bố giải đấu
                  </Button>
                )}
                {activeTrn.status === 'open' && (
                  <Button variant="secondary" size="sm" onClick={() => setCloseRegConfirm(true)}>
                    Đóng cổng đăng ký
                  </Button>
                )}
                {activeTrn.status !== 'draft' && (
                  <Button variant="secondary" size="sm" onClick={() => setPreviewTrnId(activeTrn.id)}>
                    Xem chi tiết công khai
                  </Button>
                )}
              </div>
            </div>

            <Stepper
              steps={['1. Bản nháp', '2. Công bố / Mở ĐK', '3. Đóng đăng ký', '4. Đang diễn ra', '5. Kết thúc']}
              currentStep={lifecycleStep(activeTrn.status)}
            />
          </div>
        )}

        {activeTrn && <TournamentResultSummary tournament={activeTrn} />}

        {activeTrn?.status === 'draft' && (
          <InlineBanner tone="info" title="Giải đang ở trạng thái nháp"
            description="Giải sẽ xuất hiện trên trang giải đấu và nhận đăng ký sau khi Admin công bố." />
        )}

        {activeTrn && activeTrn.status !== 'draft' && (
          <>
            <Tabs
              tabs={[
                { id: 'teams', label: 'Đội đăng ký & Duyệt', count: activeTrn.teams.length },
                { id: 'bracket', label: 'Sơ đồ nhánh & BYE' },
                { id: 'matches', label: 'Xếp sân & Nhập kết quả', count: activeTrn.matches.length },
              ]}
              activeId={opsTab}
              onChange={(id) => setOpsTab(id as 'teams' | 'bracket' | 'matches')}
            />

            {opsTab === 'teams' && (
              <div className="card-surface overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                      <th className="py-3.5 px-4">Tên đội</th>
                      <th className="py-3.5 px-4">Thành viên 1</th>
                      <th className="py-3.5 px-4">Thành viên 2</th>
                      <th className="py-3.5 px-4">Trạng thái</th>
                      <th className="py-3.5 px-4 text-right">Duyệt / Từ chối</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {activeTrn.teams.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-ink-secondary text-sm">
                          Chưa có đội đăng ký giải này.
                        </td>
                      </tr>
                    ) : (
                      activeTrn.teams.map((tm) => (
                        <tr key={tm.id}>
                          <td className="py-3.5 px-4 font-bold text-ink">{tm.name}</td>
                          <td className="py-3.5 px-4 num-tabular">
                            {tm.member1Name} ({tm.member1Phone})
                          </td>
                          <td className="py-3.5 px-4 num-tabular">
                            {tm.member2Name} ({tm.member2Phone})
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={tm.status} />
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            {tm.status === 'pending' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() => {
                                    setTournaments((prev) =>
                                      prev.map((t) =>
                                        t.id === activeTrn.id
                                          ? {
                                              ...t,
                                              teams: t.teams.map((x) =>
                                                x.id === tm.id ? { ...x, status: 'approved' } : x
                                              ),
                                            }
                                          : t
                                      )
                                    );
                                    addToast(`Đã duyệt đội "${tm.name}"`, 'success');
                                  }}
                                >
                                  Duyệt đội
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setTournaments((prev) =>
                                      prev.map((t) =>
                                        t.id === activeTrn.id
                                          ? {
                                              ...t,
                                              teams: t.teams.map((x) =>
                                                x.id === tm.id
                                                  ? { ...x, status: 'rejected', rejectReason: 'Không đủ điều kiện' }
                                                  : x
                                              ),
                                            }
                                          : t
                                      )
                                    );
                                    addToast(`Đã từ chối đội "${tm.name}"`, 'warning');
                                  }}
                                >
                                  Từ chối
                                </Button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {opsTab === 'bracket' && (
              <div className="card-surface p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-ink">Sơ đồ nhánh loại trực tiếp</h2>
                    <p className="text-xs text-ink-secondary">
                      Sơ đồ được xếp theo số đội đã duyệt. Đội được đặc cách sẽ vào vòng sau.
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Shuffle className="w-4 h-4" />}
                    disabled={Boolean(hasValidResults) || !['closed', 'ongoing'].includes(activeTrn.status)}
                    onClick={handleGenerateBracket}
                  >
                    {activeTrn.matches.length ? 'Xếp lại nhánh' : 'Xếp nhánh'}
                  </Button>
                </div>
                <SingleEliminationBracket
                  matches={activeTrn.matches}
                  onSelectMatch={(m) => {
                    openMatchScore(m);
                  }}
                />
              </div>
            )}

            {opsTab === 'matches' && (
              <div className="card-surface overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                      <th className="py-3.5 px-4">Vòng đấu</th>
                      <th className="py-3.5 px-4">Cặp đấu</th>
                      <th className="py-3.5 px-4">Sân & Giờ thi đấu</th>
                      <th className="py-3.5 px-4">Tỉ số các set</th>
                      <th className="py-3.5 px-4 text-right">Thao tác vận hành</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {activeTrn.matches.map((m) => (
                      <tr key={m.id}>
                        <td className="py-3.5 px-4 font-semibold text-brand">{m.roundLabel}</td>
                        <td className="py-3.5 px-4">
                          <span className={m.winner === 'A' ? 'font-bold text-ink' : ''}>{m.teamAName}</span>
                          <span className="mx-2 text-ink-secondary">vs</span>
                          <span className={m.winner === 'B' ? 'font-bold text-ink' : ''}>{m.teamBName}</span>
                          <MatchOutcomeLabels match={m} />
                        </td>
                        <td className="py-3.5 px-4 num-tabular text-xs">
                          {m.courtCode ? `Sân ${m.courtCode} · ${m.scheduledTime}` : m.isBye ? 'BYE' : 'Chưa xếp sân'}
                        </td>
                        <td className="py-3.5 px-4 num-tabular font-semibold">
                          {m.setScores || '—'}
                          {m.revisions.length > 0 && (
                            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-state-warning-bg text-state-warning">
                              Đã sửa ({m.revisions.length})
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          {isPlayableMatch(m) && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setScheduleMatch(m);
                                  setSchedCourtCode(m.courtCode ?? courts.find(court => court.branchId === activeTrn.branchId)?.code ?? '');
                                  setSchedTime(m.scheduledTime ?? '18:00');
                                  setSchedConflict409(null);
                                }}
                              >
                                Xếp lịch sân
                              </Button>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => openMatchScore(m)}
                              >
                                {m.setScores ? 'Sửa tỉ số' : 'Nhập kết quả'}
                              </Button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Modal: Tạo giải mới (Admin) */}
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Tạo Giải đấu Đôi mới (Trạng thái Nháp)"
          footer={
            <>
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!newName.trim() || newDate < today) {
                    addToast('Nhập tên giải và chọn ngày thi đấu từ hôm nay.', 'warning');
                    return;
                  }
                  const created: Tournament = {
                    id: `trn-${Date.now()}`,
                    code: `TRN-2027-0${tournaments.length + 1}`,
                    name: newName,
                    branchId: selectedBranchId,
                    status: 'draft',
                    tournamentDate: newDate,
                    registrationOpen: today,
                    registrationDeadline: newDate,
                    maxTeams: 8,
                    formatDescription: 'Giải đôi loại trực tiếp miễn phí trong phạm vi chi nhánh.',
                    prizes: {
                      first: newPrize,
                      second: 'Huy chương Bạc + Túi thi đấu',
                      third: 'Đồng Hạng Ba: Huy chương Đồng + Bóng X-40',
                    },
                    teams: [],
                    matches: [],
                  };
                  setTournaments((prev) => [created, ...prev]);
                  setSelectedTrnId(created.id);
                  setCreateOpen(false);
                  addToast(`Đã lưu bản nháp giải ${created.code}`, 'success');
                }}
              >
                Lưu bản nháp giải
              </Button>
            </>
          }
        >
          <TextInput label="Tên giải đấu" required value={newName} onChange={(e) => setNewName(e.target.value)} />
          <TextInput
            label="Mô tả giải thưởng Hạng Nhất"
            value={newPrize}
            onChange={(e) => setNewPrize(e.target.value)}
          />
          <div>
            <label htmlFor="new-trn-date" className="block text-sm font-medium text-ink mb-1.5">
              Ngày thi đấu chính thức
            </label>
            <input
              id="new-trn-date"
              type="date" min={today} required
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full h-10 rounded-control border border-line px-3 text-sm num-tabular bg-surface"
            />
          </div>
        </Modal>

        {/* Confirm Modal: Công bố giải */}
        <ConfirmModal
          open={Boolean(publishTarget)}
          onClose={() => setPublishTarget(null)}
          title={`Công bố giải "${publishTarget?.name}"?`}
          description="Sau khi công bố, giải đấu sẽ xuất hiện công khai trên trang Giải đấu để hội viên đăng ký đội đôi."
          confirmLabel="Công bố & Mở đăng ký"
          onConfirm={() => {
            if (!publishTarget) return;
            if (publishTarget.registrationDeadline < today || publishTarget.tournamentDate < today) {
              addToast('Giải đã qua ngày thi đấu hoặc hạn đăng ký.', 'warning');
              return;
            }
            setTournaments((prev) =>
              prev.map((t) => (t.id === publishTarget.id ? { ...t, status: 'open' } : t))
            );
            addToast('Đã công bố giải đấu công khai', 'success');
          }}
        />

        {/* Confirm Modal: Đóng đăng ký */}
        <ConfirmModal
          open={closeRegConfirm}
          onClose={() => setCloseRegConfirm(false)}
          title="Đóng cổng đăng ký đội?"
          description="Khách hàng sẽ không thể gửi thêm đơn đăng ký mới để Ban tổ chức chốt danh sách và xếp nhánh."
          confirmLabel="Đóng đăng ký"
          onConfirm={() => {
            if (!activeTrn) return;
            setTournaments((prev) =>
              prev.map((t) => (t.id === activeTrn.id ? { ...t, status: 'closed' } : t))
            );
            addToast('Đã đóng cổng đăng ký giải đấu', 'info');
          }}
        />

        {/* Modal: Xếp lịch sân cho trận (Có kiểm tra xung đột 409!) */}
        <Modal
          open={Boolean(scheduleMatch)}
          onClose={() => setScheduleMatch(null)}
          title={scheduleMatch ? `Xếp sân — ${scheduleMatch.roundLabel}` : 'Xếp sân trận đấu'}
          description={scheduleMatch ? `${scheduleMatch.teamAName} vs ${scheduleMatch.teamBName}` : ''}
          footer={
            <>
              <Button variant="secondary" onClick={() => setScheduleMatch(null)}>
                Hủy
              </Button>
              <Button variant="primary" disabled={!activeTrn || !futureSlot(activeTrn.tournamentDate, schedTime, now)}
                onClick={handleSaveMatchSchedule}>
                Lưu lịch trận đấu
              </Button>
            </>
          }
        >
          <SelectInput
            label="Chọn sân thi đấu tại chi nhánh"
            value={schedCourtCode}
            onChange={(e) => {
              setSchedCourtCode(e.target.value);
              setSchedConflict409(null);
            }}
            options={courts
              .filter((c) => c.branchId === (activeTrn?.branchId || effectiveBranchId))
              .map((c) => ({ value: c.code, label: `Sân ${c.code}` }))}
          />
          <SelectInput
            label="Giờ bắt đầu trận (60 phút)"
            value={schedTime}
            onChange={(e) => {
              setSchedTime(e.target.value);
              setSchedConflict409(null);
            }}
            options={generateHalfHourSlots('08:00', '20:30').map((s) => ({
              value: s, label: s, disabled: !activeTrn || !futureSlot(activeTrn.tournamentDate, s, now),
            }))}
          />
          {activeTrn && !futureSlot(activeTrn.tournamentDate, schedTime, now) &&
            <p role="alert">Ngày hoặc giờ thi đấu đã qua. Hãy chọn thời gian khác.</p>}
          {schedConflict409 && (
            <InlineBanner tone="danger" title="Không thể xếp sân" description={schedConflict409} />
          )}
        </Modal>

        {/* Modal: Nhập / Sửa kết quả trận đấu (Có cảnh báo & lịch sử Revision!) */}
        <Modal
          open={Boolean(scoreMatch)}
          onClose={() => setScoreMatch(null)}
          title={scoreMatch ? `Nhập kết quả — ${scoreMatch.roundLabel}` : 'Kết quả trận đấu'}
          description={scoreMatch ? `${scoreMatch.teamAName} (Đội A) vs ${scoreMatch.teamBName} (Đội B)` : ''}
          footer={
            <>
              <Button variant="secondary" onClick={() => setScoreMatch(null)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={handleSaveMatchScore}>
                Lưu tỉ số & Tiến nhánh
              </Button>
            </>
          }
        >
          {scoreMatch && (
            <div className="space-y-4">
              {scoreMatch.setScores && (
                <InlineBanner
                  tone="warning"
                  title="Cảnh báo sửa kết quả đã ghi nhận"
                  description="Mọi thay đổi tỉ số sau khi đã công bố sẽ được ghi vết vào dòng thời gian lịch sử chỉnh sửa (Revision) và cập nhật lại đội đi tiếp."
                />
              )}

              <div className="grid grid-cols-2 gap-3.5">
                <TextInput
                  label={`Set 1 — ${scoreMatch.teamAName}`}
                  type="number"
                  value={set1A}
                  onChange={(e) => setSet1A(e.target.value)}
                />
                <TextInput
                  label={`Set 1 — ${scoreMatch.teamBName}`}
                  type="number"
                  value={set1B}
                  onChange={(e) => setSet1B(e.target.value)}
                />
                <TextInput
                  label={`Set 2 — ${scoreMatch.teamAName}`}
                  type="number"
                  value={set2A}
                  onChange={(e) => setSet2A(e.target.value)}
                />
                <TextInput
                  label={`Set 2 — ${scoreMatch.teamBName}`}
                  type="number"
                  value={set2B}
                  onChange={(e) => setSet2B(e.target.value)}
                />
              </div>

              {needsThirdSet && (
                <div className="grid grid-cols-2 gap-3.5">
                  <TextInput label={`Set 3 — ${scoreMatch.teamAName}`} type="number" value={set3A}
                    onChange={event => setSet3A(event.target.value)} />
                  <TextInput label={`Set 3 — ${scoreMatch.teamBName}`} type="number" value={set3B}
                    onChange={event => setSet3B(event.target.value)} />
                </div>
              )}

              <p className="text-xs font-semibold text-brand">
                Đội thắng tiến vào vòng sau. Khi đủ kết quả và xác định được đội vô địch, giải chuyển sang Kết thúc.
              </p>

              {scoreMatch.setScores && (
                <TextInput
                  label="Lý do hiệu chỉnh kết quả (Bắt buộc khi sửa)"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                />
              )}

              {scoreMatch.revisions.length > 0 && (
                <div className="pt-3 border-t border-line space-y-2">
                  <p className="text-xs font-bold text-ink">Lịch sử các lần chỉnh sửa kết quả (Revision):</p>
                  <Timeline
                    items={scoreMatch.revisions.map((rv) => ({
                      time: rv.time,
                      title: `Sửa từ "${rv.previousScore}" thành "${rv.newScore}"`,
                      subtitle: `${rv.actor} · ${rv.note}`,
                      tone: 'warning',
                    }))}
                  />
                </div>
              )}
            </div>
          )}
        </Modal>
        {previewTrnId && (
          <TournamentDetailModal id={previewTrnId} onClose={() => setPreviewTrnId(null)} />
        )}
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   4. QUẢN LÝ HUẤN LUYỆN VIÊN & LỊCH TUẦN 7 CỘT (/admin/coaches)
========================================================= */
export const AdminCoachesPage: React.FC = () => {
  const {
    role,
    effectiveBranchId,
    branches,
    coaches,
    setCoaches,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [branchId, setBranchId] = useState(effectiveBranchId);
  const [selectedCoachId, setSelectedCoachId] = useState('coach-1');
  const [isDragging, setIsDragging] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cSpecialty, setCSpecialty] = useState('');
  const [cRate, setCRate] = useState('250000');

  if (role === 'Guest' || role === 'Customer') return <ErrorStateScreen code="403" />;

  const activeBranchId = role === 'Staff' ? effectiveBranchId : branchId;
  const branchCoaches = coaches.filter((c) => c.branchId === activeBranchId);
  const activeCoach = branchCoaches.find((c) => c.id === selectedCoachId) || branchCoaches[0];

  const weekDays = [
    { idx: 1, label: 'Thứ 2' },
    { idx: 2, label: 'Thứ 3' },
    { idx: 3, label: 'Thứ 4' },
    { idx: 4, label: 'Thứ 5' },
    { idx: 5, label: 'Thứ 6' },
    { idx: 6, label: 'Thứ 7' },
    { idx: 7, label: 'Chủ nhật' },
  ];

  const coachTimeSlots = generateHalfHourSlots('07:00', '20:30');

  const toggleCoachSlot = (slotKey: string) => {
    if (!activeCoach || activeCoach.bookedSlots[slotKey]) return;
    setCoaches((prev) =>
      prev.map((ch) => {
        if (ch.id !== activeCoach.id) return ch;
        const exists = ch.availableSlots.includes(slotKey);
        return {
          ...ch,
          availableSlots: exists
            ? ch.availableSlots.filter((k) => k !== slotKey)
            : [...ch.availableSlots, slotKey],
        };
      })
    );
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div
        className="space-y-6"
        onMouseUp={() => setIsDragging(false)}
        onMouseLeave={() => setIsDragging(false)}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Quản lý Huấn luyện viên & Lịch rảnh</h1>
            <p className="text-sm text-ink-secondary mt-1">
              HLV là đối tượng được chi nhánh quản lý hồ sơ (không có tài khoản đăng nhập riêng). Bấm hoặc kéo chuột trên lưới 7 ngày để mở khung 30 phút.
            </p>
          </div>
          {role === 'Admin' && (
            <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setDrawerOpen(true)}>
              Thêm hồ sơ HLV
            </Button>
          )}
        </div>

        {role === 'Admin' && (
          <div className="max-w-xs">
            <SelectInput
              label="Chi nhánh quản lý HLV"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              options={branches.map((b) => ({ value: b.id, label: b.name }))}
            />
          </div>
        )}

        {/* Coach Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {branchCoaches.map((ch) => {
            const selected = activeCoach?.id === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedCoachId(ch.id)}
                className={`text-left p-5 rounded-card border transition-colors duration-150 cursor-pointer ${
                  selected ? 'border-brand bg-brand-soft/50 shadow-card' : 'border-line bg-surface hover:border-line-strong'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-full bg-[#073B2A] text-lime-ball font-bold text-sm flex items-center justify-center shrink-0">
                      {ch.avatarInitials}
                    </span>
                    <div>
                      <p className="text-base font-bold text-ink">{ch.name}</p>
                      <p className="text-xs text-ink-secondary">{ch.certification}</p>
                    </div>
                  </div>
                  <StatusBadge status={ch.isActive ? 'active' : 'inactive'} size="sm" />
                </div>
                <p className="text-xs text-ink-secondary mt-3">{ch.specialty}</p>
                <div className="mt-3 pt-2.5 border-t border-line flex items-center justify-between text-xs num-tabular">
                  <span className="font-bold text-brand">{formatVND(ch.pricePerHour)}/giờ</span>
                  <span className="text-ink-secondary">{ch.availableSlots.length} block 30p mở</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* 7-Column Weekly Availability Grid */}
        {activeCoach && (
          <section className="card-surface p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-ink">
                  Lịch khả dụng hàng tuần — {activeCoach.name}
                </h2>
                <p className="text-xs text-ink-secondary">
                  Bấm hoặc giữ chuột kéo qua các ô để bật/tắt khung 30 phút rảnh. Ô đã có khách đặt bị khóa để tránh xung đột.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-3 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded-sm bg-brand" /> Rảnh
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 h-3 rounded-sm bg-state-info-bg border border-state-info-border" /> Đã có Booking (Khóa)
                  </span>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => addToast(`Đã lưu lịch khả dụng của ${activeCoach.name}`, 'success')}
                >
                  Lưu lịch HLV
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto select-none">
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr className="bg-surface-muted border-b border-line">
                    <th className="py-2.5 px-3 text-left font-semibold text-ink-secondary w-24">Khung 30p</th>
                    {weekDays.map((d) => (
                      <th key={d.idx} className="py-2.5 px-2 font-semibold text-ink border-l border-line">
                        {d.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line num-tabular">
                  {coachTimeSlots.map((slot) => (
                    <tr key={slot}>
                      <td className="py-1.5 px-3 text-left font-semibold text-ink-secondary bg-canvas">{slot}</td>
                      {weekDays.map((d) => {
                        const key = `${d.idx}-${slot}`;
                        const bookedCode = activeCoach.bookedSlots[key];
                        const isFree = activeCoach.availableSlots.includes(key);

                        return (
                          <td key={key} className="p-1 border-l border-line/60">
                            <button
                              type="button"
                              disabled={Boolean(bookedCode)}
                              title={
                                bookedCode
                                  ? `Đã khóa cho Booking ${bookedCode}`
                                  : `${d.label} ${slot} — Bấm để đổi trạng thái rảnh`
                              }
                              onMouseDown={() => {
                                setIsDragging(true);
                                toggleCoachSlot(key);
                              }}
                              onMouseEnter={() => {
                                if (isDragging) toggleCoachSlot(key);
                              }}
                              className={`w-full h-7 rounded text-[11px] font-semibold transition-colors duration-100 ${
                                bookedCode
                                  ? 'bg-state-info-bg text-state-info border border-state-info-border cursor-not-allowed'
                                  : isFree
                                  ? 'bg-brand text-white cursor-pointer'
                                  : 'bg-surface hover:bg-surface-muted text-ink-muted border border-line/70 cursor-pointer'
                              }`}
                            >
                              {bookedCode ? bookedCode : isFree ? 'Rảnh' : ''}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <Modal
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title="Thêm hồ sơ Huấn luyện viên"
          footer={
            <>
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!cName.trim() || !cRate || !Number.isFinite(Number(cRate)) || Number(cRate) < 0) {
                    addToast('Nhập tên huấn luyện viên và đơn giá không âm.', 'warning');
                    return;
                  }
                  const created: Coach = {
                    id: `coach-${Date.now()}`,
                    branchId: activeBranchId,
                    name: cName,
                    phone: '0911 222 333',
                    specialty: cSpecialty || 'Kỹ thuật toàn diện & Chiến thuật đôi',
                    certification: 'PPR Certified Coach',
                    pricePerHour: Number(cRate),
                    isActive: true,
                    avatarInitials: cName
                      .split(' ')
                      .slice(-2)
                      .map((w) => w[0])
                      .join('')
                      .toUpperCase(),
                    availableSlots: ['1-17:00', '1-17:30', '3-17:00', '3-17:30'],
                    bookedSlots: {},
                  };
                  setCoaches((prev) => [...prev, created]);
                  setSelectedCoachId(created.id);
                  setDrawerOpen(false);
                  addToast(`Đã thêm ${created.name}`, 'success');
                }}
              >
                Lưu hồ sơ HLV
              </Button>
            </>
          }
        >
          <TextInput label="Họ tên HLV" required value={cName} onChange={(e) => setCName(e.target.value)} placeholder="HLV Nguyễn Hải Đăng…" />
          <TextInput label="Chuyên môn đào tạo" value={cSpecialty} onChange={(e) => setCSpecialty(e.target.value)} placeholder="Dink & Third-shot drop…" />
          <TextInput label="Đơn giá huấn luyện mỗi giờ (VND)" type="number" min={0} required value={cRate} onChange={(e) => setCRate(e.target.value)} />
        </Modal>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   5. DASHBOARD VẬN HÀNH CHI NHÁNH (/ops/dashboard)
========================================================= */
export const OpsDashboardPage: React.FC = () => {
  const {
    role,
    effectiveBranchId,
    branches,
    courts,
    courtTypes,
    bookings,
    orders,
    maintenanceBlocks,
    tournaments,
    simState,
    setSimState,
  } = useApp();
  const navigate = useNavigate();

  if (role === 'Guest' || role === 'Customer') return <ErrorStateScreen code="403" />;

  const branch = branches.find((b) => b.id === effectiveBranchId) || branches[0];
  const branchBookings = bookings.filter((b) => b.branchId === effectiveBranchId);
  const branchOrders = orders.filter((o) => o.branchId === effectiveBranchId);
  const branchCourts = courts.filter((c) => c.branchId === effectiveBranchId);

  const netCollectedToday = branchOrders.reduce((sum, o) => sum + (o.paidAmount - o.refundedAmount), 0);
  const activePlaying = branchBookings.filter((b) => b.status === 'checked-in').length;
  const pendingCount = branchBookings.filter((b) => ['held', 'confirmed'].includes(b.status)).length;

  const statusSeries = [
    { label: 'Đã xác nhận', count: branchBookings.filter((b) => b.status === 'confirmed').length, color: '#0B6E4F' },
    { label: 'Đang chơi', count: activePlaying, color: '#1D4ED8' },
    { label: 'Hoàn thành', count: branchBookings.filter((b) => b.status === 'completed').length, color: '#5B6B65' },
    { label: 'Đang giữ', count: branchBookings.filter((b) => b.status === 'held').length, color: '#B45309' },
    { label: 'Hủy / No-show', count: branchBookings.filter((b) => ['cancelled', 'no-show'].includes(b.status)).length, color: '#B91C1C' },
  ];
  const maxBar = Math.max(1, ...statusSeries.map((s) => s.count));

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">
              Bảng điều khiển Vận hành — {branch.name}
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Tổng quan ca đặt hôm nay ({formatDateVN(TODAY_STR)}), thực thu ròng tại quầy và các đầu việc cần xử lý ngay.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="secondary" size="sm" onClick={() => navigate('/admin/reports')}>
              Xem báo cáo chi tiết
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate('/ops/bookings')}>
              Đặt Walk-in / Check-in
            </Button>
          </div>
        </div>

        {/* 4 KPI Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Booking trong ngày"
            value={`${branchBookings.length} ca`}
            subtext={`Tại ${branch.name}`}
            tone="brand"
            icon={<Calendar className="w-5 h-5" />}
          />
          <StatCard
            label="Thực thu sau hoàn hôm nay"
            value={formatVND(netCollectedToday)}
            subtext="Đã thu trừ hoàn tiền thực tế"
            tone="brand"
            icon={<CreditCard className="w-5 h-5" />}
          />
          <StatCard
            label="Sân đang sử dụng"
            value={`${activePlaying}/${branchCourts.length} sân`}
            subtext={`${branchCourts.filter((c) => c.status === 'maintenance').length} sân đang bảo trì`}
            icon={<Activity className="w-5 h-5" />}
          />
          <StatCard
            label="Booking chờ xử lý"
            value={`${pendingCount} ca`}
            subtext="Sắp check-in hoặc đang giữ chỗ"
            tone="warning"
            icon={<Users className="w-5 h-5" />}
          />
        </div>

        {/* Middle Row: SVG Bar Chart by Status + Actionable To-do List */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 card-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">Phân bổ số lượng Booking theo trạng thái</h2>
              <span className="text-xs text-ink-secondary num-tabular">Hôm nay · {formatDateVN(TODAY_STR)}</span>
            </div>

            <svg
              viewBox="0 0 520 210"
              role="img"
              aria-label="Biểu đồ cột số lượng Booking theo từng trạng thái"
              className="w-full h-auto"
            >
              {[0, 1, 2, 3, 4].map((step) => {
                const y = 24 + step * 36;
                return <line key={step} x1="36" y1={y} x2="500" y2={y} stroke="#E3E8E6" strokeDasharray="3 3" />;
              })}
              {statusSeries.map((item, idx) => {
                const barH = Math.max(8, (item.count / maxBar) * 130);
                const x = 62 + idx * 88;
                const y = 168 - barH;
                return (
                  <g key={item.label}>
                    <title>{`${item.label}: ${item.count} Booking`}</title>
                    <rect x={x} y={y} width="44" height={barH} rx="6" fill={item.color} />
                    <text x={x + 22} y={y - 7} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F1F1A">
                      {item.count}
                    </text>
                    <text x={x + 22} y={190} textAnchor="middle" fontSize="11" fill="#5B6B65">
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </section>

          <section className="lg:col-span-5 card-surface p-6 space-y-4">
            <h2 className="text-base font-semibold text-ink">Danh sách việc cần xử lý tại quầy</h2>
            <div className="space-y-3">
              <div className="p-3.5 rounded-control bg-state-warning-bg/60 border border-state-warning-border flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-state-warning">Chưa thu tiền trước Check-in</p>
                  <p className="text-xs text-ink mt-0.5 num-tabular">
                    BK-2612-004 (Khách Walk-in · 270.000 đ)
                  </p>
                </div>
                <Button size="sm" variant="primary" className="whitespace-nowrap shrink-0" onClick={() => navigate('/ops/orders/ord-4/collections')}>
                  Ghi thu
                </Button>
              </div>

              <div className="p-3.5 rounded-control bg-canvas border border-line flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-brand">Sắp đến giờ Check-in (18:00)</p>
                  <p className="text-xs text-ink mt-0.5 num-tabular">
                    BK-2612-001 · Sân Q1-04 + HLV Quốc Bảo
                  </p>
                </div>
                <Button size="sm" variant="secondary" className="whitespace-nowrap shrink-0" onClick={() => navigate('/ops/bookings')}>
                  Chuẩn bị
                </Button>
              </div>

              <div className="p-3.5 rounded-control bg-state-info-bg/60 border border-state-info-border flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-state-info">Thu hồi vợt cho thuê (Còn 2/4 cây)</p>
                  <p className="text-xs text-ink mt-0.5 num-tabular">
                    ORD-2612-103 · Sân Q1-02 (Đặng Thảo Vy)
                  </p>
                </div>
                <Button size="sm" variant="secondary" className="whitespace-nowrap shrink-0" onClick={() => navigate('/orders/ord-3')}>
                  Ghi trả
                </Button>
              </div>
            </div>
          </section>
        </div>

        {/* Compact Today's Schedule Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Lịch sân hôm nay (Dạng thu gọn khung chiều tối)</h2>
            <Link to="/ops/schedule" className="text-xs font-semibold text-brand hover:underline">
              Mở toàn màn hình lưới 06:00–22:00
            </Link>
          </div>
          <CourtScheduleGrid
            date={TODAY_STR}
            courts={branchCourts}
            courtTypes={courtTypes}
            bookings={bookings}
            maintenanceBlocks={maintenanceBlocks}
            tournaments={tournaments}
            compact
            onSelectCell={() => navigate('/ops/schedule')}
          />
        </section>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   6. BÁO CÁO DOANH THU THỰC THU & CÔNG SUẤT (/admin/reports)
========================================================= */
export const ReportsPage: React.FC = () => {
  const {
    role,
    effectiveBranchId,
    adminBranchFilter,
    branches,
    courts,
    courtTypes,
    bookings,
    maintenanceBlocks,
    dailyReports,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [periodMode, setPeriodMode] = useState<'day' | 'month'>('day');
  const [branchScope, setBranchScope] = useState<string>(
    role === 'Staff' ? effectiveBranchId : adminBranchFilter
  );
  const [reportTab, setReportTab] = useState<'finance' | 'schedule'>('finance');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  if (role === 'Guest' || role === 'Customer') return <ErrorStateScreen code="403" />;

  const activeScope = role === 'Staff' ? effectiveBranchId : branchScope;

  const scopedRows = useMemo(() => {
    const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];
    return dates.map((dt) => {
      const matching = dailyReports.filter(
        (r) => r.date === dt && (activeScope === 'all' || r.branchId === activeScope)
      );
      return {
        date: dt,
        label: matching[0]?.label || dt.slice(5),
        collected: matching.reduce((s, r) => s + r.collected, 0),
        refunded: matching.reduce((s, r) => s + r.refunded, 0),
        netRevenue: matching.reduce((s, r) => s + r.netRevenue, 0),
        confirmedCount: matching.reduce((s, r) => s + r.confirmedCount, 0),
        completedCount: matching.reduce((s, r) => s + r.completedCount, 0),
        cancelledCount: matching.reduce((s, r) => s + r.cancelledCount, 0),
        noShowCount: matching.reduce((s, r) => s + r.noShowCount, 0),
      };
    });
  }, [dailyReports, activeScope]);

  const branchComparison = useMemo(
    () =>
      branches.map((b) => {
        const rows = dailyReports.filter((r) => r.branchId === b.id);
        return {
          branch: b,
          net: rows.reduce((s, r) => s + r.netRevenue, 0),
          collected: rows.reduce((s, r) => s + r.collected, 0),
        };
      }),
    [branches, dailyReports]
  );

  const totalCollected = scopedRows.reduce((s, r) => s + r.collected, 0);
  const totalRefunded = scopedRows.reduce((s, r) => s + r.refunded, 0);
  const totalNet = totalCollected - totalRefunded;

  // SVG Line Chart coordinates
  const maxRev = Math.max(1000000, ...scopedRows.map((r) => r.netRevenue));
  const linePoints = scopedRows.map((r, i) => {
    const x = 64 + i * 74;
    const y = 175 - (r.netRevenue / maxRev) * 135;
    return { x, y, row: r };
  });
  const polylinePath = linePoints.map((p) => `${p.x},${p.y}`).join(' ');

  const handleExportCsv = () => {
    const header = 'Ngay,Da thu (VND),Da hoan (VND),Thuc thu = Thu - Hoan (VND),Hoan thanh,Xac nhan,Da huy,No-show\n';
    const body = scopedRows
      .map(
        (r) =>
          `${formatDateVN(r.date)},${r.collected},${r.refunded},${r.netRevenue},${r.completedCount},${r.confirmedCount},${r.cancelledCount},${r.noShowCount}`
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bao-cao-thuc-thu-courtline-${TODAY_STR}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addToast('Đã xuất tệp báo cáo CSV thành công', 'success');
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Báo cáo Thực thu & Hiệu suất Sân</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Phân tích dòng tiền thực tế theo ngày/tháng và đối chiếu công suất khai thác giữa các chi nhánh.
            </p>
          </div>
          <Button
            variant="primary"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={handleExportCsv}
          >
            Xuất CSV báo cáo
          </Button>
        </div>

        {/* Explicit Financial Principle Callout required by spec */}
        <InlineBanner
          tone="info"
          title="Nguyên tắc hạch toán: Thực thu tách biệt khỏi Booking xác nhận"
          description="Số liệu Thực thu được tổng hợp trực tiếp từ các giao dịch đã thu thực tế trên Order trừ đi các lệnh hoàn tiền đã hoàn tất (Thực thu = Đã thu − Đã hoàn); không tính gộp các Booking đã xác nhận nhưng chọn thanh toán sau tại sân."
        />

        {/* Filters */}
        <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SelectInput
            label="Kỳ thống kê"
            value={periodMode}
            onChange={(e) => setPeriodMode(e.target.value as 'day' | 'month')}
            options={[
              { value: 'day', label: 'Theo ngày (01/12/2026 – 07/12/2026)' },
              { value: 'month', label: 'Theo tháng (Quý 4/2026)' },
            ]}
          />
          {role === 'Admin' ? (
            <SelectInput
              label="Phạm vi chi nhánh"
              value={branchScope}
              onChange={(e) => setBranchScope(e.target.value)}
              options={[
                { value: 'all', label: 'Toàn hệ thống (3 chi nhánh)' },
                ...branches.map((b) => ({ value: b.id, label: b.name })),
              ]}
            />
          ) : (
            <TextInput
              label="Phạm vi chi nhánh (Staff cố định)"
              value={branches.find((b) => b.id === effectiveBranchId)?.name || ''}
              disabled
            />
          )}
          <div className="p-2.5 rounded-control bg-brand-soft/60 border border-[#B8DFCE] flex flex-col justify-center num-tabular">
            <span className="text-[11px] text-ink-secondary">Thực thu ròng trong kỳ lọc</span>
            <strong className="text-lg text-brand">{formatVND(totalNet)}</strong>
          </div>
        </div>

        <Tabs
          tabs={[
            { id: 'finance', label: 'Doanh thu Thực thu & Tổng hợp Booking' },
            { id: 'schedule', label: 'Tab Lịch sân chi nhánh' },
          ]}
          activeId={reportTab}
          onChange={(id) => setReportTab(id as 'finance' | 'schedule')}
        />

        {reportTab === 'finance' ? (
          <div className="space-y-6">
            {/* Charts Row: SVG Line Chart + SVG Branch Comparison Bar Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-7 card-surface p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink">Xu hướng Thực thu theo ngày (VND)</h2>
                  {hoveredDayIdx !== null && (
                    <span className="text-xs font-bold text-brand num-tabular bg-brand-soft px-2.5 py-1 rounded">
                      Ngày {scopedRows[hoveredDayIdx].label}: {formatVND(scopedRows[hoveredDayIdx].netRevenue)}
                    </span>
                  )}
                </div>

                <svg
                  viewBox="0 0 560 215"
                  role="img"
                  aria-label="Biểu đồ đường doanh thu thực thu 7 ngày"
                  className="w-full h-auto"
                >
                  {[0, 0.5, 1].map((ratio, idx) => {
                    const y = 175 - ratio * 135;
                    const valLabel = `${Math.round((maxRev * ratio) / 1000000)}tr`;
                    return (
                      <g key={idx}>
                        <line x1="48" y1={y} x2="530" y2={y} stroke="#E3E8E6" strokeDasharray="3 3" />
                        <text x="40" y={y + 4} textAnchor="end" fontSize="10" fill="#5B6B65">
                          {valLabel}
                        </text>
                      </g>
                    );
                  })}

                  <polyline
                    fill="none"
                    stroke="#0B6E4F"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polylinePath}
                  />

                  {linePoints.map((pt, idx) => (
                    <g
                      key={pt.row.date}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredDayIdx(idx)}
                      onMouseLeave={() => setHoveredDayIdx(null)}
                    >
                      <title>{`${pt.row.label}: Thực thu ${formatVND(pt.row.netRevenue)}`}</title>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredDayIdx === idx ? 6.5 : 4.5}
                        fill="#FFFFFF"
                        stroke="#0B6E4F"
                        strokeWidth="2.5"
                      />
                      <text x={pt.x} y={198} textAnchor="middle" fontSize="11" fill="#5B6B65">
                        {pt.row.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </section>

              <section className="lg:col-span-5 card-surface p-6 space-y-3">
                <h2 className="text-base font-semibold text-ink">So sánh Thực thu giữa 3 Chi nhánh</h2>
                <svg
                  viewBox="0 0 380 215"
                  role="img"
                  aria-label="Biểu đồ cột so sánh doanh thu thực thu 3 chi nhánh"
                  className="w-full h-auto"
                >
                  {(() => {
                    const maxBranch = Math.max(1, ...branchComparison.map((x) => x.net));
                    return branchComparison.map((item, idx) => {
                      const h = Math.max(14, (item.net / maxBranch) * 130);
                      const x = 48 + idx * 108;
                      const y = 172 - h;
                      return (
                        <g key={item.branch.id}>
                          <title>{`${item.branch.name}: ${formatVND(item.net)}`}</title>
                          <rect
                            x={x}
                            y={y}
                            width="56"
                            height={h}
                            rx="7"
                            fill={idx === 0 ? '#0B6E4F' : idx === 1 ? '#128A63' : '#58A78B'}
                          />
                          <text x={x + 28} y={y - 7} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F1F1A">
                            {(item.net / 1000000).toFixed(1)}tr
                          </text>
                          <text x={x + 28} y={194} textAnchor="middle" fontSize="11" fill="#5B6B65">
                            {item.branch.district}
                          </text>
                        </g>
                      );
                    });
                  })()}
                </svg>
              </section>
            </div>

            {/* Summary Table: Collected, Refunded, Net = Collected - Refunded, Bookings by Status */}
            <div className="card-surface overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                    <th className="py-3.5 px-4">Ngày</th>
                    <th className="py-3.5 px-4 text-right">Đã thu (Order)</th>
                    <th className="py-3.5 px-4 text-right">Đã hoàn</th>
                    <th className="py-3.5 px-4 text-right">Thực thu (Thu − Hoàn)</th>
                    <th className="py-3.5 px-4 text-center">Hoàn thành</th>
                    <th className="py-3.5 px-4 text-center">Đã xác nhận</th>
                    <th className="py-3.5 px-4 text-center">Đã hủy</th>
                    <th className="py-3.5 px-4 text-center">No-show</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line num-tabular">
                  {scopedRows.map((row) => (
                    <tr key={row.date} className="hover:bg-surface-muted/40">
                      <td className="py-3 px-4 font-semibold text-ink">{formatDateVN(row.date)}</td>
                      <td className="py-3 px-4 text-right text-state-success font-medium">
                        {formatVND(row.collected)}
                      </td>
                      <td className="py-3 px-4 text-right text-state-orange">
                        {row.refunded > 0 ? `−${formatVND(row.refunded)}` : '0 đ'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-brand">
                        {formatVND(row.netRevenue)}
                      </td>
                      <td className="py-3 px-4 text-center">{row.completedCount}</td>
                      <td className="py-3 px-4 text-center">{row.confirmedCount}</td>
                      <td className="py-3 px-4 text-center text-state-danger">{row.cancelledCount}</td>
                      <td className="py-3 px-4 text-center text-state-warning">{row.noShowCount}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-brand-soft/50 border-t-2 border-brand/30 font-bold num-tabular">
                    <td className="py-3.5 px-4 text-ink">Tổng cộng kỳ lọc</td>
                    <td className="py-3.5 px-4 text-right text-state-success">{formatVND(totalCollected)}</td>
                    <td className="py-3.5 px-4 text-right text-state-orange">−{formatVND(totalRefunded)}</td>
                    <td className="py-3.5 px-4 text-right text-brand text-base">{formatVND(totalNet)}</td>
                    <td className="py-3.5 px-4 text-center">
                      {scopedRows.reduce((s, r) => s + r.completedCount, 0)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {scopedRows.reduce((s, r) => s + r.confirmedCount, 0)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {scopedRows.reduce((s, r) => s + r.cancelledCount, 0)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {scopedRows.reduce((s, r) => s + r.noShowCount, 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        ) : (
          <CourtScheduleGrid
            date={TODAY_STR}
            courts={courts.filter((c) => activeScope === 'all' || c.branchId === activeScope)}
            courtTypes={courtTypes}
            bookings={bookings}
            maintenanceBlocks={maintenanceBlocks}
          />
        )}
      </div>
    </PageStateBoundary>
  );
};
