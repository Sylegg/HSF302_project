import type { CourtSchedule, ScheduleAllocation, ScheduleCourt } from '../../api/tv2';

export type ScheduleCell = {court: ScheduleCourt; time: string; allocation?: ScheduleAllocation};
export type RequestTiming = {requestedAt: number; receivedAt: number};

export function reconcileScheduleSelection(selected: ScheduleCell | null,
  schedule: CourtSchedule): ScheduleCell | null {
  if (!selected) return null;
  const allocation = selected.allocation
    && schedule.allocations.find(row => row.allocationId === selected.allocation?.allocationId);
  if (selected.allocation && !allocation) return null;
  const court = schedule.courts.find(row => row.courtId === (allocation?.courtId ?? selected.court.courtId));
  if (!court) return null;
  if (!allocation && !scheduleRangeIsFree(schedule, court, minutes(selected.time), 30)) return null;
  return {...selected, court, allocation};
}

function minutes(value: string) {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

export function scheduleCellIsOpen(schedule: CourtSchedule, court: ScheduleCourt, start: number, duration = 30) {
  if (court.courtStatus !== 'active' || schedule.operatingStatus !== 'active') return false;
  let covered = start;
  for (const hours of schedule.hours) {
    const end = minutes(hours.closeTime);
    if (minutes(hours.openTime) <= covered && end > covered) covered = end;
    if (covered >= start + duration) return true;
  }
  return false;
}

export function scheduleRangeIsFree(schedule: CourtSchedule, court: ScheduleCourt, start: number, duration: number,
  movingMatch?: { tournamentId: string; matchNo: number }) {
  if (!scheduleCellIsOpen(schedule, court, start, duration)) return false;
  const startsAt = Date.parse(schedule.dayStartsAt) + start * 60_000;
  const endsAt = startsAt + duration * 60_000;
  return !schedule.allocations.some(row => row.courtId === court.courtId
    && Date.parse(row.startsAt) < endsAt && Date.parse(row.endsAt) > startsAt
    && !(movingMatch && row.status === 'allocated'
      && row.tournamentId === movingMatch.tournamentId && row.matchNo === movingMatch.matchNo));
}

export function backendTime(checkedAt: string, timing: RequestTiming, monotonicNow: number) {
  const midpoint = (timing.requestedAt + timing.receivedAt) / 2;
  return Date.parse(checkedAt) + Math.max(timing.receivedAt, monotonicNow) - midpoint;
}

export function holdRefreshRemaining(expiresAt: number, checkedAt: string, timing: RequestTiming, monotonicNow: number) {
  // The backend snapshot was sampled during this request. Recheck conservatively if it arrived late.
  return expiresAt - Date.parse(checkedAt) - (Math.max(timing.receivedAt, monotonicNow) - timing.requestedAt);
}
