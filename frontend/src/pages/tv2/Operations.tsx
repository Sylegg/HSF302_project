import { useVenueClock } from '../../utils/useVenueClock';
import { futureSlot } from '../../utils/inputValidation';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Calendar, CalendarClock, CircleCheck, Search } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, bookBranch, localDate, opsBranch, quotePath, vnd } from '../../api/tv2';
import type { Account, Availability, BranchOption, Court, CourtType, DayAvailability, Maintenance } from '../../api/tv2';
import { Button, InlineBanner, SelectInput, TextInput } from '../../components/ui/Primitives';
import { useOptionalFoundationSession } from '../../context/foundationSessionContext';
import { useBranchScope } from '../../context/BranchScope';
import { addMinutesToTime, formatDateVN, getDayGroup, getVietnameseWeekday, timeToMinutes } from '../../utils/format';
import { bookingSelectionSearch, bookingTimes } from '../../utils/bookingSelection';
import type { BookingSelection } from '../../api/tv3';
import { Access, BranchSelect, Cell, VenueDataPanel as DataPanel, Heading, VenueNotice as Notice, Table,
  submit, useJson, useList, useRemote, useWrite } from './Shared';
import { isVenueDate, onHalfHour, VenueDateInput, venueDate, VenueTimeInput } from './Fields';
import { groupCourtPrices } from './priceGroups';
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

function slotStarted(date: string, startTime: string, now: number) {
  return `${date} ${startTime}` <= venueClock.format(now);
}

function useQuoteWindow(selection: QuoteWindow) {
  const {now, setNow} = useVenueClock();
  const durationMinutes = timeToMinutes(selection.endTime) - timeToMinutes(selection.startTime);
  const through = bookingThrough(venueClock.format(now).slice(0, 10));
  const slotError = !isVenueDate(selection.date) ? 'Nhập ngày chơi hợp lệ theo dạng dd/MM/yyyy.'
    : !onHalfHour.test(selection.startTime) || !onHalfHour.test(selection.endTime)
    || durationMinutes < 60 ? 'Chọn khung cùng ngày, ít nhất 60 phút và theo mốc 00 hoặc 30.'
    : selection.date > through ? `Chọn ngày trong 30 ngày tới, đến hết ${venueDate(through)}.`
    : slotStarted(selection.date, selection.startTime, now) ? 'Khung giờ đã bắt đầu hoặc đã qua.' : null;
  return {through, slotError, durationMinutes, now, setNow};
}

export function QuoteForm({branchId, branchName}: {
  branchId: string; branchName?: string; preview: true;
}) {
  const session = useOptionalFoundationSession();
  const role = session?.account?.role;
  const types = useList<CourtType>(bookBranch(branchId) + '/court-types');
  const typesEmpty = !types.data?.length;
  const [selection,setSelection] = useState<QuoteInput>({
    date:localDate(),startTime:'08:00',endTime:'09:00',courtCount:'1',courtTypeId:'',
  });
  const [quoteRequested, setQuoteRequested] = useState(false);
  const [capacitySelection, setCapacitySelection] = useState(0);
  const [quoteSample, setQuoteSample] = useState<{selection: number; data: Availability}>();
  const {through, slotError, durationMinutes, setNow} = useQuoteWindow(selection);
  const type = selection.courtTypeId
    ? types.data?.find(row => row.courtTypeId === selection.courtTypeId)
    : types.data?.[0];
  const dayGroupLabel = selection.date ? (getDayGroup(selection.date) === 'weekend' ? 'Cuối tuần' : 'Ngày thường') : '—';
  const slot = type && !slotError ? {
    courtTypeId: type.courtTypeId, date: selection.date, startTime: selection.startTime, endTime: selection.endTime,
  } : null;
  const capacity = useJson<Availability>(slot ? quotePath(branchId, {
    ...slot, courtCount: '1', capacityOnly: 'true',
  }) : null, capacitySelection);
  const rememberedSample = quoteSample?.selection === capacitySelection ? quoteSample.data : undefined;
  const capacitySample = latestCapacity(capacity.data, rememberedSample);
  const path = slot && !capacity.loading && capacity.data && capacitySample && capacitySample.availableCourtCount > 0 && quoteRequested
    ? quotePath(branchId, {...slot, courtCount:selection.courtCount}) : null;
  const quote = useJson<Availability>(path, capacitySelection);
  const latest = latestCapacity(capacitySample, quote.data);
  const {maxCount, count} = selectCourtQuantity(latest, selection.courtCount);
  const canQuote = slot && !capacity.loading && capacity.data && count > 0;
  useEffect(() => {
    const data = quote.data;
    if (!data) return;
    setQuoteSample(previous => previous?.selection === capacitySelection
      && latestCapacity(previous.data, data) === previous.data ? previous : {selection:capacitySelection, data});
  }, [quote.data, capacitySelection]);

  function change(update: Partial<QuoteInput>) {
    setNow(Date.now());
    if (update.courtTypeId !== undefined || windowFields.some(field => update[field] !== undefined)) {
      setCapacitySelection(value => value + 1);
    }
    setSelection(value => ({...value, courtCount: '1', ...update}));
    setQuoteRequested(false);
  }

  function applyDuration(minutes: number) {
    const startMin = timeToMinutes(selection.startTime);
    if (startMin + minutes > 23 * 60 + 59) return;
    change({ endTime: addMinutesToTime(selection.startTime, minutes) });
  }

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
        <h2 className="text-lg font-semibold text-ink">Thử biểu giá sân</h2>
        <p className="text-xs text-ink-secondary mt-0.5">
          Hệ thống kiểm tra sân trống theo thời gian thực và tính báo giá theo từng khung 30 phút.
        </p>
      </div>
      <DataPanel {...types} empty={typesEmpty}>
        {!type && <InlineBanner tone="warning" title="Loại sân đã chọn không khả dụng" description="Vui lòng chọn lại loại sân khác." />}
        <div>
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
            Thử giá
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
            {count ? `${count} sân` : 'Chưa chọn số sân'}{durationMinutes > 0 ? ` · ${durationMinutes} phút` : ''}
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
            <span>Chọn loại sân, ngày chơi và khung giờ rồi nhấn <strong className="text-ink">Thử giá</strong> để xem báo giá.</span>
          </div>
        )}

        {quote.loading && <p role="status" className="text-sm text-ink-secondary">Đang kiểm tra sân và biểu giá…</p>}
        <Notice error={quote.error} retry={quote.refresh} role={role}/>

        {quote.data && slot && (
          <div className="space-y-4">
            <InlineBanner
              tone={quote.data.available ? 'success' : 'warning'}
              title={quote.data.available ? 'Có sân theo yêu cầu' : quote.data.coachAvailable === false ? 'HLV không rảnh trong giờ đã chọn' : 'Không đủ sân trống'}
              description={`Số sân trống khả dụng: ${quote.data.availableCourtCount}`}
            />

            {quote.data.quote && (
              <div className="pt-3 border-t border-line space-y-2">
                <ul aria-label="Đơn giá thuê sân" className="space-y-2">
                  {groupCourtPrices(quote.data.quote.blocks).map((block, _, groups) => (
                    <li key={block.startTime} className="flex flex-wrap items-start justify-between gap-2 text-sm num-tabular">
                      {groups.length === 1 ? <>
                        <span className="text-ink-secondary">Đơn giá mỗi sân</span>
                        <span className="font-medium">{vnd(block.unitPrice)} / 30 phút</span>
                      </> : <>
                        <div>
                          <span>{block.startTime}–{block.endTime}</span>
                          <p className="text-xs text-ink-secondary">{vnd(block.unitPrice)} / 30 phút / sân</p>
                        </div>
                        <strong>{vnd(block.amount)}</strong>
                      </>}
                    </li>
                  ))}
                </ul>
                <div className="flex justify-between text-sm text-ink-secondary num-tabular">
                  <span>Phí thuê sân</span>
                  <span className="font-medium text-ink">{vnd(quote.data.quote.courtFee)}</span>
                </div>
                {quote.data.quote.coachFee && <p>Phí HLV {vnd(quote.data.quote.coachFee)}</p>}
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-ink-secondary">Tổng tạm tính</span>
                  <span className="text-2xl font-bold text-brand num-tabular">{vnd(quote.data.quote.total)}</span>
                </div>
              </div>
            )}

            <p className="text-[11px] text-ink-secondary num-tabular">
              Kiểm tra lúc {dateTime.format(new Date(quote.data.checkedAt))} · Chưa giữ sân
            </p>
          </div>
        )}
      </div>
    </aside>
  </div>;
}

function AvailabilitySearch({branchId, preferredTypeId, initial, branchSlot}: {
  branchId: string;
  preferredTypeId: string;
  initial: QuoteWindow;
  branchSlot: (value: QuoteWindow) => ReactNode;
}) {
  const navigate = useNavigate();
  const session = useOptionalFoundationSession();
  const role = session?.account?.role;
  const canBook = !session?.loading && (!role || role === 'customer');
  const [selection, setSelection] = useState(initial);
  const [, setParams] = useSearchParams();
  const [choice, setChoice] = useState('');
  const [requested, setRequested] = useState(false);
  const {date} = selection;
  const {through, slotError, durationMinutes, now, setNow} = useQuoteWindow(selection);
  const types = useList<CourtType>(bookBranch(branchId) + '/court-types');
  // Opening hours are shared by all court types in this branch.
  const preferredType = types.data?.find(type => type.courtTypeId === preferredTypeId);
  const selectedType = preferredType?.courtTypeId ?? '';
  const hoursType = preferredType ?? types.data?.[0];
  const validDate = isVenueDate(date) && date >= localDate() && date <= through;
  const day = useJson<DayAvailability>(hoursType && validDate
    ? bookBranch(branchId) + '/availability?' + new URLSearchParams({
        view:'day', courtTypeId:hoursType.courtTypeId, date, durationMinutes:'60',
      }) : null);
  const hours = day.data?.hours ?? [];
  const open = bookingTimes.map(time => hours.some(hour => hour.openTime <= time && time < hour.closeTime));
  const starts = bookingTimes.filter((time, index) =>
    open[index] && open[index + 1] && !slotStarted(date, time, now));
  const startTime = starts.includes(selection.startTime) ? selection.startTime : '';
  const ends: string[] = [];
  if (startTime) {
    const startIndex = bookingTimes.indexOf(startTime);
    // Stop at the first break, but allow ending exactly at closing time.
    for (let i = startIndex + 2; i < bookingTimes.length && open[i - 1]; i++) {
      ends.push(bookingTimes[i]);
    }
  }
  const endTime = ends.includes(selection.endTime) ? selection.endTime : '';
  const draft = day.data ? {date, startTime, endTime} : selection;
  const timeOptions = (times: string[]) => [
    {value:'', label:'Chọn giờ'}, ...times.map(value => ({value, label:value})),
  ];

  const findAvailable = useCallback(async (branch: string, signal: AbortSignal) => {
    const candidates = (types.data ?? []).filter(type => !selectedType || type.courtTypeId === selectedType);
    const checks = await Promise.allSettled(candidates.map(({courtTypeId}) =>
      api<Availability>(quotePath(branch, {courtTypeId, date, startTime, endTime, courtCount:'1'}), 'GET', undefined, signal)
    ));
    const matches: (Availability & {quote: NonNullable<Availability['quote']>})[] = [];
    for (const check of checks) {
      if (check.status === 'fulfilled' && check.value.available && check.value.quote) matches.push({...check.value, quote:check.value.quote});
    }
    const failure = checks.find(check => check.status === 'rejected');
    if (!matches.length && failure?.status === 'rejected') throw failure.reason;
    matches.sort((a,b) => Number(a.quote.total) - Number(b.quote.total));
    return {matches, partial:!!failure};
  }, [types.data, selectedType, date, startTime, endTime]);

  const ready = !!startTime && !!endTime && !slotError && !!hoursType;
  const result = useRemote(requested && ready ? branchId : null, findAvailable, JSON.stringify([selection, selectedType]));
  const matches = result.data?.matches;
  const match = matches?.find(row => row.courtTypeId === choice) ?? matches?.[0];
  const checkout = useWrite();
  const [selectionId, setSelectionId] = useState('');
  useEffect(() => {
    if (selectionId) navigate('/bookings/new?selection=' + encodeURIComponent(selectionId));
  }, [selectionId, navigate]);

  function change(update: Partial<QuoteWindow>) {
    checkout.reset();
    setRequested(false);
    setSelection(previous => ({...previous, ...update}));
    setNow(Date.now());
  }

  function book(path: string) {
    if (!match || slotStarted(date, startTime, Date.now())) {
      setNow(Date.now());
      return;
    }
    if (path === '/recurring/new') {
      const query = bookingSelectionSearch({...selection, branch:branchId, courtTypeId:match.courtTypeId, courtCount:'1'});
      navigate(path + '?' + query);
      return;
    }
    const schedule: BookingSelection = {branchId, courtTypeId:match.courtTypeId, date, startTime, endTime, courtCount:1};
    void checkout.write(async () => {
      const saved = await api<{selectionId:string}>('/bookings/selections', 'POST', schedule);
      setSelectionId(saved.selectionId);
    }, () => undefined);
  }

  return <div className="card-surface overflow-hidden">
    <form className="p-5 sm:p-8 space-y-5" onSubmit={submit(() => {
      setNow(Date.now());
      if (!ready || result.loading) return;
      checkout.reset();
      setChoice('');
      result.refresh();
      setRequested(true);
    })}>
      <fieldset disabled={checkout.pending} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {branchSlot(draft)}
          <SelectInput label="Loại sân" value={selectedType} disabled={!types.data?.length}
            options={[
              {value:'', label:types.loading ? 'Đang tải…' : 'Tất cả loại sân'},
              ...(types.data ?? []).map(type => ({value:type.courtTypeId, label:type.name})),
            ]}
            onChange={event => {
              const id = event.target.value;
              setParams(previous => {
                const next = new URLSearchParams(previous);
                if (id) next.set('courtTypeId', id);
                else next.delete('courtTypeId');
                for (const field of windowFields) next.set(field, draft[field]);
                return next;
              }, {replace:true});
            }}/>
        </div>
        {preferredTypeId && types.data?.length && !preferredType ?
          <p role="status" className="text-sm text-state-warning">Loại sân cũ không có tại đây. Đang hiển thị tất cả loại sân.</p> : null}
        <VenueDateInput label="Ngày chơi" min={localDate()} max={through} value={date}
          onChange={date => change({date, startTime:'', endTime:''})}/>
        {day.loading && <p role="status" className="text-sm text-ink-secondary">Đang tải giờ hoạt động…</p>}
        <Notice error={day.error} retry={day.refresh} role={role}/>
        {day.data && <div role="status" className="text-sm text-ink-secondary">
          {hours.length ? <>
            <p className="flex items-center gap-2"><CalendarClock size={16} className="text-brand"/>
              Giờ mở cửa {hours.map(hour => hour.openTime + '–' + hour.closeTime).join(' · ')}
            </p>
            {!starts.length && <p className="mt-2">Không còn khung giờ đủ 60 phút. Vui lòng chọn ngày khác.</p>}
          </> : 'Chi nhánh đóng cửa ngày này. Vui lòng chọn ngày khác.'}
        </div>}
        <div className="grid grid-cols-2 gap-4">
          <SelectInput label="Giờ bắt đầu" required value={startTime} disabled={!starts.length}
            options={timeOptions(starts)} onChange={event => change({startTime:event.target.value, endTime:''})}/>
          <SelectInput label="Giờ kết thúc" required value={endTime} disabled={!ends.length}
            options={timeOptions(ends)} onChange={event => change({endTime:event.target.value})}/>
        </div>
        <Notice error={types.error} retry={types.refresh} role={role}/>
        {types.data?.length === 0 && <p role="status">Chi nhánh này chưa có sân để đặt.</p>}
        {date && !validDate && <p role="alert" className="text-sm text-state-warning">Chọn ngày từ hôm nay đến {venueDate(through)}.</p>}
        <Button fullWidth size="lg" type="submit" disabled={!ready || result.loading} loading={result.loading}
          leftIcon={<Search size={18}/>}>{result.loading ? 'Đang tra cứu…' : 'Tra cứu sân trống'}</Button>
      </fieldset>
    </form>
    <div aria-live="polite">
      {result.error != null && <div className="px-5 pb-5 sm:px-8 sm:pb-8">
        <Notice error={result.error} retry={result.refresh} role={role}/>
      </div>}
      {matches?.length === 0 && <div className="px-5 pb-5 sm:px-8 sm:pb-8">
        <InlineBanner tone="warning" title="Hết sân" description="Vui lòng chọn khung giờ khác."/>
      </div>}
      {match?.quote && <section className="border-t border-line bg-brand-soft p-5 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-brand"><CircleCheck size={21}/>Có sân trống</h2>
          <p className="text-sm text-ink-secondary num-tabular">{startTime} – {endTime} · {durationMinutes} phút</p>
        </div>
        {result.data?.partial && <p role="alert" className="text-sm text-state-warning">Chưa tải được giá của một số loại sân. Hãy tra cứu lại.</p>}
        <fieldset className="space-y-2" disabled={checkout.pending}>
          <legend className="sr-only">Chọn loại sân theo tổng giá cho một sân</legend>
          {matches?.map(row => {
            const active = match.courtTypeId === row.courtTypeId;
            const name = types.data?.find(type => type.courtTypeId === row.courtTypeId)?.name;
            return <label key={row.courtTypeId} className={`flex flex-wrap items-center gap-3 rounded-control border bg-surface p-3 ${active ? 'border-brand' : 'border-line'} ${matches.length > 1 ? 'cursor-pointer' : ''}`}>
              {matches.length > 1 && <input type="radio" name="courtQuote" className="accent-brand" checked={active}
                onChange={() => { checkout.reset(); setChoice(row.courtTypeId); }}/>}
              <span className="flex-1 min-w-28"><strong>{name}</strong>
                <span className="block text-sm text-ink-secondary">Còn {row.availableCourtCount} sân</span>
              </span>
              <span className="text-right"><strong className="text-lg text-brand num-tabular">{vnd(row.quote.total)}</strong>
                <span className="block text-xs text-ink-secondary">Tạm tính cho 1 sân</span>
              </span>
            </label>;
          })}
        </fieldset>
        <Notice error={checkout.error} role={role}/>
        {canBook && <div className="grid gap-3 sm:grid-cols-2">
          <Button size="lg" loading={checkout.pending} rightIcon={<ArrowRight size={16}/>} onClick={() => book('/bookings/new')}>Đặt sân</Button>
          <Button size="lg" disabled={checkout.pending} variant="secondary" onClick={() => book('/recurring/new')}>Đặt lặp theo tuần</Button>
        </div>}
      </section>}
    </div>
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
        for (const key of ['branchId', 'courtCount', 'courtTypeId']) next.delete(key);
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
  const requestedDate = params.get('date') ?? '';
  const initial = {
    date: isVenueDate(requestedDate) && requestedDate >= localDate() ? requestedDate : localDate(),
    startTime: params.get('startTime') ?? '',
    endTime: params.get('endTime') ?? '',
  };
  return <div className="mx-auto max-w-2xl space-y-5">
    <header>
      <h1 className="text-[28px] font-semibold text-ink">Tra cứu sân trống</h1>
      <p className="mt-1 text-sm text-ink-secondary">Chọn ít nhất 60 phút, theo từng mốc 30 phút.</p>
    </header>
    <DataPanel {...branches} empty={!branches.data?.length}>
      {branch ? (
        <AvailabilitySearch
          key={branch.branchId + ':' + params.toString()}
          branchId={branch.branchId}
          branchSlot={branchSelect}
          preferredTypeId={params.get('courtTypeId') ?? ''}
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

export function OperatorBranch({account, children}: {
  account: Account;
  children: (id: string) => React.ReactNode;
}) {
  const { catalog, branchId, chooseBranch } = useBranchScope();
  const choices = catalog.data ?? [];
  return <DataPanel {...catalog}>
    {account.role === 'admin' && choices.length > 0 && <BranchSelect branches={choices} value={branchId} onChange={chooseBranch}/>}
    {!branchId && (
      <p className="card-surface p-5 text-sm text-ink-secondary">{account.role === 'staff'
        ? 'Tài khoản chưa được phân công chi nhánh.'
        : choices.length ? 'Chọn chi nhánh khả dụng để tiếp tục.'
        : 'Chưa có chi nhánh.'}</p>
    )}
    {branchId && children(branchId)}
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
  const valid = isVenueDate(context.date) && futureSlot(context.date, context.startTime) && time.test(context.startTime)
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
  const {today, now} = useVenueClock();
  const [date,setDate] = useState(() => initial?.date ?? today);
  const [startTime,setStart] = useState(initial?.startTime ?? '08:00');
  const [endTime,setEnd] = useState(initial?.endTime ?? '09:00');
  const [reason,setReason] = useState('');
  const write = useWrite();
  const [saved,setSaved] = useState(false);
  const timeError = !futureSlot(date, startTime, now) ? 'Chọn ngày và giờ bắt đầu bảo trì sau thời điểm hiện tại.'
    : !endTime || endTime <= startTime ? 'Giờ kết thúc phải sau giờ bắt đầu.' : '';
  const allowed = picked.filter(id => courts.data?.some(court => court.courtId === id));

  return <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <form className="lg:col-span-5 card-surface p-6 space-y-4" onSubmit={submit(() => {
      if (timeError || !futureSlot(date, startTime) || !reason.trim() || !allowed.length) return;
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
        <VenueDateInput label="Ngày bảo trì" min={today} value={date} onChange={setDate}/>
        <div className="grid grid-cols-2 gap-3">
          <VenueTimeInput label="Bắt đầu" value={startTime} onChange={setStart}/>
          <VenueTimeInput label="Kết thúc" value={endTime} onChange={setEnd}/>
        </div>
        <TextInput label="Lý do bảo trì" required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/>
        {timeError && <p role="alert" className="text-sm text-state-danger">{timeError}</p>}
        <Button variant="primary" type="submit" disabled={!allowed.length || !!timeError || !reason.trim()} loading={write.pending}>Lập lịch bảo trì</Button>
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
