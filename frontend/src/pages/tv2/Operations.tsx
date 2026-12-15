import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Calendar, CalendarClock, Search } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, bookBranch, localDate, opsBranch, quotePath, vnd } from '../../api/tv2';
import type { Account, Availability, BranchOption, Court, CourtType, DayAvailability, DayStartOption, Maintenance, Offering } from '../../api/tv2';
import { Button, InlineBanner, SelectInput, TextInput } from '../../components/ui/Primitives';
import { useOptionalFoundationSession } from '../../context/foundationSessionContext';
import { useBranchScope } from '../../context/BranchScope';
import { addMinutesToTime, formatDateVN, getDayGroup, getVietnameseWeekday, timeToMinutes } from '../../utils/format';
import { bookingSelectionSearch } from '../../utils/bookingSelection';
import { Access, BranchSelect, Cell, VenueDataPanel as DataPanel, Heading, VenueNotice as Notice, Table,
  submit, useJson, useList, useWrite } from './Shared';
import { isVenueDate, onHalfHour, VenueDateInput, venueDate, VenueTimeInput } from './Fields';
import { CoachPicker, coachQuery, noCoach, OtherTimes } from './BookingOptions';
import { bookingThrough, latestCapacity, selectCourtQuantity } from './availabilityState';

type QuoteInput = {courtTypeId:string; date:string; startTime:string; endTime:string; courtCount:string};
type QuoteWindow = Pick<QuoteInput, 'date' | 'startTime' | 'endTime'>;
const windowFields = ['date', 'startTime', 'endTime'] as const;
const timeZone = 'Asia/Ho_Chi_Minh';
const dateTime = new Intl.DateTimeFormat('vi-VN', {
  day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23', timeZone,
});
const venueClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});
const bookingDurations = [60, 90, 120, 150, 180, 240];
const startStatus = { past: 'Đã qua', busy: 'Hết sân', unpriced: 'Chưa có giá' } as const;

function slotStarted(date: string, startTime: string, now: number) {
  return `${date} ${startTime}` <= venueClock.format(now);
}

export function QuoteForm({branchId, branchName, branchSlot, initial, preview = false}: {
  branchId:string; branchName?: string; branchSlot?: (value: QuoteWindow) => ReactNode;
  initial?: Partial<QuoteInput>; preview?: boolean;
}) {
  const navigate = useNavigate();
  const session = useOptionalFoundationSession();
  const role = session?.account?.role;
  const canBook = !preview && !session?.loading && (!role || role === 'customer');
  const types = useList<CourtType>(bookBranch(branchId) + '/court-types');
  const typesEmpty = !types.data?.length;
  const [selection,setSelection] = useState<QuoteInput>({
    date:localDate(),startTime:'08:00',endTime:'09:00',courtCount:'1',courtTypeId:'',...initial,
  });
  const branchControl = branchSlot?.(selection);
  const [coach, setCoach] = useState(noCoach);
  const [offer, setOffer] = useState('');
  const [quoteRequested, setQuoteRequested] = useState(false);
  const offers = useList<{voucherOfferId:string; title:string; discountAmount:string; minOrderAmount:string}>(
    canBook && quoteRequested ? '/booking-offers' : null);
  const [capacitySelection, setCapacitySelection] = useState(0);
  const [quoteSample, setQuoteSample] = useState<{selection: number; data: Availability}>();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 60_000 - now % 60_000);
    return () => window.clearTimeout(timer);
  }, [now]);
  const type = selection.courtTypeId
    ? types.data?.find(row => row.courtTypeId === selection.courtTypeId)
    : types.data?.[0];
  const dayGroupLabel = selection.date ? (getDayGroup(selection.date) === 'weekend' ? 'Cuối tuần' : 'Ngày thường') : '—';
  const durationMinutes = timeToMinutes(selection.endTime) - timeToMinutes(selection.startTime);
  const through = bookingThrough(venueClock.format(now).slice(0, 10));
  const slotError = !isVenueDate(selection.date) ? 'Nhập ngày chơi hợp lệ theo dạng dd/MM/yyyy.'
    : !onHalfHour.test(selection.startTime) || !onHalfHour.test(selection.endTime)
    || durationMinutes < 60 ? 'Chọn khung cùng ngày, ít nhất 60 phút và theo mốc 00 hoặc 30.'
    : selection.date > through ? `Chọn ngày trong 30 ngày tới, đến hết ${venueDate(through)}.`
    : slotStarted(selection.date, selection.startTime, now) ? 'Khung giờ đã bắt đầu hoặc đã qua.' : null;
  const slot = type && !slotError ? {
    courtTypeId: type.courtTypeId, date: selection.date, startTime: selection.startTime, endTime: selection.endTime,
  } : null;
  const capacity = useJson<Availability>(slot ? quotePath(branchId, {
    ...slot, courtCount: '1', capacityOnly: 'true',
  }) : null, capacitySelection);
  const rememberedSample = quoteSample?.selection === capacitySelection ? quoteSample.data : undefined;
  const capacitySample = latestCapacity(capacity.data, rememberedSample);
  const path = slot && !capacity.loading && capacity.data && capacitySample && capacitySample.availableCourtCount > 0 && quoteRequested
    ? quotePath(branchId, {...slot, courtCount:selection.courtCount, ...coachQuery(coach)}) : null;
  const quote = useJson<Availability>(path, capacitySelection);
  const latest = latestCapacity(capacitySample, quote.data);
  const {maxCount, count} = selectCourtQuantity(latest, selection.courtCount);
  const canQuote = slot && !capacity.loading && capacity.data && count > 0;
  const gridDuration = Number.isInteger(durationMinutes) && durationMinutes >= 60 && durationMinutes % 30 === 0
    ? durationMinutes : 60;
  const showGrid = !preview && type && isVenueDate(selection.date)
    && selection.date >= localDate() && selection.date <= through;
  const gridPath = showGrid ? bookBranch(branchId) + '/availability?' + new URLSearchParams({
    view:'day', courtTypeId:type.courtTypeId, date:selection.date, durationMinutes:String(gridDuration),
  }) : null;
  const grid = useJson<DayAvailability>(gridPath);
  useEffect(() => {
    const data = quote.data;
    if (!data) return;
    setQuoteSample(previous => previous?.selection === capacitySelection
      && latestCapacity(previous.data, data) === previous.data ? previous : {selection:capacitySelection, data});
  }, [quote.data, capacitySelection]);

  function change(update: Partial<QuoteInput>) {
    setNow(Date.now());
    if (update.courtTypeId !== undefined || windowFields.some(field => update[field] !== undefined)) {
      setCoach(noCoach);
      setCapacitySelection(value => value + 1);
    }
    setSelection(value => ({...value, courtCount: '1', ...update}));
    if (update.date === undefined || preview) setQuoteRequested(false);
  }

  function applyDuration(minutes: number) {
    const startMin = timeToMinutes(selection.startTime);
    if (startMin + minutes > 23 * 60 + 59) return;
    change({ endTime: addMinutesToTime(selection.startTime, minutes) });
  }

  function pickStart(option: DayStartOption) {
    if (slotStarted(selection.date, option.startTime, Date.now())) {
      setNow(Date.now());
      grid.refresh();
      return;
    }
    change({startTime:option.startTime, endTime:option.endTime, courtCount:String(count || 1)});
    setQuoteRequested(true);
  }

  const bookingParams = bookingSelectionSearch({
    branch: branchId,
    courtTypeId: type?.courtTypeId ?? '',
    date: selection.date,
    startTime: selection.startTime,
    endTime: selection.endTime,
    courtCount: String(count),
  });
  const goToBooking = (path: string) => {
    if (slotStarted(selection.date, selection.startTime, Date.now())) setNow(Date.now());
    else {
      const params = new URLSearchParams(bookingParams);
      if (path === '/bookings/new') {
        if (coach.coachId) Object.entries(coachQuery(coach)).forEach(([key,value]) => params.set(key,value));
        if (offer) params.set('offer',offer);
      }
      navigate(path + '?' + params);
    }
  };

  return <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <form className="card-surface p-5 sm:p-6 space-y-5 lg:col-span-8" onSubmit={submit(() => {
      if (!canQuote || slotStarted(selection.date, selection.startTime, Date.now())) {
        setNow(Date.now());
        return;
      }
      setSelection(value => ({...value, courtCount:String(count)}));
      quote.refresh();
      setQuoteRequested(true);
    })}>
      <div className="border-b border-line pb-4">
        <h2 className="text-lg font-semibold text-ink">{preview ? 'Thử biểu giá sân' : 'Chọn loại sân & khung giờ'}</h2>
        <p className="text-xs text-ink-secondary mt-0.5">
          Hệ thống kiểm tra sân trống theo thời gian thực và tính báo giá theo từng khung 30 phút.
        </p>
      </div>
      {types.loading || types.error || typesEmpty ? branchControl : null}
      <DataPanel {...types} empty={typesEmpty}>
        {!type && <InlineBanner tone="warning" title="Loại sân đã chọn không khả dụng" description="Vui lòng chọn lại loại sân khác." />}
        <div className={`grid grid-cols-1 ${branchControl ? 'sm:grid-cols-2' : ''} gap-4`}>
          {branchControl}
          <div>
            <SelectInput label="Loại sân" options={[{value:'',label:'Chọn loại sân'},
              ...(types.data?.map(item => ({value:item.courtTypeId,label:item.name})) ?? [])]}
              value={type?.courtTypeId ?? ''} onChange={e => change({courtTypeId:e.target.value})}/>
            {type?.description && <p className="text-xs text-ink-secondary mt-1.5">{type.description}</p>}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <VenueDateInput label="Ngày chơi" min={localDate()} max={through} value={selection.date} onChange={date => change({date})}/>
          <SelectInput label="Số sân" disabled={!maxCount || capacity.loading || !capacity.data} value={count ? String(count) : ''}
            options={maxCount > 0 ? Array.from({length:maxCount}, (_, index) => ({
              value:String(index + 1), label:String(index + 1),
            })) : [{value:'',label:capacity.loading ? 'Đang kiểm tra…' : 'Chưa có sân để chọn'}]}
            onChange={event => change({courtCount:event.target.value})}/>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-4">
            <VenueTimeInput label="Bắt đầu" halfHour value={selection.startTime} onChange={startTime => change({startTime})}/>
            <VenueTimeInput label="Kết thúc" halfHour value={selection.endTime} onChange={endTime => change({endTime})}/>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-ink-secondary">Thời lượng nhanh:</span>
            {bookingDurations.map(mins => {
              const active = durationMinutes === mins;
              return <button key={mins} type="button" onClick={() => applyDuration(mins)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer num-tabular ${
                  active
                    ? 'bg-brand-soft border-brand text-brand font-semibold'
                    : 'bg-surface border-line text-ink-secondary hover:text-ink hover:bg-surface-muted'
                }`}>{mins} phút</button>;
            })}
          </div>
        </div>
        {showGrid && (
          <section aria-label="Khung giờ sân trong ngày" className="space-y-3 border-t border-line pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-ink">Khung giờ sân trong ngày</h3>
                <p className="text-xs text-ink-secondary">{type.name} · {gridDuration} phút · Giá cho 1 sân</p>
              </div>
              <Button type="button" variant="secondary" size="sm" disabled={grid.loading} onClick={grid.refresh}>
                Cập nhật bảng giờ
              </Button>
            </div>
            <DataPanel {...grid} role={role}>
              {grid.data && <>
                {grid.data.hours.length > 0 && <p className="text-xs text-ink-secondary num-tabular">
                  Giờ mở cửa {grid.data.hours.map(hour => `${hour.openTime}–${hour.closeTime}`).join(' · ')}
                </p>}
                {grid.data.starts.length === 0 ? <p className="text-sm text-ink-secondary">
                  {grid.data.hours.length === 0 ? 'Chi nhánh đóng cửa ngày này.' : 'Không có khung giờ phù hợp với thời lượng đã chọn.'}
                </p> : <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                  {grid.data.starts.map(option => {
                    const past = slotStarted(selection.date, option.startTime, now);
                    const disabled = past || option.status !== 'available' || option.availableCourtCount < (count || 1);
                    const selected = option.startTime === selection.startTime && option.endTime === selection.endTime;
                    const status = past ? 'Đã qua' : option.status === 'available'
                      ? `Còn ${option.availableCourtCount} sân` : startStatus[option.status];
                    return <button key={option.startTime} type="button" aria-pressed={selected}
                      disabled={disabled} onClick={() => pickStart(option)}
                      className={`rounded-control border p-2.5 text-left num-tabular transition-colors focus-visible:outline-brand ${selected
                        ? 'border-brand bg-brand-soft' : 'border-line bg-surface'} ${disabled
                          ? 'text-ink-secondary' : 'cursor-pointer hover:border-brand hover:bg-brand-soft/50'}`}>
                      <span className="block text-sm font-semibold">{option.startTime}–{option.endTime}</span>
                      <span className="mt-1 block text-xs">{status}</span>
                      {!past && option.pricePerCourt && <span className="block text-xs font-medium text-brand">
                        {vnd(option.pricePerCourt)}
                      </span>}
                    </button>;
                  })}
                </div>}
              </>}
            </DataPanel>
          </section>
        )}
        {canBook && grid.data && latest && latest.availableCourtCount < Number(selection.courtCount) &&
          <OtherTimes starts={grid.data.starts} start={selection.startTime} quantity={Number(selection.courtCount)}
            choose={option => {
              change({startTime:option.startTime,endTime:option.endTime,courtCount:selection.courtCount});
              setQuoteRequested(true);
            }} />}
        {slotError && <p role="alert" className="text-sm text-state-warning">{slotError}</p>}
        <Notice error={capacity.error} retry={capacity.refresh} role={role}/>
        {slot && <div className="flex flex-wrap gap-2 items-center">
          <p role="status" className="text-sm text-ink-secondary">
            {capacity.loading ? 'Đang kiểm tra số sân…' : capacity.data && latest && (
              latest.availableCourtCount > 0 ? `Còn ${latest.availableCourtCount} sân trong toàn bộ khung giờ đã chọn.`
                + (latest.availableCourtCount > maxCount ? ` Mỗi lượt đặt tối đa ${maxCount} sân.` : '')
                : 'Không còn sân trong toàn bộ khung giờ đã chọn.')}
          </p>
          <Button type="button" size="sm" variant="ghost" disabled={capacity.loading} onClick={() => {
            setQuoteRequested(false);
            capacity.refresh();
          }}>Kiểm tra lại số sân</Button>
        </div>}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line">
          <Button variant="primary" size="lg" type="submit" disabled={!canQuote} loading={quote.loading} leftIcon={<Search size={16}/>}>
            {preview ? 'Thử giá' : 'Tra cứu sân trống'}
          </Button>
        </div>
      </DataPanel>
    </form>

    <aside className="lg:col-span-4 lg:sticky lg:top-[88px]">
      <div className="card-surface p-6 space-y-5">
        <div className="flex items-start justify-between gap-2 border-b border-line pb-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">Phiếu báo giá tạm tính</h2>
            {branchName && <p className="text-xs text-ink-secondary mt-0.5">{branchName}</p>}
          </div>
          <span className="px-2.5 py-1 rounded-full bg-surface-muted text-xs font-semibold text-ink num-tabular shrink-0">
            {count ? `${count} sân` : 'Chưa chọn số sân'}{durationMinutes > 0 ? ` · ${durationMinutes}p` : ''}
          </span>
        </div>

        <div className="space-y-2 text-sm border-b border-line pb-4">
          <div className="flex justify-between gap-2">
            <span className="text-ink-secondary">Loại sân</span>
            <span className="font-semibold text-ink text-right">{type?.name ?? '—'}</span>
          </div>
          <div className="flex justify-between gap-2 num-tabular">
            <span className="text-ink-secondary">Ngày chơi</span>
            <span className="font-semibold text-ink text-right">
              {selection.date ? `${getVietnameseWeekday(selection.date)}, ${formatDateVN(selection.date)}` : '—'}
            </span>
          </div>
          <div className="flex justify-between gap-2 num-tabular">
            <span className="text-ink-secondary">Khung giờ</span>
            <span className="font-semibold text-ink">{selection.startTime} – {selection.endTime}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-secondary">Nhóm giá</span>
            <span className="font-semibold text-ink">{dayGroupLabel}</span>
          </div>
        </div>

        {!path && !quote.loading && (
          <div className="rounded-control border border-line bg-canvas p-4 flex items-start gap-3 text-xs text-ink-secondary">
            <CalendarClock className="w-4 h-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
            <span>Chọn loại sân, ngày chơi và khung giờ rồi nhấn <strong className="text-ink">{preview ? 'Thử giá' : 'Tra cứu sân trống'}</strong> để xem báo giá.</span>
          </div>
        )}

        {canBook && slot && quoteRequested && <CoachPicker branch={branchId} start={slot.startTime}
          end={slot.endTime} choice={coach} change={setCoach} />}
        {quote.loading && <p role="status" className="text-sm text-ink-secondary">Đang kiểm tra sân và biểu giá…</p>}
        <Notice error={quote.error} retry={quote.refresh} role={role}/>

        {quote.data && slot && (
          <div className="space-y-4">
            <InlineBanner
              tone={quote.data.available ? 'success' : 'warning'}
              title={quote.data.available ? 'Có sân theo yêu cầu' : quote.data.coachAvailable === false ? 'HLV không rảnh trong giờ đã chọn' : 'Không đủ sân trống'}
              description={quote.data.coachUnavailableReason ?? `Số sân trống khả dụng: ${quote.data.availableCourtCount}`}
            />

            {quote.data.quote && (
              <div className="pt-3 border-t border-line space-y-2">
                <ul aria-label="Chi tiết giá theo khung 30 phút" className="space-y-2">
                  {quote.data.quote.blocks.map(block => <li key={block.startTime}
                    className="flex flex-wrap justify-between gap-x-2 text-xs num-tabular">
                    <span>{block.startTime}–{block.endTime}</span>
                    <span>{block.courtCount} sân × {vnd(block.unitPrice)}</span>
                    <strong>{vnd(block.amount)}</strong>
                  </li>)}
                </ul>
                <div className="flex justify-between text-xs text-ink-secondary num-tabular">
                  <span>Phí thuê sân</span>
                  <span className="font-medium text-ink">{vnd(quote.data.quote.courtFee)}</span>
                </div>
                {quote.data.quote.coachFee && <p>Phí HLV {vnd(quote.data.quote.coachFee)}</p>}
                {canBook && !!offers.data?.length && <>
                  <SelectInput label="Ưu đãi dự kiến" value={offer} onChange={event => setOffer(event.target.value)}
                    options={[{value:'',label:'Không chọn ưu đãi'}, ...offers.data.map(item => ({
                      value:item.voucherOfferId, label:item.title + ' · giảm ' + vnd(item.discountAmount) + ' từ ' + vnd(item.minOrderAmount)
                    }))]} />
                  {offer && <p className="text-sm">Kiểm tra voucher trong ví tại bước xác nhận.</p>}
                </>}
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-ink-secondary">Tổng tạm tính</span>
                  <span className="text-2xl font-bold text-brand num-tabular">{vnd(quote.data.quote.total)}</span>
                </div>
              </div>
            )}

            <p className="text-[11px] text-ink-secondary num-tabular">
              Kiểm tra lúc {dateTime.format(new Date(quote.data.checkedAt))} · Chưa giữ sân
            </p>

            {canBook && quote.data.available && quote.data.quote && (
              <>
              <Button
                variant="primary"
                size="lg"
                fullWidth
                rightIcon={<ArrowRight size={16} />}
                onClick={() => goToBooking('/bookings/new')}
              >
                Đặt sân khung giờ này
              </Button>
              <Button variant="secondary" fullWidth onClick={() => goToBooking('/recurring/new')}>
                Đặt lặp theo tuần
              </Button>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  </div>;
}

function AvailabilityView() {
  const [params, setParams] = useSearchParams();
  const branches = useList<BranchOption>('/branches');
  const linkedBranch = params.get('branch') ?? params.get('branchId') ?? '';
  const branch = linkedBranch ? branches.data?.find(row => row.branchId === linkedBranch) : branches.data?.[0];
  const branchSelect = (draft?: QuoteWindow) => (
    <SelectInput
      label="Chi nhánh"
      value={branch?.branchId ?? ''}
      onChange={event => {
        const next = new URLSearchParams(params);
        next.set('branch', event.target.value);
        for (const key of ['branchId', 'courtTypeId', 'courtCount']) next.delete(key);
        if (draft) {
          for (const field of windowFields) next.set(field, draft[field]);
        }
        setParams(next, { replace: true });
      }}
      options={[
        ...(!branch ? [{ value: '', label: 'Chọn chi nhánh' }] : []),
        ...(branches.data ?? []).map(b => ({ value: b.branchId, label: b.name })),
      ]}
    />
  );
  const initial: Partial<QuoteInput> = {};
  for (const key of [...windowFields, 'courtTypeId', 'courtCount'] as const) {
    const value = params.get(key);
    if (value !== null) initial[key] = value;
  }
  return <div className="space-y-6">
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold text-ink">Tra cứu sân trống & Báo giá</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Chọn chi nhánh, loại sân và khung giờ — hệ thống kiểm tra sân trống theo thời gian thực và báo giá tự động.
        </p>
      </div>
    </div>

    <DataPanel {...branches} empty={!branches.data?.length}>
      {branch ? (
        <QuoteForm
          key={branch.branchId + ':' + params.toString()}
          branchId={branch.branchId}
          branchName={branch.name}
          branchSlot={branchSelect}
          initial={initial}
        />
      ) : (
        <div className="card-surface p-5 sm:p-6 space-y-5">
          <InlineBanner tone="warning" title="Chi nhánh đã chọn không khả dụng" description="Vui lòng chọn lại chi nhánh khác." />
          {branchSelect()}
        </div>
      )}
    </DataPanel>
  </div>;
}

export const AvailabilityPage = () => {
  const session = useOptionalFoundationSession();
  const role = session?.account?.role;
  const isOpsShell = role === 'admin' || role === 'staff';
  return (
    <div className={isOpsShell ? 'space-y-6' : 'max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6'}>
      <AvailabilityView />
    </div>
  );
};

export function OperatorBranch({account, children, activeOnly = false}: {
  account: Account;
  children: (id: string) => React.ReactNode;
  activeOnly?: boolean;
}) {
  const { catalog, branchId, chooseBranch } = useBranchScope();
  const needsActiveBranch = activeOnly && account.role === 'admin';
  const allBranches = catalog.data ?? [];
  const choices = needsActiveBranch ? allBranches.filter(branch => branch.operatingStatus === 'active') : allBranches;
  const id = needsActiveBranch && !choices.some(row => row.branchId === branchId) ? '' : branchId;
  return <DataPanel {...catalog}>
    {account.role === 'admin' && choices.length > 0 && <BranchSelect branches={choices} value={id} onChange={chooseBranch}/>}
    {!id && (
      <p className="card-surface p-5 text-sm text-ink-secondary">{account.role === 'staff'
        ? 'Tài khoản chưa được phân công chi nhánh.'
        : choices.length ? 'Chọn chi nhánh khả dụng để tiếp tục.'
        : needsActiveBranch ? 'Không có chi nhánh đang hoạt động.' : 'Chưa có chi nhánh.'}</p>
    )}
    {id && children(id)}
  </DataPanel>;
}

type MaintenanceContext = {date: string; startTime: string; endTime: string; courtId: string};

export function OpsMaintenancePage() {
  const [params] = useSearchParams();
  const requestedBranch = params.get('branchId') ?? '';
  const context = {
    date: params.get('date') ?? '',
    startTime: params.get('startTime') ?? '',
    endTime: params.get('endTime') ?? '',
    courtId: params.get('courtId') ?? '',
  };
  const time = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(context.date) && time.test(context.startTime)
    && time.test(context.endTime) && context.startTime < context.endTime && /^[1-9]\d*$/.test(context.courtId);
  return <Access roles={['admin','staff']} venue>{account =>
    <div className="space-y-6">
      <Heading title="Lịch Bảo trì Sân"/>
      <OperatorBranch account={account}>{branchId => {
        const initial = valid && branchId === requestedBranch ? context : undefined;
        return <MaintenancePanel key={initial ? branchId + ':' + params.toString() : branchId} branchId={branchId} initial={initial}/>;
      }}</OperatorBranch>
    </div>}</Access>;
}

function MaintenancePanel({branchId, initial}: {branchId:string; initial?: MaintenanceContext}) {
  const path = opsBranch(branchId);
  const courts = useList<Court>(path + '/courts');
  const schedule = useList<Maintenance>(path + '/maintenance');
  const [picked,setPicked] = useState<string[]>(initial ? [initial.courtId] : []);
  const [date,setDate] = useState(() => initial?.date ?? localDate());
  const [startTime,setStart] = useState(initial?.startTime ?? '08:00');
  const [endTime,setEnd] = useState(initial?.endTime ?? '09:00');
  const [reason,setReason] = useState('');
  const write = useWrite();
  const [saved,setSaved] = useState(false);
  const allowed = picked.filter(id => courts.data?.some(court => court.courtId === id));

  return <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <form className="lg:col-span-5 card-surface p-6 space-y-4" onSubmit={submit(() => {
      setSaved(false);
      void write.write(() => api(path + '/maintenance','POST',{courtIds:allowed,date,startTime,endTime,reason}),() => {
        setSaved(true); setReason(''); schedule.refresh();
      });
    })}>
      <h2 className="text-base font-semibold text-ink inline-flex gap-2 items-center"><Calendar size={18}/> Lập lịch bảo trì mới</h2>
      <DataPanel {...courts} empty={!courts.data?.length}>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="text-sm font-semibold mb-2">Sân bảo trì</legend>
          {courts.data?.map(court => <label className="border border-line rounded-control p-2 flex gap-2 text-sm" key={court.courtId}>
            <input type="checkbox" checked={picked.includes(court.courtId)}
              onChange={e => setPicked(values => e.target.checked ? [...values,court.courtId] :
                values.filter(value => value !== court.courtId))}/>{court.courtCode}
          </label>)}
        </fieldset>
        <VenueDateInput label="Ngày bảo trì" value={date} onChange={setDate}/>
        <div className="grid grid-cols-2 gap-3">
          <VenueTimeInput label="Bắt đầu" value={startTime} onChange={setStart}/>
          <VenueTimeInput label="Kết thúc" value={endTime} onChange={setEnd}/>
        </div>
        <TextInput label="Lý do bảo trì" required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/>
        <Button variant="primary" type="submit" disabled={!allowed.length} loading={write.pending}>Lập lịch bảo trì</Button>
        <Notice error={write.error}/>{saved && <p role="status">Đã lưu lịch bảo trì.</p>}
      </DataPanel>
    </form>
    <section className="lg:col-span-7 space-y-3">
      <h2 className="font-semibold">Danh sách bảo trì</h2>
      <DataPanel {...schedule} empty={!schedule.data?.length}>
        <Table headings={['Sân','Khung giờ','Trạng thái']}>
          {schedule.data?.map(row => <tr key={row.maintenanceId}>
            <Cell>{row.courtIds.map(id => courts.data?.find(court => court.courtId === id)?.courtCode ?? id).join(', ')}</Cell>
            <Cell>{dateTime.format(new Date(row.startsAt))} – {dateTime.format(new Date(row.endsAt))}</Cell>
            <Cell>{{scheduled:'Đã lên lịch',in_progress:'Đang bảo trì',completed:'Hoàn tất',cancelled:'Đã hủy'}[row.status] ?? row.status}</Cell>
          </tr>)}
        </Table>
      </DataPanel>
    </section>
  </div>;
}

export const OpsOfferingsPage = () => <Access roles={['admin','staff']} venue>{account =>
  <section className="space-y-6">
    <Heading title="Dịch vụ tại chi nhánh"/>
    <OperatorBranch account={account} activeOnly>{id => <BranchOfferings key={id} id={id} role={account.role}/>}</OperatorBranch>
  </section>}</Access>;
function BranchOfferings({id, role}: {id:string; role:Account['role']}) {
  const offerings = useList<Offering>(opsBranch(id) + '/operating-service-offerings');
  return <DataPanel {...offerings} role={role}>
    {offerings.data?.length ? (
      <Table headings={['Dịch vụ','Đơn giá','Khả dụng']}>
        {offerings.data.map(item => <tr key={item.offeringId}>
          <Cell>{item.serviceName ?? `Dịch vụ #${item.serviceId}`}</Cell>
          <Cell>{vnd(item.unitPrice)}{item.unitLabel ? ` / ${item.unitLabel}` : ''}</Cell>
          <Cell>{item.availabilityStatus === 'available' ? 'Khả dụng' : 'Tạm ngừng'}</Cell></tr>)}
      </Table>
    ) : (
      <p className="card-surface p-5 text-sm text-ink-secondary">Chi nhánh này chưa có dịch vụ được cấu hình</p>
    )}
  </DataPanel>;
}
