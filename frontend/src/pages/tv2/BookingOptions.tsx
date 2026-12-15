import { SelectInput, Button } from '../../components/ui/Primitives';
import { bookingTimes } from '../../utils/bookingSelection';
import { timeToMinutes } from '../../utils/format';
import { bookBranch, vnd } from '../../api/tv2';
import type { DayStartOption } from '../../api/tv2';
import { OperationError, useJson } from './Shared';

export type CoachChoice = {coachId: string; startTime: string; endTime: string};
export const noCoach: CoachChoice = {coachId:'', startTime:'', endTime:''};

export function coachQuery(choice: CoachChoice) {
  return choice.coachId ? { coachId:choice.coachId, coachStartTime:choice.startTime, coachEndTime:choice.endTime } : {};
}

export function CoachPicker({branch, start, end, choice, change}: {
  branch:string; start:string; end:string; choice:CoachChoice; change:(next:CoachChoice)=>void;
}) {
  const coaches = useJson<{coachId:string; name:string}[]>(branch ? bookBranch(branch) + '/bookable-coaches' : null);
  const times = bookingTimes.filter(time => time >= start && time <= end);
  const options = times.map(value => ({value, label:value}));
  const missing = choice.coachId && coaches.data && !coaches.data.some(item => item.coachId === choice.coachId);
  return <div className="space-y-3">
    <SelectInput label="Huấn luyện viên" value={choice.coachId}
      onChange={event => change({coachId:event.target.value, startTime:start, endTime:end})}
      options={[{value:'',label:'Không thuê HLV'}, ...(missing ? [{value:choice.coachId,label:'HLV không còn khả dụng'}] : []),
        ...(coaches.data ?? []).map(item => ({value:item.coachId,label:item.name}))]} />
    <OperationError error={coaches.error} retry={coaches.refresh} title="Không thể tải danh sách HLV có thể thuê"
      notFound="Chi nhánh đã chọn không còn tồn tại." />
    {coaches.data?.length === 0 && <p className="text-sm text-ink-secondary">Chi nhánh hiện chưa có HLV đang hoạt động để thuê.</p>}
    {choice.coachId && <div className="grid grid-cols-2 gap-3">
      <SelectInput label="HLV từ" value={choice.startTime} options={options.slice(0,-2)}
        onChange={event => change({...choice, startTime:event.target.value, endTime:end})} />
      <SelectInput label="HLV đến" value={choice.endTime}
        options={options.filter(item => timeToMinutes(item.value) >= timeToMinutes(choice.startTime) + 60)}
        onChange={event => change({...choice, endTime:event.target.value})} />
    </div>}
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
