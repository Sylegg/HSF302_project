import type { Availability } from '../../api/tv2';

type Sample = Pick<Availability, 'availableCourtCount' | 'maxCourtsPerBooking' | 'checkedAt'>;

export function latestCapacity(first?: Sample, second?: Sample) {
  if (!first || (second && Date.parse(second.checkedAt) >= Date.parse(first.checkedAt))) return second;
  return first;
}

export function selectCourtQuantity(sample: Sample | undefined, requested: string) {
  const maxCount = sample ? Math.min(sample.maxCourtsPerBooking, sample.availableCourtCount) : 0;
  const numeric = Number(requested);
  const preferred = Number.isSafeInteger(numeric) && numeric > 0 ? numeric : 1;
  return {maxCount, count: Math.min(maxCount, preferred)};
}

export function bookingThrough(today: string) {
  const end = new Date(`${today}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 30);
  return end.toISOString().slice(0, 10);
}
