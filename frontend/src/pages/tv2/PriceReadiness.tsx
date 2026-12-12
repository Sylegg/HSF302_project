import type { Branch, PriceRule, PricingReadiness } from '../../api/tv2';
import { InlineBanner } from '../../components/ui/Primitives';
import { venueDate } from './Fields';
import { VenueNotice } from './Shared';

const groupName = (group: PriceRule['dayGroup']) => group === 'weekday' ? 'ngày thường' : 'cuối tuần';

export function PriceReadiness({data, loading, error, refresh}: {
  data?: PricingReadiness; loading: boolean; error: unknown; refresh: () => void;
}) {
  return <section className="card-surface p-5 space-y-3">
    <h2 className="font-semibold text-ink">Sẵn sàng nhận đặt sân</h2>
    {loading && <p role="status" className="text-sm text-ink-secondary">Đang kiểm tra cấu hình…</p>}
    <VenueNotice error={error} retry={refresh} role="admin"/>
    {data && <>
      <p className="text-sm text-ink-secondary">
        Từ {venueDate(data.from)} đến {venueDate(data.through)}. Số sân trống thay đổi theo lịch thực tế.
      </p>
      {data.operatingStatus !== 'active' && <InlineBanner tone="warning" title="Chi nhánh đang ngừng hoạt động"/>}
      {!data.courtTypes.length && <p className="text-sm text-ink-secondary">Chi nhánh chưa có sân hoặc biểu giá.</p>}
      {data.courtTypes.map(type => {
        const bookable = data.operatingStatus === 'active' && type.activeCourtCount > 0;
        return <div key={type.courtTypeId} className="space-y-2 border-t border-line pt-3">
          <h3 className="text-sm font-semibold">{type.name} · {type.activeCourtCount} sân hoạt động</h3>
          {type.openGroups.length > 0 && <p className="text-sm text-ink-secondary">
            Cấu hình biểu giá {type.gaps.length ? 'chưa phủ hết giờ mở cửa' : 'đã phủ giờ mở cửa'} trong kỳ kiểm tra.
          </p>}
          {bookable && type.bookableGroups.length > 0 && <p className="text-sm text-ink-secondary">
            Còn khung chưa bắt đầu có giá hợp lệ vào {type.bookableGroups.map(groupName).join(' và ')}.
          </p>}
          {bookable && type.openGroups.length > 0 && !type.bookableGroups.length && <p className="text-sm text-state-warning">
            Từ thời điểm hiện tại, chưa có 60 phút liên tiếp vừa mở cửa vừa có giá hợp lệ.
          </p>}
          {!type.activeCourtCount && <p className="text-sm text-ink-secondary">Chưa có sân đang hoạt động.</p>}
          {!type.openGroups.length && <p className="text-sm text-ink-secondary">Chưa có khung mở cửa có thể đặt.</p>}
          {type.unpricedGroups.map(group => <p key={group} className="text-sm text-state-warning">
            Chưa có giá {groupName(group)} trong giờ mở cửa.
          </p>)}
          {type.gaps.length > 0 && <details className="text-sm">
            <summary className="cursor-pointer text-state-warning">
              {type.gaps.length} khoảng mở cửa có giá thiếu hoặc chồng nhau
            </summary>
            <ul className="mt-2 max-h-56 overflow-auto space-y-1 text-ink-secondary">
              {type.gaps.map(gap => <li key={gap.date + gap.startTime}>
                {venueDate(gap.date)} · {gap.startTime}–{gap.endTime} · {gap.reason === 'missing' ? 'Thiếu giá' : 'Chồng giá'}
              </li>)}
            </ul>
          </details>}
          {type.expiring.map(rule => <p key={rule.priceId} className="text-sm text-state-warning">
            Biểu giá #{rule.priceId} hết hiệu lực sau ngày {venueDate(rule.date)}.
          </p>)}
          {type.outsideHours.map(rule => <p key={rule.priceId} className="text-sm text-state-warning">
            Biểu giá #{rule.priceId} có khung ngoài giờ hoạt động vào ngày {venueDate(rule.date)}.
          </p>)}
        </div>;
      })}
    </>}
  </section>;
}

export function isOutsideOperatingHours(
  branch: Branch, rule: PriceRule, groups: readonly PriceRule['dayGroup'][], today: string,
) {
  if (!rule.effectiveFrom || !rule.startTime || !rule.endTime || rule.startTime >= rule.endTime) return false;
  const start = new Date(`${rule.effectiveFrom > today ? rule.effectiveFrom : today}T00:00:00Z`);
  for (let offset = 0; offset < 7; offset++, start.setUTCDate(start.getUTCDate() + 1)) {
    const date = start.toISOString().slice(0, 10);
    if (rule.effectiveUntil && date > rule.effectiveUntil) break;
    const weekday = start.getUTCDay() || 7;
    if (!groups.includes(weekday <= 5 ? 'weekday' : 'weekend')) continue;
    let covered = rule.startTime;
    for (const hour of branch.slots) {
      if (hour.isoWeekday === weekday && hour.openTime <= covered && hour.closeTime > covered) covered = hour.closeTime;
    }
    if (covered < rule.endTime) return true;
  }
  return false;
}
