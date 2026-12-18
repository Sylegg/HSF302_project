import { phoneHint, phonePattern } from '../../utils/inputValidation';
import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  Info,
  Loader2,
  XCircle,
} from 'lucide-react';

/* =========================================================
   1. BUTTON
========================================================= */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent-dark';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  leftIcon,
  rightIcon,
  fullWidth,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const isDisabled = disabled || loading;

  const sizeClasses = {
    sm: 'h-9 px-3.5 text-[13px] gap-1.5',
    md: 'h-10 px-4 text-sm gap-2',
    lg: 'h-11 px-5 text-[15px] gap-2',
  }[size];

  const variantClasses = {
    primary:
      'bg-brand text-white hover:bg-brand-hover active:translate-y-[0.5px] shadow-card disabled:bg-brand/55',
    secondary:
      'bg-surface text-ink border border-line hover:bg-surface-muted hover:border-line-strong active:translate-y-[0.5px] disabled:opacity-55',
    ghost:
      'bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-muted disabled:opacity-50',
    danger:
      'bg-state-danger text-white hover:bg-[#991B1B] active:translate-y-[0.5px] shadow-card disabled:opacity-55',
    'accent-dark':
      'bg-lime-ball text-ink font-semibold hover:bg-[#b8e722] active:translate-y-[0.5px] disabled:opacity-55',
  }[variant];

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-medium rounded-control select-none transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed ${sizeClasses} ${variantClasses} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0 inline-flex">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!loading && rightIcon && <span className="shrink-0 inline-flex">{rightIcon}</span>}
    </button>
  );
};

/* =========================================================
   2. STATUS BADGE (Never relies on color alone)
========================================================= */
export type SemanticTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'orange' | 'brand';

const STATUS_META: Record<string, { label: string; tone: SemanticTone }> = {
  // Booking statuses
  held: { label: 'Đang giữ sân', tone: 'warning' },
  pending: { label: 'Chờ xử lý', tone: 'warning' },
  confirmed: { label: 'Đã xác nhận', tone: 'success' },
  'checked-in': { label: 'Đang trên sân', tone: 'info' },
  completed: { label: 'Đã hoàn thành', tone: 'neutral' },
  cancelled: { label: 'Đã hủy', tone: 'danger' },
  'no-show': { label: 'Vắng mặt (No-show)', tone: 'orange' },
  expired: { label: 'Hết hạn giữ', tone: 'neutral' },

  // Order & payment statuses
  paid: { label: 'Đã thu đủ', tone: 'success' },
  unpaid: { label: 'Chưa thu', tone: 'warning' },
  partially_refunded: { label: 'Đã hoàn một phần', tone: 'info' },
  refunded: { label: 'Đã hoàn tiền', tone: 'neutral' },
  main: { label: 'Đơn chính', tone: 'brand' },
  supplementary: { label: 'Đơn bổ sung', tone: 'info' },
  standalone: { label: 'Bán lẻ tại quầy', tone: 'neutral' },

  // Service fulfillment
  included: { label: 'Theo lịch sân', tone: 'neutral' },
  pending_confirm: { label: 'Chờ xác nhận', tone: 'warning' },
  confirmed_available: { label: 'Đã xác nhận khả dụng', tone: 'info' },
  delivered: { label: 'Đã giao khách', tone: 'success' },
  partially_returned: { label: 'Đã trả một phần', tone: 'orange' },
  returned: { label: 'Đã hoàn trả đủ', tone: 'neutral' },

  // Account & court statuses
  active: { label: 'Hoạt động', tone: 'success' },
  pending_verify: { label: 'Chờ xác minh OTP', tone: 'warning' },
  locked: { label: 'Bị khóa', tone: 'danger' },
  ready: { label: 'Sẵn sàng', tone: 'success' },
  maintenance: { label: 'Đang bảo trì', tone: 'orange' },
  inactive: { label: 'Tạm ngừng', tone: 'neutral' },

  // Reconciliation
  matched: { label: 'Khớp đối soát', tone: 'success' },
  late_arrival: { label: 'Tiền đến muộn', tone: 'orange' },
  overpaid: { label: 'Thu dư', tone: 'info' },
  mismatch: { label: 'Không khớp', tone: 'danger' },

  // Refunds
  pending_approval: { label: 'Chờ duyệt hoàn', tone: 'warning' },
  processing: { label: 'Đang xử lý hoàn', tone: 'info' },
  rejected: { label: 'Từ chối', tone: 'danger' },
  approved: { label: 'Được duyệt', tone: 'success' },

  // Vouchers
  available: { label: 'Dùng được ngay', tone: 'success' },
  held_for_order: { label: 'Đang giữ cho đơn', tone: 'warning' },
  used: { label: 'Đã sử dụng', tone: 'neutral' },

  // Tournaments
  draft: { label: 'Bản nháp', tone: 'neutral' },
  upcoming: { label: 'Sắp mở đăng ký', tone: 'info' },
  open: { label: 'Đang mở đăng ký', tone: 'success' },
  closed: { label: 'Đã đóng đăng ký', tone: 'warning' },
  ongoing: { label: 'Đang thi đấu', tone: 'brand' },
  finished: { label: 'Đã kết thúc', tone: 'neutral' },
};

export const StatusBadge: React.FC<{
  status: string;
  customLabel?: string;
  toneOverride?: SemanticTone;
  size?: 'sm' | 'md';
}> = ({ status, customLabel, toneOverride, size = 'md' }) => {
  const meta = STATUS_META[status] || { label: customLabel || status, tone: 'neutral' as SemanticTone };
  const tone = toneOverride || meta.tone;
  const label = customLabel || meta.label;

  const toneClasses: Record<SemanticTone, string> = {
    success: 'bg-state-success-bg text-state-success border-state-success-border',
    warning: 'bg-state-warning-bg text-state-warning border-state-warning-border',
    danger: 'bg-state-danger-bg text-state-danger border-state-danger-border',
    info: 'bg-state-info-bg text-state-info border-state-info-border',
    orange: 'bg-state-orange-bg text-state-orange border-state-orange-border',
    brand: 'bg-brand-soft text-brand border-[#B8DFCE]',
    neutral: 'bg-surface-muted text-ink-secondary border-line',
  };

  const IconComp = {
    success: CheckCircle2,
    warning: Clock,
    danger: XCircle,
    info: Info,
    orange: AlertTriangle,
    brand: Check,
    neutral: Info,
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-full border whitespace-nowrap ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
      } ${toneClasses[tone]}`}
    >
      <IconComp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

/* =========================================================
   3. FORM CONTROLS
========================================================= */
export interface FieldWrapperProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export const FieldWrapper: React.FC<FieldWrapperProps> = ({
  label,
  htmlFor,
  hint,
  error,
  required,
  rightSlot,
  children,
}) => {
  const errId = `${htmlFor}-error`;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
          {label}
          {required && <span className="text-state-danger ml-0.5">*</span>}
        </label>
        {rightSlot}
      </div>
      {children}
      {error ? (
        <p id={errId} role="alert" className="flex items-center gap-1.5 text-xs font-medium text-state-danger pt-0.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-secondary">{hint}</p>
      ) : null}
    </div>
  );
};

export interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  inputRef?: React.Ref<HTMLInputElement>;
  label: string;
  endControl?: React.ReactNode;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const TextInput: React.FC<TextInputProps> = ({
  inputRef,
  label,
  endControl,
  hint,
  error,
  leftIcon,
  rightSlot,
  id,
  required,
  className = '',
  ...rest
}) => {
  const autoId = useId();
  const inputId = id || autoId;
  const phone = rest.type === 'tel';
  return (
    <FieldWrapper label={label} htmlFor={inputId} hint={hint ?? (phone ? phoneHint : undefined)} error={error} required={required} rightSlot={rightSlot}>
      <div className="relative">
        {leftIcon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-secondary pointer-events-none">
            {leftIcon}
          </span>
        )}
        <input
          ref={inputRef}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`w-full h-10 rounded-control bg-surface border px-3 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 disabled:bg-surface-muted disabled:cursor-not-allowed ${
            leftIcon ? 'pl-9' : ''
          } ${endControl ? 'pr-11' : ''} ${
            error
              ? 'border-state-danger bg-state-danger-bg/30'
              : 'border-line hover:border-line-strong focus:border-brand'
          } ${className}`}
          {...rest}
          {...(phone && {
            inputMode: 'numeric' as const, maxLength: 10, pattern: phonePattern, title: phoneHint,
            onPaste: (event: React.ClipboardEvent<HTMLInputElement>) => {
              const pasted = event.clipboardData.getData('text');
              const field = event.currentTarget;
              const selected = (field.selectionEnd ?? 0) - (field.selectionStart ?? 0);
              if (/[^0-9]/.test(pasted) || field.value.length - selected + pasted.length > 10) event.preventDefault();
              rest.onPaste?.(event);
            },
            onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
              event.currentTarget.value = event.currentTarget.value.replace(/[^0-9]/g, '');
              rest.onChange?.(event);
            },
          })}
        />
        {endControl && <div className="absolute inset-y-0 right-0">{endControl}</div>}
      </div>
    </FieldWrapper>
  );
};

export const PasswordInput: React.FC<Omit<TextInputProps, 'type'>> = ({
  label,
  hint,
  error,
  rightSlot,
  id,
  required,
  ...rest
}) => {
  const [visible, setVisible] = useState(false);
  const autoId = useId();
  const inputId = id || autoId;

  return (
    <FieldWrapper label={label} htmlFor={inputId} hint={hint} error={error} required={required} rightSlot={rightSlot}>
      <div className="relative">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`w-full h-10 rounded-control bg-surface border pl-3 pr-10 text-sm text-ink placeholder:text-ink-muted transition-colors duration-150 ${
            error ? 'border-state-danger' : 'border-line hover:border-line-strong focus:border-brand'
          }`}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-secondary hover:text-ink rounded-md cursor-pointer"
        >
          {visible ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
        </button>
      </div>
    </FieldWrapper>
  );
};

export interface SelectInputProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
  options: { value: string; label: string; disabled?: boolean }[];
}

export const SelectInput: React.FC<SelectInputProps> = ({
  label,
  hint,
  error,
  options,
  id,
  required,
  className = '',
  ...rest
}) => {
  const autoId = useId();
  const selectId = id || autoId;
  return (
    <FieldWrapper label={label} htmlFor={selectId} hint={hint} error={error} required={required}>
      <div className="relative">
        <select
          id={selectId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${selectId}-error` : undefined}
          className={`w-full h-10 appearance-none rounded-control bg-surface border pl-3 pr-9 text-sm text-ink transition-colors duration-150 cursor-pointer disabled:bg-surface-muted disabled:cursor-not-allowed ${
            error ? 'border-state-danger' : 'border-line hover:border-line-strong focus:border-brand'
          } ${className}`}
          {...rest}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="w-4 h-4 text-ink-secondary absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
      </div>
    </FieldWrapper>
  );
};

export const SwitchToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}> = ({ checked, onChange, label, description, disabled }) => {
  return (
    <label className={`inline-flex items-start gap-3 ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-150 ${
          checked ? 'bg-brand' : 'bg-line-strong'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
      {(label || description) && (
        <span className="select-none">
          {label && <span className="block text-sm font-medium text-ink">{label}</span>}
          {description && <span className="block text-xs text-ink-secondary mt-0.5">{description}</span>}
        </span>
      )}
    </label>
  );
};

/* =========================================================
   4. RADIO CARD GROUP
========================================================= */
export interface RadioCardOption {
  value: string;
  title: string;
  description?: string;
  badge?: string;
  disabled?: boolean;
}

export const RadioCardGroup: React.FC<{
  name: string;
  value: string;
  onChange: (val: string) => void;
  options: RadioCardOption[];
  columns?: 1 | 2 | 3;
}> = ({ name, value, onChange, options, columns = 2 }) => {
  const gridCols = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-3',
  }[columns];

  return (
    <div role="radiogroup" aria-label={name} className={`grid gap-3 ${gridCols}`}>
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <label
            key={opt.value}
            className={`relative flex items-start gap-3 p-3.5 rounded-control border transition-colors duration-150 ${
              opt.disabled
                ? 'opacity-50 cursor-not-allowed bg-surface-muted border-line'
                : selected
                ? 'border-brand bg-brand-soft/60 cursor-pointer'
                : 'border-line bg-surface hover:border-line-strong cursor-pointer'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={selected}
              disabled={opt.disabled}
              onChange={() => !opt.disabled && onChange(opt.value)}
              className="mt-1 accent-[#0B6E4F] w-4 h-4 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">{opt.title}</span>
                {opt.badge && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface border border-line text-ink-secondary">
                    {opt.badge}
                  </span>
                )}
              </div>
              {opt.description && <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{opt.description}</p>}
            </div>
          </label>
        );
      })}
    </div>
  );
};

/* =========================================================
   5. 6-DIGIT OTP INPUT (Auto-advance, Paste, Backspace)
========================================================= */
export const OtpInput6: React.FC<{
  value: string;
  onChange: (val: string) => void;
  error?: string;
  disabled?: boolean;
}> = ({ value, onChange, error, disabled }) => {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  const handleDigitChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[idx] = '';
      onChange(next.join(''));
      return;
    }
    // Support pasting multiple digits
    const next = [...digits];
    for (let i = 0; i < clean.length && idx + i < 6; i++) {
      next[idx + i] = clean[i];
    }
    onChange(next.join(''));
    const nextFocus = Math.min(5, idx + clean.length);
    refs.current[nextFocus]?.focus();
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      refs.current[idx + 1]?.focus();
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 sm:gap-3" role="group" aria-label="Mã xác thực OTP 6 chữ số">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            spellCheck={false}
            maxLength={6}
            disabled={disabled}
            aria-label={`Chữ số OTP thứ ${idx + 1}`}
            value={digit}
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            className={`w-11 h-12 sm:w-12 sm:h-14 text-center text-lg font-semibold num-tabular rounded-control border bg-surface transition-colors duration-150 ${
              error
                ? 'border-state-danger text-state-danger bg-state-danger-bg/40'
                : digit
                ? 'border-brand text-ink'
                : 'border-line text-ink hover:border-line-strong'
            }`}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-state-danger">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};

/* =========================================================
   6. INLINE BANNER (Full border, NO one-sided border-l-4)
========================================================= */
export const InlineBanner: React.FC<{
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ tone = 'info', title, description, action, className = '' }) => {
  const styles = {
    info: 'bg-state-info-bg border-state-info-border text-state-info',
    success: 'bg-state-success-bg border-state-success-border text-state-success',
    warning: 'bg-state-warning-bg border-state-warning-border text-state-warning',
    danger: 'bg-state-danger-bg border-state-danger-border text-state-danger',
  }[tone];

  const Icon = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
  }[tone];

  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-control border ${styles} ${className}`}
    >
      <div className="flex items-start gap-3">
        <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-sm font-semibold">{title}</p>
          {description && <div className="text-xs opacity-90 text-ink leading-relaxed">{description}</div>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

/* =========================================================
   7. STAT CARD, STEPPER, TABS, TIMELINE, 15-MIN COUNTDOWN
========================================================= */
export const StatCard: React.FC<{
  label: string;
  value: string;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'brand' | 'warning' | 'danger';
}> = ({ label, value, subtext, icon, tone = 'default' }) => {
  const iconWrap = {
    default: 'bg-surface-muted text-ink-secondary',
    brand: 'bg-brand-soft text-brand',
    warning: 'bg-state-warning-bg text-state-warning',
    danger: 'bg-state-danger-bg text-state-danger',
  }[tone];

  return (
    <div className="card-surface p-5 flex items-start justify-between gap-3">
      <div className="space-y-1.5 min-w-0">
        <p className="text-xs font-medium text-ink-secondary">{label}</p>
        <p className="text-2xl font-bold text-ink num-tabular tracking-tight truncate">{value}</p>
        {subtext && <p className="text-xs text-ink-secondary">{subtext}</p>}
      </div>
      {icon && (
        <div className={`w-10 h-10 rounded-control flex items-center justify-center shrink-0 ${iconWrap}`}>
          {icon}
        </div>
      )}
    </div>
  );
};

export const Stepper: React.FC<{
  steps: string[];
  currentStep: number; // 1-based
}> = ({ steps, currentStep }) => {
  return (
    <nav aria-label="Tiến trình thực hiện" className="w-full">
      <ol className="flex items-center gap-2 sm:gap-4 overflow-x-auto pb-1">
        {steps.map((title, i) => {
          const stepNum = i + 1;
          const isDone = stepNum < currentStep;
          const isActive = stepNum === currentStep;
          return (
            <li key={title} className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <span
                  className={`w-7 h-7 rounded-full text-xs font-semibold num-tabular flex items-center justify-center border ${
                    isDone
                      ? 'bg-brand border-brand text-white'
                      : isActive
                      ? 'bg-brand-soft border-brand text-brand'
                      : 'bg-surface border-line text-ink-secondary'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : stepNum}
                </span>
                <span
                  className={`text-xs sm:text-sm font-medium ${
                    isActive ? 'text-ink font-semibold' : isDone ? 'text-ink' : 'text-ink-secondary'
                  }`}
                >
                  {title}
                </span>
              </div>
              {i < steps.length - 1 && <div className="w-6 sm:w-10 h-px bg-line" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export const Tabs: React.FC<{
  tabs: { id: string; label: string; count?: number }[];
  activeId: string;
  onChange: (id: string) => void;
}> = ({ tabs, activeId, onChange }) => {
  return (
    <div
      role="tablist"
      className="flex items-center gap-1 border-b border-line overflow-x-auto"
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer border-b-2 -mb-px ${
              active
                ? 'border-brand text-brand font-semibold'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`ml-2 px-1.5 py-0.5 text-[11px] rounded-full num-tabular ${
                  active ? 'bg-brand-soft text-brand' : 'bg-surface-muted text-ink-secondary'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export const Timeline: React.FC<{
  items: { time: string; title: string; subtitle?: string; tone?: 'brand' | 'warning' | 'danger' | 'neutral' }[];
}> = ({ items }) => {
  return (
    <ol className="relative border-l border-line ml-2.5 space-y-4">
      {items.map((item, idx) => {
        const dotColor = {
          brand: 'bg-brand border-brand-soft',
          warning: 'bg-state-warning border-state-warning-bg',
          danger: 'bg-state-danger border-state-danger-bg',
          neutral: 'bg-ink-secondary border-surface-muted',
        }[item.tone || (idx === items.length - 1 ? 'brand' : 'neutral')];

        return (
          <li key={`${item.time}-${idx}`} className="ml-5">
            <span
              className={`absolute -left-[6.5px] mt-1.5 w-3 h-3 rounded-full border-2 ${dotColor}`}
              aria-hidden="true"
            />
            <p className="text-xs text-ink-secondary num-tabular">{item.time}</p>
            <p className="text-sm font-medium text-ink mt-0.5">{item.title}</p>
            {item.subtitle && <p className="text-xs text-ink-secondary mt-0.5">{item.subtitle}</p>}
          </li>
        );
      })}
    </ol>
  );
};

export const HoldCountdown: React.FC<{
  initialSeconds?: number;
  expiresAt?: number;
  onExpire?: () => void;
  compact?: boolean;
}> = ({ initialSeconds = 895, expiresAt, onExpire, compact = false }) => {
  const [fallbackDeadline] = useState(() => Date.now() + initialSeconds * 1000);
  const deadline = expiresAt ?? fallbackDeadline;
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
  const expireCallback = useRef(onExpire);
  const notifiedDeadline = useRef<number>();

  useEffect(() => {
    expireCallback.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    let timer: number | undefined;
    function updateCountdown() {
      const remaining = Math.max(0, deadline - Date.now());
      setSecondsLeft(Math.ceil(remaining / 1000));
      if (remaining > 0) {
        timer = window.setTimeout(updateCountdown, remaining % 1000 || 1000);
      } else if (notifiedDeadline.current !== deadline) {
        notifiedDeadline.current = deadline;
        expireCallback.current?.();
      }
    }
    updateCountdown();
    return () => window.clearTimeout(timer);
  }, [deadline]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const isUrgent = secondsLeft <= 180;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold num-tabular border ${
          secondsLeft === 0
            ? 'bg-state-danger-bg text-state-danger border-state-danger-border'
            : isUrgent
            ? 'bg-state-orange-bg text-state-orange border-state-orange-border'
            : 'bg-state-warning-bg text-state-warning border-state-warning-border'
        }`}
      >
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{secondsLeft === 0 ? 'Đã hết hạn giữ' : `Giữ sân: ${mins}:${secs}`}</span>
      </span>
    );
  }

  return (
    <div
      className={`flex items-center justify-between gap-3 p-3.5 rounded-control border ${
        secondsLeft === 0
          ? 'bg-state-danger-bg border-state-danger-border text-state-danger'
          : isUrgent
          ? 'bg-state-orange-bg border-state-orange-border text-state-orange'
          : 'bg-state-warning-bg border-state-warning-border text-state-warning'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <Clock className="w-5 h-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-xs font-semibold">Thời gian giữ sân tạm thời (15 phút)</p>
          <p className="text-[11px] text-ink-secondary">
            {secondsLeft === 0
              ? 'Phiên giữ sân đã hết hạn, sân được mở lại cho người khác.'
              : 'Hoàn tất thanh toán trước khi hết giờ để nhận mã sân chính thức.'}
          </p>
        </div>
      </div>
      <span className="text-xl font-bold num-tabular tracking-tight shrink-0">
        {mins}:{secs}
      </span>
    </div>
  );
};
