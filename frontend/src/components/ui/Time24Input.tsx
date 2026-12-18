import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const numbers = (count: number) => Array.from({ length: count }, (_, i) => String(i).padStart(2, '0'));
const hours = numbers(24);
const minutes = numbers(60);
const units = ['giờ', 'phút', 'giây'];

type Props = {
  label: string;
  compact?: boolean;
  seconds?: boolean;
  disabled?: boolean;
} & (
  | { value: string; onChange: (value: string) => void; name?: never }
  | { name: string; value?: never; onChange?: never }
);

/** Chọn theo giờ địa phương. Các form dùng FormData nhận một trường HH:mm. */
export function Time24Input({ label, compact, seconds, disabled, name, value, onChange }: Props) {
  const [local, setLocal] = useState('');
  const time = value ?? local;
  const [hour = '', minute = '', second = '00'] = time.split(':');
  const parts = seconds ? [hour, minute, second] : [hour, minute];

  function change(index: number, part: string) {
    const next = parts.map((current, i) => i === index ? part : current).join(':');
    if (onChange) onChange(next);
    else setLocal(next);
  }

  return <fieldset disabled={disabled} className="min-w-0 flex-1">
    <legend className={compact ? 'sr-only' : 'mb-1.5 text-sm font-medium text-ink'}>{label}</legend>
    <div className="flex h-10 items-center rounded-control border border-line bg-surface text-sm tabular-nums focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
      {parts.map((part, i) => <div key={i} className="flex h-full min-w-0 flex-1 items-center">
        {i > 0 && <span aria-hidden="true" className="text-ink-secondary">:</span>}
        <div className="relative h-full min-w-0 flex-1">
          <select required aria-label={label + ' • ' + units[i]} value={part}
            onChange={event => change(i, event.target.value)}
            className="h-full w-full cursor-pointer appearance-none rounded-control bg-transparent pr-3 text-center font-medium text-ink hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50">
            <option value="" disabled>--</option>
            {(i === 0 ? hours : minutes).map(number => <option key={number} value={number}>{number}</option>)}
          </select>
          <ChevronDown aria-hidden="true" size={12} className="pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2 text-ink-secondary"/>
        </div>
      </div>)}
    </div>
    {name && <input type="hidden" name={name} value={time}/>}
  </fieldset>;
}
