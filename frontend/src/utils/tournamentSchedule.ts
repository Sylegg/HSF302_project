import type { Tournament } from '../types/domain';
import { timeToMinutes } from './format';

/** Tìm trận khác chiếm cùng sân trong khung 60 phút. */
export function findTournamentCourtConflict(
  tournaments: Tournament[],
  currentTournament: Tournament,
  matchId: string,
  courtCode: string,
  startTime: string
) {
  const start = timeToMinutes(startTime);
  const end = start + 60;

  for (const tournament of tournaments) {
    if (tournament.branchId !== currentTournament.branchId) continue;

    const match = tournament.matches.find(item => {
      if (tournament.id === currentTournament.id && item.id === matchId) return false;
      if (item.isBye || item.courtCode !== courtCode || !item.scheduledTime ||
          item.scheduledDate !== currentTournament.tournamentDate) return false;

      const scheduledStart = timeToMinutes(item.scheduledTime);
      return scheduledStart < end && scheduledStart + 60 > start;
    });
    if (match) return { tournament, match };
  }

  return undefined;
}
