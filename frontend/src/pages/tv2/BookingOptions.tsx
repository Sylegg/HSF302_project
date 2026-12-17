import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Maximize2, UserRound, X } from 'lucide-react';
import { SelectInput, Button } from '../../components/ui/Primitives';
import { bookingTimes } from '../../utils/bookingSelection';
import { timeToMinutes } from '../../utils/format';
import { bookBranch, vnd } from '../../api/tv2';
import type { DayStartOption } from '../../api/tv2';
import { useCoachSync } from '../useCoachSync';
import { Notice, useJson } from './Shared';

export type CoachChoice = {coachId: string; startTime: string; endTime: string};
export const noCoach: CoachChoice = {coachId:'', startTime:'', endTime:''};

export function coachQuery(choice: CoachChoice) {
  return choice.coachId ? { coachId:choice.coachId, coachStartTime:choice.startTime, coachEndTime:choice.endTime } : {};
}

export type BookableCoach = {
  coachId: string;
  name: string;
  bio: string | null;
  specialization: string | null;
  experienceYears: number | null;
  hourlyPrice: string | null;
};

export function CoachSummary({ coach }: { coach: BookableCoach }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [view, setView] = useState<'profile' | 'photo' | null>(null);
  const [missingPhoto, setMissingPhoto] = useState(false);
  const photo = '/api/v1/coach-avatars/' + coach.coachId;
  const rate = coach.hourlyPrice == null ? 'Chưa có đơn giá' : vnd(coach.hourlyPrice) + '/giờ';
  const experience = coach.experienceYears == null ? null : coach.experienceYears + ' năm kinh nghiệm';

  function show(next: 'profile' | 'photo') {
    setView(next);
    if (!dialog.current?.open) dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }

  function portrait(large: boolean) {
    const size = large ? 'h-32 w-32 rounded-2xl' : 'h-16 w-16 rounded-full';
    if (missingPhoto) return <span className={size + ' grid shrink-0 place-items-center bg-brand-soft text-brand'}>
      <UserRound aria-hidden="true" size={large ? 44 : 26}/>
    </span>;
    return <button type="button" aria-label={'Phóng to ảnh của ' + coach.name} aria-haspopup="dialog"
      className={size + ' group relative shrink-0 cursor-zoom-in focus-visible:outline-brand'}
      onClick={() => show('photo')}>
      <img src={photo} alt="" className={size + ' object-cover'} onError={() => setMissingPhoto(true)}/>
      <span className="absolute bottom-0 right-0 rounded-full bg-brand-deep p-1.5 text-white ring-2 ring-white group-hover:bg-brand">
        <Maximize2 size={13} aria-hidden="true"/>
      </span>
    </button>;
  }

  return <div className="card-surface flex flex-wrap items-center gap-4 p-4">
    {portrait(false)}
    <div className="min-w-0 flex-1 basis-36 break-words text-sm">
      <strong className="block text-base font-semibold">{coach.name}</strong>
      {coach.specialization && <p className="line-clamp-2 text-ink-secondary">{coach.specialization}</p>}
      {experience && <p className="text-ink-secondary">{experience}</p>}
      <p className="mt-1 font-medium text-brand">{rate}</p>
    </div>
    <Button type="button" variant="secondary" leftIcon={<UserRound size={16}/>} aria-haspopup="dialog"
      className="w-full sm:w-auto" onClick={() => show('profile')}>Xem thông tin</Button>
    {createPortal(
      <dialog ref={dialog} aria-labelledby={titleId} onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation(); }} onClose={() => setView(null)}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        className={'m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto overscroll-contain rounded-2xl bg-surface p-0 text-ink shadow-modal backdrop:bg-black/60 ' +
          (view === 'photo' ? 'max-w-4xl' : 'max-w-lg')}>
        <div>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
            <h2 id={titleId} className="min-w-0 break-words font-semibold">
              {view === 'photo' ? coach.name : 'Thông tin huấn luyện viên'}
            </h2>
            <button type="button" aria-label="Đóng" className="rounded-full p-2 hover:bg-surface-muted"
              onClick={() => dialog.current?.close()}><X size={20}/></button>
          </div>
          {view === 'photo' && !missingPhoto ? <>
            <img className="max-h-[68dvh] w-full bg-black object-contain" src={photo} alt={'Ảnh của ' + coach.name}
              onError={() => { setMissingPhoto(true); setView('profile'); }}/>
            <div className="p-3">
              <Button type="button" variant="ghost" leftIcon={<ArrowLeft size={16}/>} onClick={() => show('profile')}>
                Xem thông tin
              </Button>
            </div>
          </> : view === 'profile' && <div className="space-y-5 break-words p-5 text-sm">
            <div className="flex flex-wrap items-center gap-5">
              {portrait(true)}
              <div className="min-w-0 flex-1 basis-36 space-y-1">
                <h3 className="text-xl font-semibold">{coach.name}</h3>
                {experience && <p className="text-ink-secondary">{experience}</p>}
                <p className="text-base font-semibold text-brand">{rate}</p>
              </div>
            </div>
            <dl className="space-y-4 border-t border-line pt-4">
              <div><dt className="mb-1 font-semibold">Chuyên môn</dt><dd>{coach.specialization || 'Chưa cập nhật'}</dd></div>
              <div><dt className="mb-1 font-semibold">Giới thiệu</dt>
                <dd className="whitespace-pre-line leading-relaxed">{coach.bio || 'Chưa có phần giới thiệu.'}</dd>
              </div>
            </dl>
          </div>}
        </div>
      </dialog>, document.body)}
  </div>;
}

export function CoachPicker({branch, date, start, end, choice, change,onAvailability}: {
  branch:string; date:string; start:string; end:string; choice:CoachChoice; change:(next:CoachChoice)=>void; onAvailability?:(available:boolean)=>void;
}) {
  const coaches = useJson<BookableCoach[]>(branch ? bookBranch(branch) + '/bookable-coaches?' + new URLSearchParams({date,startTime:choice.startTime||start,endTime:choice.endTime||end}) : null,0,true);
  useCoachSync(coaches.refresh,!!branch);
  const times = bookingTimes.filter(time => time >= start && time <= end);
  const options = times.map(value => ({value, label:value}));
  const selected = coaches.data?.find(item => item.coachId === choice.coachId);
  const available = !!selected;
  useEffect(()=>{onAvailability?.(available)},[available,onAvailability]);
  const missing = choice.coachId && coaches.data && !selected;
  return <div className="space-y-3">
    <SelectInput label="Huấn luyện viên" value={choice.coachId}
      onChange={event => change({coachId:event.target.value, startTime:choice.startTime||start, endTime:choice.endTime||end})}
      options={[{value:'',label:'Không thuê HLV'}, ...(missing ? [{value:choice.coachId,label:'HLV không còn khả dụng'}] : []),
        ...(coaches.data ?? []).map(item => ({value:item.coachId,label:item.name}))]} />
    {selected && <CoachSummary key={selected.coachId} coach={selected}/>}
    <Notice error={coaches.error} retry={coaches.refresh} />
    <div className="grid grid-cols-2 gap-3">
      <SelectInput label="HLV từ" value={choice.startTime||start} options={options.slice(0,-2)}
        onChange={event => change({...choice, startTime:event.target.value, endTime:end})} />
      <SelectInput label="HLV đến" value={choice.endTime||end}
        options={options.filter(item => timeToMinutes(item.value) >= timeToMinutes(choice.startTime||start) + 60)}
        onChange={event => change({...choice, endTime:event.target.value})} />
    </div>
  </div>;
}

export function OtherTimes({starts, start, quantity, choose}: {
  starts:DayStartOption[]; start:string; quantity:number; choose:(slot:DayStartOption)=>void;
}) {
  const distance = (slot:DayStartOption) => Math.abs(timeToMinutes(slot.startTime) - timeToMinutes(start));
  const suggestions = starts.filter(slot => slot.status === 'available' && slot.startTime !== start
    && slot.availableCourtCount >= quantity && slot.pricePerCourt)
    .sort((a,b) => distance(a) - distance(b) || a.startTime.localeCompare(b.startTime)).slice(0,3);
  if (!suggestions.length) return <p>Hãy chọn ngày hoặc thời lượng khác.</p>;
  return <div className="space-y-2">
    <p className="font-semibold">Giờ khác còn đủ {quantity} sân</p>
    <div className="flex flex-wrap gap-2">{suggestions.map(slot =>
      <Button key={slot.startTime} type="button" variant="secondary" onClick={() => choose(slot)}>
        {slot.startTime}–{slot.endTime} · {vnd(String(Number(slot.pricePerCourt) * quantity))}
      </Button>)}</div>
  </div>;
}
