import type { MatchRevision, Tournament, TournamentMatch } from '../types/domain';

type Slot = { name: string; from?: TournamentMatch };

/** Kiểm tra trận đã có hai đội thi đấu. */
export function isPlayableMatch(match: TournamentMatch): boolean {
  const ready = (name: string) => name.trim().length > 0 && name !== 'BYE' && !name.startsWith('Chờ thắng ');
  return !match.isBye && ready(match.teamAName) && ready(match.teamBName);
}

/** Lấy đội thắng và đội thua từ kết quả đã ghi. */
export function getMatchOutcome(match: TournamentMatch) {
  if (!isPlayableMatch(match) || !match.setScores || !match.winner) return null;
  return {
    winner: match.winner === 'A' ? match.teamAName : match.teamBName,
    loser: match.winner === 'A' ? match.teamBName : match.teamAName,
    score: match.setScores,
  };
}

/** Lấy kết quả chung kết của giải đã kết thúc. */
export function getTournamentResult(tournament: Tournament) {
  if (tournament.status !== 'finished' || !tournament.matches.length) return null;
  const lastRound = Math.max(...tournament.matches.map(match => match.round));
  const finalists = tournament.matches.filter(match => match.round === lastRound);
  return finalists.length === 1 ? getMatchOutcome(finalists[0]) : null;
}

/** Tạo sơ đồ loại trực tiếp theo số đội đã duyệt. */
export function buildTournamentBracket(teamNames: string[]): TournamentMatch[] {
  let slots: Slot[] = teamNames.map(name => ({ name }));
  const matches: TournamentMatch[] = [];

  for (let round = 1; slots.length > 1; round++) {
    const fullRoundSize = 2 ** Math.floor(Math.log2(slots.length));
    const matchCount = slots.length === fullRoundSize ? slots.length / 2 : slots.length - fullRoundSize;
    const byeCount = slots.length - matchCount * 2;
    const next: Slot[] = slots.slice(0, byeCount);
    const roundName = fullRoundSize === 2 && slots.length === 2 ? 'Chung kết'
      : slots.length === 4 ? 'Bán kết' : slots.length === 8 ? 'Tứ kết' : `Vòng ${round}`;

    for (let index = 0; index < matchCount; index++) {
      const [a, b] = slots.slice(byeCount + index * 2, byeCount + index * 2 + 2);
      const match: TournamentMatch = {
        id: `gen-${round}-${index + 1}`,
        round,
        roundLabel: roundName === 'Chung kết' ? roundName : `${roundName} ${index + 1}`,
        matchOrder: index + 1,
        teamAName: a.name,
        teamBName: b.name,
        revisions: [],
      };
      if (a.from) Object.assign(a.from, { nextMatchId: match.id, nextSlot: 'A' });
      if (b.from) Object.assign(b.from, { nextMatchId: match.id, nextSlot: 'B' });
      matches.push(match);
      next.push({ name: `Chờ thắng ${match.roundLabel}`, from: match });
    }
    slots = next;
  }
  return matches;
}

/** Sửa nhánh demo cũ của giải hai đội thành một trận chung kết. */
export function repairTwoTeamBracket(tournament: Tournament): Tournament {
  if (!['ongoing', 'finished'].includes(tournament.status) || !tournament.matches.length) return tournament;
  const approved = tournament.teams.filter(team => team.status === 'approved');
  if (approved.length !== 2) return tournament;

  const [teamA, teamB] = approved.map(team => team.name);
  const headToHead = tournament.matches.filter(match => isPlayableMatch(match) && (
    (match.teamAName === teamA && match.teamBName === teamB) ||
    (match.teamAName === teamB && match.teamBName === teamA)
  ));
  const existing = headToHead.find(match => match.winner && match.setScores)
    ?? headToHead.find(match => match.roundLabel === 'Chung kết')
    ?? headToHead[0];
  const status = existing?.winner && existing.setScores ? 'finished' : 'ongoing';

  if (existing && tournament.matches.length === 1 && existing.roundLabel === 'Chung kết' &&
      !existing.nextMatchId && tournament.status === status) return tournament;

  const [newFinal] = buildTournamentBracket([teamA, teamB]);
  const final = existing
    ? { ...existing, round: newFinal.round, roundLabel: newFinal.roundLabel,
        matchOrder: newFinal.matchOrder, nextMatchId: undefined, nextSlot: undefined }
    : newFinal;
  return { ...tournament, status, matches: [final] };
}

/** Ghi kết quả, cập nhật đội đi tiếp và kết thúc giải khi đủ kết quả. */
export function applyTournamentResult(
  tournament: Tournament,
  matchId: string,
  winner: 'A' | 'B',
  setScores: string,
  revision: Pick<MatchRevision, 'time' | 'actor' | 'note'>
): Tournament | null {
  if (!['ongoing', 'finished'].includes(tournament.status)) return null;
  const current = tournament.matches.find(match => match.id === matchId);
  if (!current || !isPlayableMatch(current)) return null;
  const following = current.nextMatchId
    ? tournament.matches.find(match => match.id === current.nextMatchId)
    : tournament.matches.find(match =>
      match.round === current.round + 1 && match.matchOrder === Math.ceil(current.matchOrder / 2)
    );
  const followingSlot = current.nextSlot ?? (current.matchOrder % 2 === 1 ? 'A' : 'B');
  const winnerName = winner === 'A' ? current.teamAName : current.teamBName;
  if (following?.setScores && (followingSlot === 'A' ? following.teamAName : following.teamBName) !== winnerName) {
    return null;
  }

  const matches = tournament.matches.map(match => {
    if (match.id === current.id) {
      const revisions = current.setScores
        ? [...match.revisions, { ...revision, previousScore: current.setScores, newScore: setScores }]
        : match.revisions;
      return { ...match, winner, setScores, revisions };
    }
    if (match.id === following?.id) {
      return followingSlot === 'A' ? { ...match, teamAName: winnerName } : { ...match, teamBName: winnerName };
    }
    return match;
  });
  const finished = matches.every(match => match.isBye || (isPlayableMatch(match) && Boolean(match.winner && match.setScores)));
  return { ...tournament, status: finished ? 'finished' : 'ongoing', matches };
}
