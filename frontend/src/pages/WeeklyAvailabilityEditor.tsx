import { useState, type FormEvent } from 'react';
import type { Hour } from '../api/tv2';
import { Button, SelectInput, TextInput } from '../components/ui/Primitives';
import { Notice, useWrite } from './tv2/Shared';

const weekdays = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'];

/** Sửa và lưu danh sách khung khả dụng theo tuần. */
export function WeeklyAvailabilityEditor({ initialSlots, title, onSave, onSaved }: {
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

  return <form onSubmit={submit} className="card-surface space-y-3 p-4">
    <h2 className="font-semibold">{title}</h2>
    <fieldset disabled={save.pending} className="min-w-0 space-y-3">
      {slots.map((slot, index) => <div key={index} className="grid min-w-0 grid-cols-1 items-end gap-3 rounded-lg border border-line p-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectInput label="Ngày" value={String(slot.isoWeekday)} options={weekdays.map((label, day) => ({ label, value: String(day + 1) }))}
          onChange={event => update(index, { ...slot, isoWeekday: Number(event.target.value) })} />
        <TextInput label="Bắt đầu" type="time" value={slot.openTime} required onChange={event => update(index, { ...slot, openTime: event.target.value })} />
        <TextInput label="Kết thúc" type="time" value={slot.closeTime} required onChange={event => update(index, { ...slot, closeTime: event.target.value })} />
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
