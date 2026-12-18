import {useEffect} from 'react';
import { SelectInput, Button } from '../../components/ui/Primitives';
import { bookingTimes } from '../../utils/bookingSelection';
import { timeToMinutes } from '../../utils/format';
import { bookBranch, vnd } from '../../api/tv2';
import type { DayStartOption } from '../../api/tv2';
import { Notice, useJson } from './Shared';

export type CoachChoice = {coachId: string; startTime: string; endTime: string};
export const noCoach: CoachChoice = {coachId:'', startTime:'', endTime:''};

export function coachQuery(choice: CoachChoice) {
  return choice.coachId ? { coachId:choice.coachId, coachStartTime:choice.startTime, coachEndTime:choice.endTime } : {};
}

export function CoachPicker({branch, date, start, end, choice, change,onAvailability}: {
  branch:string; date:string; start:string; end:string; choice:CoachChoice; change:(next:CoachChoice)=>void; onAvailability?:(available:boolean)=>void;
}) {
  const coaches = useJson<{coachId:string; name:string; bio:string; specialization:string; experienceYears:number|null; hourlyPrice:string}[]>(branch ? bookBranch(branch) + '/bookable-coaches?' + new URLSearchParams({date,startTime:choice.startTime||start,endTime:choice.endTime||end}) : null);
  const times = bookingTimes.filter(time => time >= start && time <= end);
  const options = times.map(value => ({value, label:value}));
  const available = !!coaches.data?.some(item=>item.coachId===choice.coachId);
  useEffect(()=>{onAvailability?.(available)},[available,onAvailability]);
  const missing = choice.coachId && coaches.data && !coaches.data.some(item => item.coachId === choice.coachId);
  return <div className="space-y-3">
    <SelectInput label="Huấn luyện viên" value={choice.coachId}
      onChange={event => change({coachId:event.target.value, startTime:choice.startTime||start, endTime:choice.endTime||end})}
      options={[{value:'',label:'Không thuê HLV'}, ...(missing ? [{value:choice.coachId,label:'HLV không còn khả dụng'}] : []),
        ...(coaches.data ?? []).map(item => ({value:item.coachId,label:item.name}))]} />
    {coaches.data?.filter(c=>c.coachId===choice.coachId).map(c=><div key={c.coachId} className="card-surface p-4"><img alt="" className="float-left mr-3 h-14 w-14 rounded-full object-cover" src={'/api/v1/coach-avatars/'+c.coachId} onError={e=>{e.currentTarget.hidden=true}}/><strong>{c.name}</strong><p>{c.specialization} · {vnd(c.hourlyPrice)}/giờ</p>{c.experienceYears!=null && <p>{c.experienceYears} năm kinh nghiệm</p>}<p>{c.bio}</p></div>)}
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
