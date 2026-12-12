import { addMinutes } from '../api/tv3';
import { timeToMinutes } from './format';

export const bookingTimes = Array.from({ length: 48 }, (_, i) => addMinutes('00:00', i * 30));
export const bookingStartTimes = bookingTimes.slice(0, -2);

export function bookingDurations(start: string) {
  const minute = timeToMinutes(start);
  if (!bookingStartTimes.includes(start)) return [];
  return bookingTimes.slice(minute / 30 + 2).map(end => timeToMinutes(end) - minute);
}

export function readBookingSelection(params: URLSearchParams) {
  const date = params.get('date') ?? '';
  const startTime = params.get('startTime') ?? params.get('time') ?? '';
  const duration = Number(params.get('duration'));
  const endTime = params.get('endTime') ?? (startTime && duration ? addMinutes(startTime, duration) : '');
  const validSlot = bookingTimes.includes(startTime) && bookingTimes.includes(endTime)
    && timeToMinutes(endTime) - timeToMinutes(startTime) >= 60;
  const count = params.get('courtCount') ?? params.get('courts') ?? '';

  return {
    branch: params.get('branch') ?? params.get('branchId') ?? '',
    courtTypeId: params.get('courtTypeId') ?? params.get('type') ?? '',
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date + 'T00:00:00Z').toJSON()?.slice(0, 10) === date
      ? date : '',
    startTime: validSlot ? startTime : '',
    endTime: validSlot ? endTime : '',
    courtCount: /^(?:[1-9]|1\d|20)$/.test(count) ? count : '1',
  };
}

export function bookingSelectionSearch(selection: ReturnType<typeof readBookingSelection>) {
  return new URLSearchParams(selection).toString();
}

export function isBookingEntry(pathname: string) {
  return pathname === '/bookings/new' || pathname === '/recurring/new';
}
