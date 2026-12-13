import React, { useMemo, useState } from 'react';
import { Booking, Court, CourtType, MaintenanceBlock, Tournament } from '../../types/domain';
import { TODAY_STR } from '../../data/mockData';
import { generateHalfHourSlots, timeToMinutes } from '../../utils/format';

export type CellStateKind =
  | 'empty'
  | 'held'
  | 'booked'
  | 'playing'
  | 'tournament'
  | 'maintenance'
  | 'closed'
  | 'past';

export interface ScheduleCellInfo {
  kind: CellStateKind;
  court: Court;
  slotTime: string;
  booking?: Booking;
  maintenance?: MaintenanceBlock;
  tournamentName?: string;
}

export const CourtScheduleGrid: React.FC<{
  date: string;
  courts: Court[];
  courtTypes: CourtType[];
  bookings: Booking[];
  maintenanceBlocks: MaintenanceBlock[];
  tournaments?: Tournament[];
  compact?: boolean;
  onSelectCell?: (cell: ScheduleCellInfo) => void;
}> = ({
  date,
  courts,
  courtTypes,
  bookings,
  maintenanceBlocks,
  tournaments = [],
  compact = false,
  onSelectCell,
}) => {
  // Simulated current time on TODAY_STR is 15:30
  const nowMinutes = 15 * 60 + 30;

  const getCellInfo = (court: Court, slot: string): ScheduleCellInfo => {
    const slotMin = timeToMinutes(slot);

    // 1. Court inactive/maintenance
    const mnt = maintenanceBlocks.find(
      (m) =>
        m.date === date &&
        m.courtIds.includes(court.id) &&
        timeToMinutes(m.startTime) <= slotMin &&
        timeToMinutes(m.endTime) > slotMin
    );
    if (mnt || court.status === 'inactive') {
      return { kind: 'maintenance', court, slotTime: slot, maintenance: mnt };
    }

    // 2. Tournament match scheduled on this court
    for (const trn of tournaments) {
      const match = trn.matches.find(
        (m) =>
          m.courtCode === court.code &&
          m.scheduledDate === date &&
          m.scheduledTime &&
          timeToMinutes(m.scheduledTime) <= slotMin &&
          timeToMinutes(m.scheduledTime) + 60 > slotMin
      );
      if (match) {
        return { kind: 'tournament', court, slotTime: slot, tournamentName: `${trn.code} · ${match.roundLabel}` };
      }
    }

    // 3. Active booking
    const bk = bookings.find(
      (b) =>
        b.date === date &&
        b.courtId === court.id &&
        !['cancelled', 'expired', 'no-show'].includes(b.status) &&
        timeToMinutes(b.startTime) <= slotMin &&
        timeToMinutes(b.endTime) > slotMin
    );

    if (bk) {
      if (bk.status === 'held') return { kind: 'held', court, slotTime: slot, booking: bk };
      if (bk.status === 'checked-in') return { kind: 'playing', court, slotTime: slot, booking: bk };
      return { kind: 'booked', court, slotTime: slot, booking: bk };
    }

    // 4. Past slot check
    if (date < TODAY_STR || (date === TODAY_STR && slotMin < nowMinutes && court.status === 'ready')) {
      return { kind: 'past', court, slotTime: slot };
    }

    if (court.status === 'maintenance') {
      return { kind: 'maintenance', court, slotTime: slot };
    }

    return { kind: 'empty', court, slotTime: slot };
  };

  return <CourtScheduleMatrix compact={compact} currentSlot={date === TODAY_STR ? '15:30' : undefined}
    rows={courts.map(court => ({
      id: court.id, code: court.code, typeName: courtTypes.find(type => type.id === court.courtTypeId)?.name,
      badge: court.courtTypeId === 'ct-vip' ? 'VIP' : 'Tiêu chuẩn', highlightBadge: court.courtTypeId === 'ct-vip',
      cell: slot => {
        const info = getCellInfo(court, slot);
        const title = info.kind === 'booked' || info.kind === 'held' || info.kind === 'playing'
          ? `${info.booking?.code} — ${info.booking?.customerName}`
          : info.kind === 'tournament' ? info.tournamentName
          : info.kind === 'maintenance' ? `Bảo trì — ${info.maintenance?.reason || court.note || 'Tạm đóng'}`
          : info.kind === 'empty' ? 'Còn trống — Bấm để đặt walk-in hoặc lập bảo trì' : 'Đã qua khung giờ';
        return [{ kind: info.kind, title, select: onSelectCell ? () => onSelectCell(info) : undefined }];
      },
    }))} />;
};

type ScheduleRow = {
  id: string;
  code: string;
  typeName?: string;
  badge?: string;
  highlightBadge?: boolean;
  cell: (slot: string) => {id?: string; kind: CellStateKind; title?: string; select?: () => void}[];
};

export function CourtScheduleMatrix({rows, compact = false, start = '06:00', end = '22:00', currentSlot, live}: {
  rows: ScheduleRow[];
  compact?: boolean;
  start?: string;
  end?: string;
  currentSlot?: string;
  live?: boolean;
}) {
  const [band, setBand] = useState<'all' | 'morning' | 'afternoon' | 'peak'>(compact ? 'peak' : 'all');
  const slots = useMemo(() => {
    const all = generateHalfHourSlots(start, end);
    if (band === 'morning') return all.filter((s) => timeToMinutes(s) < 12 * 60);
    if (band === 'afternoon') return all.filter((s) => timeToMinutes(s) >= 12 * 60 && timeToMinutes(s) < 17 * 60);
    if (band === 'peak') return all.filter((s) => timeToMinutes(s) >= 15 * 60);
    return all;
  }, [band, start, end]);

  const cellStyles: Record<CellStateKind, string> = {
    empty: 'bg-surface hover:bg-brand-soft/60 text-ink-secondary border-line cursor-pointer',
    held: 'bg-state-warning-bg text-state-warning border-state-warning-border hover:brightness-95 cursor-pointer',
    booked: 'bg-brand-soft text-brand border-[#A7D7C5] hover:brightness-95 cursor-pointer',
    playing: 'bg-state-info-bg text-state-info border-state-info-border hover:brightness-95 cursor-pointer',
    tournament: 'bg-[#073B2A] text-lime-ball border-[#0B6E4F] cursor-pointer',
    maintenance: 'bg-state-orange-bg text-state-orange border-state-orange-border cursor-pointer',
    closed: 'bg-surface-muted/80 text-ink-muted border-line/70 cursor-default',
    past: 'bg-surface-muted/80 text-ink-muted border-line/70 cursor-default',
  };

  const shortLabels: Record<CellStateKind, string> = {
    empty: '+',
    held: 'Giữ',
    booked: 'Đặt',
    playing: 'Chơi',
    tournament: 'Giải',
    maintenance: 'B.Trì',
    closed: 'Đóng',
    past: '—',
  };

  return (
    <div className="space-y-3">
      {/* Toolbar: Time band switcher & Legend */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-control bg-surface-muted border border-line w-fit">
          {(
            [
              ['all', `Cả ngày (${start}–${end})`],
              ['morning', live ? 'Sáng (trước 12h)' : 'Sáng (06–12h)'],
              ['afternoon', 'Chiều (12–17h)'],
              ['peak', live ? 'Chiều tối (từ 15h)' : 'Chiều tối (15–22h)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setBand(id)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors duration-150 cursor-pointer ${
                band === id ? 'bg-surface text-ink shadow-card font-semibold' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-surface border border-line-strong" /> Trống
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-state-warning-bg border border-state-warning-border" /> Đang giữ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-brand-soft border border-[#A7D7C5]" /> Đã đặt
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-state-info-bg border border-state-info-border" /> Đang chơi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-[#073B2A]" /> Giải đấu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-state-orange-bg border border-state-orange-border" /> Bảo trì
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-surface-muted border border-line" /> Quá khứ
          </span>
          {live && <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-surface-muted border border-line" /> Đóng
          </span>}
        </div>
      </div>

      {/* Scrollable Matrix */}
      <div className="card-surface overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-surface-muted border-b border-line">
              <th className="sticky left-0 z-20 bg-surface-muted px-4 py-3 text-xs font-semibold text-ink border-r border-line min-w-[148px]">
                Mã sân / Loại
              </th>
              {slots.map((slot) => (
                <th
                  key={slot}
                  className={`px-1.5 py-2.5 text-center text-[11px] font-semibold num-tabular border-r border-line/70 min-w-[54px] ${
                    slot === currentSlot
                      ? 'bg-brand-soft text-brand'
                      : 'text-ink-secondary'
                  }`}
                >
                  {slot}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((court) => {
              return (
                <tr key={court.id} className="group">
                  <td className="sticky left-0 z-10 bg-surface group-hover:bg-surface-muted/40 px-3.5 py-2.5 border-r border-line min-w-[156px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink num-tabular whitespace-nowrap">{court.code}</span>
                      {court.badge && <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-medium whitespace-nowrap ${
                          court.highlightBadge
                            ? 'bg-brand-soft text-brand'
                            : 'bg-surface-muted text-ink-secondary'
                        }`}
                      >
                        {court.badge}
                      </span>}
                    </div>
                    <p className="text-[11px] text-ink-secondary truncate mt-0.5">{court.typeName}</p>
                  </td>

                  {slots.map((slot) => {
                    return (
                      <td key={slot} className="p-1 border-r border-line/50">
                        <div className="flex flex-col gap-1">
                          {court.cell(slot).map(info => {
                            const titleText = `${court.code} (${slot}): ${info.title}`;
                            return <button key={info.id ?? slot}
                              type="button"
                              disabled={info.kind === 'past' || info.kind === 'closed' || !info.select}
                              title={titleText}
                              aria-label={titleText}
                              onClick={info.select}
                              className={`w-full h-9 rounded-[6px] border text-[11px] font-semibold num-tabular flex items-center justify-center transition-colors duration-150 ${cellStyles[info.kind]}`}
                            >
                              {shortLabels[info.kind]}
                            </button>;
                          })}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
