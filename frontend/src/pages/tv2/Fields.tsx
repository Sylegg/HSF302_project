import { useEffect, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { SelectInput, TextInput } from '../../components/ui/Primitives';
import { generateHalfHourSlots } from '../../utils/format';
import { formatMoneyDraft, parseMoneyDraft } from './money';

type Field = {id?: string; label: string; value: string; onChange: (value: string) => void; hint?: string};

export function MoneyInput({label, value, onChange, allowZero, required = true}: Field & {allowZero: boolean; required?: boolean}) {
  const [touched, setTouched] = useState(false);
  const result = parseMoneyDraft(value, allowZero);
  const error = required || value.trim() ? result.error : undefined;
  return <TextInput label={label} value={value} inputMode="decimal" required={required}
    placeholder="50.000"
    hint={allowZero ? 'Ví dụ 50.000 ₫. Nhập 0 nếu dịch vụ miễn phí.' : 'Ví dụ 50.000 ₫ cho mỗi 30 phút.'}
    error={touched ? error : undefined}
    onBlur={() => {
      setTouched(true);
      if (result.amount) onChange(formatMoneyDraft(result.amount));
    }} onInvalid={() => setTouched(true)}
    onChange={event => {
      const draft = event.target.value;
      const validation = required || draft.trim() ? parseMoneyDraft(draft, allowZero).error : undefined;
      event.currentTarget.setCustomValidity(validation ?? '');
      onChange(draft);
    }}/>;
}

export function venueDate(date: string) {
  return date ? date.split('-').reverse().join('/') : '';
}

export function isVenueDate(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const parsed = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso && iso >= '0002-01-01'
    && iso <= '9998-12-31';
}

function parseDate(value: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return '';
  const iso = value.split('/').reverse().join('-');
  return isVenueDate(iso) ? iso : '';
}

export function VenueDateInput({id, label, value, onChange, hint, required = true, min, max, original}: Field & {
  required?: boolean; min?: string; max?: string; original?: string | null;
}) {
  const [draft, setDraft] = useState({display: venueDate(value), iso: value});
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const display = value === draft.iso ? draft.display : venueDate(value);
  const parsedDate = parseDate(display);
  const error = display && !parsedDate ? 'Nhập ngày hợp lệ theo dạng dd/MM/yyyy.'
    : min && parsedDate && parsedDate < min && parsedDate !== original ? `Chọn ngày từ ${venueDate(min)}.`
    : max && parsedDate && parsedDate > max ? `Chọn ngày đến hết ${venueDate(max)}.`
    : required && !display ? 'Nhập ngày.' : '';
  useEffect(() => { input.current?.setCustomValidity(error); }, [error]);
  function updateDate(display: string) {
    const parsed = parseDate(display);
    const iso = parsed && (!min || parsed >= min || parsed === original) && (!max || parsed <= max) ? parsed : '';
    setDraft({iso, display});
    onChange(iso);
  }
  return <TextInput inputRef={input} id={id} label={label} value={display} placeholder="dd/MM/yyyy"
    endControl={
      <div className="relative flex h-10 w-10 items-center justify-center rounded-control text-brand hover:bg-brand-soft focus-within:ring-2 focus-within:ring-brand">
        <CalendarDays size={18} aria-hidden="true" />
        <input type="date" aria-label={`Mở lịch chọn ${label.toLowerCase()}`} title="Chọn ngày trên lịch"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer"
          min={min} max={max} value={min && value < min ? '' : value}
          onClick={event => {
            if (event.currentTarget.showPicker) {
              event.preventDefault();
              event.currentTarget.showPicker();
            }
          }}
          onChange={event => {
            setTouched(true);
            updateDate(venueDate(event.currentTarget.value));
          }} />
      </div>
    }
    required={required} hint={hint} error={touched && error ? error : undefined}
    onBlur={() => setTouched(true)} onInvalid={() => setTouched(true)}
    onChange={event => updateDate(event.target.value)}/>;
}

const hours = generateHalfHourSlots('00:00', '23:59').map(time => ({value: time, label: time}));
const minuteTime = '(?:[01][0-9]|2[0-3]):[0-5][0-9]';
const validTime = new RegExp(`^${minuteTime}$`);
export const onHalfHour = /^(?:[01][0-9]|2[0-3]):(?:00|30)$/;

export function VenueTimeInput({label, value, onChange, halfHour = false}: Field & {halfHour?: boolean}) {
  const [touched, setTouched] = useState(false);
  if (halfHour) {
    return <SelectInput label={label} required options={[{value: '', label: 'Chọn giờ'}, ...hours]}
      value={onHalfHour.test(value) ? value : ''} onChange={event => onChange(event.target.value)}/>;
  }
  return <TextInput label={label} required value={value} placeholder="HH:mm" pattern={minuteTime}
    error={touched && !validTime.test(value) ? 'Nhập giờ theo dạng HH:mm, ví dụ 08:15.' : undefined}
    onBlur={() => setTouched(true)} onInvalid={() => setTouched(true)} onChange={event => onChange(event.target.value)}/>;
}
