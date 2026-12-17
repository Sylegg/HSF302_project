import { Time24Input } from '../components/ui/Time24Input';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../components/ui/Overlays';
import { useState, type FormEvent } from 'react';
import type { Hour } from '../api/tv2';
import { Button, SelectInput } from '../components/ui/Primitives';
import { Notice, useWrite } from './tv2/Shared';

export const weekdays = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'];

/** Sửa và lưu danh sách khung khả dụng theo tuần. */
export function WeeklyAvailabilityEditor({ initialSlots, title, onSave, onSaved, grouped, onClose }: {
  grouped?: boolean;
  onClose?: () => void;
  initialSlots: Hour[];
  title: string;
  onSave: (slots: Hour[]) => Promise<unknown>;
  onSaved?: () => void;
}) {
  const [slots, setSlots] = useState(initialSlots);
  const [saved, setSaved] = useState(false);
  const save = useWrite();

  /** Thay một khung giờ trong biểu mẫu trước khi lưu. */
  function update(index: number, slot: Hour) {
    setSaved(false);
    setSlots(previous => previous.map((existing, current) => current === index ? slot : existing));
  }

  /** Ghi toàn bộ khung khả dụng đã chỉnh sửa lên REST. */
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    void save.write(() => onSave(slots), () => { setSaved(true); onSaved?.(); });
  }

  if (grouped) {
    const sorted = [...slots].sort((a,b) => a.isoWeekday - b.isoWeekday || a.openTime.localeCompare(b.openTime));
    const invalid = sorted.find(slot => slot.openTime && slot.closeTime && slot.openTime.padEnd(8, ':00') >= slot.closeTime.padEnd(8, ':00'));
    const overlap = sorted.find((slot, i) => i > 0 && sorted[i-1].isoWeekday === slot.isoWeekday &&
      sorted[i-1].closeTime.padEnd(8, ':00') > slot.openTime.padEnd(8, ':00'));
    const error = invalid ? weekdays[invalid.isoWeekday-1] + ' cần giờ kết thúc sau giờ bắt đầu.'
      : overlap ? 'Các khung giờ ' + weekdays[overlap.isoWeekday-1].toLowerCase() + ' bị trùng nhau.' : '';
    const cancel = () => { if (!save.pending) onClose?.(); };
    return <Modal open size="lg" title={title} onClose={cancel} footer={<>
      <Button variant="secondary" onClick={cancel} disabled={save.pending}>Hủy</Button>
      <Button form="weekly-slots" type="submit" disabled={!!error} loading={save.pending}>Lưu lịch</Button>
    </>}>
      <form id="weekly-slots" onSubmit={event => { if (error) event.preventDefault(); else submit(event); }}>
        <fieldset disabled={save.pending} className="min-w-0 divide-y divide-line">
          {weekdays.map((day, index) => {
            const dayNumber = index + 1;
            return <div key={day} className="grid grid-cols-[1fr_auto] items-center gap-2 py-3 sm:grid-cols-[5rem_1fr_auto]">
              <strong className="text-sm font-medium">{day}</strong>
              <div className="col-span-2 row-start-2 min-w-0 space-y-2 empty:hidden sm:col-span-1 sm:col-start-2 sm:row-start-1">
                {slots.map((slot, i) => slot.isoWeekday === dayNumber && <div key={i} className="flex items-center gap-2">
                  {(['openTime', 'closeTime'] as const).map(field => <Time24Input key={field} compact
                    label={day + (field === 'openTime' ? ' bắt đầu' : ' kết thúc')}
                    value={slot[field]} onChange={time => update(i, {...slot, [field]: time})}/>)}
                  <button type="button" aria-label={'Bỏ khung ' + day + ' ' + slot.openTime}
                    className="rounded p-2 text-ink-secondary hover:bg-state-danger-bg hover:text-state-danger"
                    onClick={() => setSlots(slots.filter((_, j) => i !== j))}><Trash2 size={17}/></button>
                </div>)}
              </div>
              <Button size="sm" variant="ghost" className="col-start-2 row-start-1 justify-self-end sm:col-start-3" aria-label={'Thêm khung ' + day}
                leftIcon={<Plus size={16}/>} disabled={slots.length >= 336}
                onClick={() => setSlots([...slots, {isoWeekday: dayNumber, openTime:'08:00', closeTime:'12:00'}])}>Thêm giờ</Button>
            </div>;
          })}
        </fieldset>
        {error && <p role="alert" className="text-sm text-state-danger">{error}</p>}
        <Notice error={save.error}/>
      </form>
    </Modal>;
  }

  return <form onSubmit={submit} className="card-surface space-y-3 p-4">
    <h2 className="font-semibold">{title}</h2>
    <fieldset disabled={save.pending} className="min-w-0 space-y-3">
      {slots.map((slot, index) => <div key={index} className="grid min-w-0 grid-cols-1 items-end gap-3 rounded-lg border border-line p-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectInput label="Ngày" value={String(slot.isoWeekday)} options={weekdays.map((label, day) => ({ label, value: String(day + 1) }))}
          onChange={event => update(index, { ...slot, isoWeekday: Number(event.target.value) })} />
        <Time24Input label="Bắt đầu" value={slot.openTime} onChange={time => update(index, { ...slot, openTime: time })} />
        <Time24Input label="Kết thúc" value={slot.closeTime} onChange={time => update(index, { ...slot, closeTime: time })} />
        <Button type="button" variant="secondary" onClick={() => { setSaved(false); setSlots(previous => previous.filter((_, current) => current !== index)); }}>Bỏ khung</Button>
      </div>)}
      <Notice error={save.error} />
      {saved && <p role="status">Đã lưu lịch rảnh.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => { setSaved(false); setSlots(previous => [...previous,
          { isoWeekday: 1, openTime: '08:00', closeTime: '12:00' }]); }}>Thêm khung</Button>
        <Button type="submit" loading={save.pending}>Lưu lịch</Button>
      </div>
    </fieldset>
  </form>;
}
