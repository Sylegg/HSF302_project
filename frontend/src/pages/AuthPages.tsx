import React, { useEffect, useMemo, useState } from 'react';
import { useAccountSession } from '../context/foundationSessionContext';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Mail,
  Phone,
  RefreshCw,
  User,
} from 'lucide-react';
import './AuthPages.css';
import { useApp } from '../context/AppContext';
import { api, ApiError, apiMessage, type Account } from '../api/tv2';
import { LOGIN_ACCOUNTS } from '../data/loginAccounts';
import type { LoginAccount } from '../data/loginAccounts';
import {
  Button,
  InlineBanner,
  OtpInput6,
  PasswordInput,
  TextInput,
} from '../components/ui/Primitives';

type OtpChallengeView = {
  email: string;
  purpose: string;
  expiresAt?: string;
  resendCooldownSeconds: number;
};

type VerifyNavState = {
  coachActivation?: boolean;
  fromLogin?: boolean;
  deliveryError?: string;
  email?: string;
  purpose?: string;
  resendCooldownSeconds?: number;
  expiresAt?: string;
};

const OTP_COOLDOWN_SECONDS = 30;
const secondsUntil = (expiresAt?: string) => {
  if (!expiresAt) return 0;
  const timestamp = Date.parse(expiresAt);
  return Number.isFinite(timestamp) ? Math.max(0, Math.ceil((timestamp - Date.now()) / 1000)) : 0;
};

function toAppRole(role: Account['role']): 'Admin' | 'Staff' | 'Customer' | 'Coach' {
  if (role === 'coach') return 'Coach';
  if (role === 'admin') return 'Admin';
  if (role === 'staff') return 'Staff';
  return 'Customer';
}

function AccountShell({photo, children}: React.PropsWithChildren<{photo?: 'login' | 'register'}>) {
  return (
    <div className={photo ? 'account-layout account-photo' : 'account-layout'} data-photo={photo}>
      {photo && <img className="account-background" src={photo === 'login' ? '/court-login.webp' : '/court-register.jpg'} alt="" />}
      <header className="account-header">
        <Link to="/" className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight" translate="no">
          <img src="/logo.png" alt="" className="w-10 h-10 rounded-full bg-white p-1 object-contain" />
          CourtLine
        </Link>
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium hover:underline">
          <ArrowLeft size={16}/> Trang chủ
        </Link>
      </header>
      <section className={photo === 'register' ? 'account-panel account-register' : 'account-panel'}>
        {children}
      </section>
    </div>
  );
}

function AccountLayout({register = false, children}: React.PropsWithChildren<{register?: boolean}>) {
  const { state } = useLocation();
  return (
    <AccountShell photo={register ? 'register' : 'login'}>
      <nav aria-label="Tài khoản" className="account-switch">
        <Link to="/login" state={state} aria-current={!register ? 'page' : undefined}>Đăng nhập</Link>
        <Link to="/register" state={state} aria-current={register ? 'page' : undefined}>Đăng ký</Link>
      </nav>
      <div className="space-y-1">
        <h1 className="text-[28px] font-bold tracking-tight text-ink">
          {register ? 'Tạo tài khoản' : 'Chào mừng trở lại!'}
        </h1>
        <p className="text-sm text-ink-secondary">
          {register ? 'CourtLine sẽ gửi mã xác minh đến email của bạn.' : 'Đăng nhập bằng số điện thoại hoặc email.'}
        </p>
      </div>
      {children}
    </AccountShell>
  );
}

function AccountSuccess({title, message}: {title: string; message: string}) {
  const navigate = useNavigate();
  return (
    <div className="space-y-5 text-center">
      <CheckCircle2 className="mx-auto rounded-full bg-brand-soft p-3 text-brand" size={60} aria-hidden="true" />
      <div role="status" className="space-y-2">
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        <p className="text-sm text-ink-secondary">{message}</p>
      </div>
      <Button variant="primary" size="lg" fullWidth rightIcon={<ArrowRight size={18}/>} onClick={() => navigate('/login')}>
        Đăng nhập ngay
      </Button>
    </div>
  );
}

function OtpFields({value, onChange, error, remaining, countdown, submitting, resending, onResend}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  remaining: number | null;
  countdown: number;
  submitting: boolean;
  resending: boolean;
  onResend: () => void;
}) {
  return (
    <div className="account-otp space-y-2">
      <p className="text-sm font-medium text-ink">Mã OTP gồm 6 chữ số</p>
      <OtpInput6 value={value} onChange={onChange} error={error} disabled={submitting || resending}/>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs num-tabular">
        <span className={remaining === 0 ? 'text-state-danger' : 'text-ink-secondary'}>
          {remaining === null ? 'Chưa nhận được mã?' : remaining === 0 ? 'Mã đã hết hạn.'
            : `Còn hiệu lực ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`}
        </span>
        <button type="button" disabled={countdown > 0 || submitting || resending} onClick={onResend}
          className="inline-flex items-center gap-1.5 py-2 font-semibold text-brand disabled:text-ink-secondary disabled:cursor-not-allowed">
          <RefreshCw size={14} aria-hidden="true"/>
          {resending ? 'Đang gửi…' : countdown > 0 ? `Gửi lại sau ${countdown}s` : 'Gửi lại mã'}
        </button>
      </div>
    </div>
  );
}

/* =========================================================
1. ĐĂNG NHẬP (/login)
========================================================= */
export const LoginPage: React.FC = () => {
  const { setRole, addToast } = useApp();
  const accountSession = useAccountSession();
  const navigate = useNavigate();
  const navigationState = useLocation().state as
    | { registrationTournamentId?: unknown; bookingReturnTo?: unknown }
    | null;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const performLogin = async (loginIdentifier: string, loginPassword: string) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const account = accountSession
        ? await accountSession.login(loginIdentifier, loginPassword)
        : await api<Account>('/auth/login', 'POST', { identifier: loginIdentifier, password: loginPassword });
      const nextRole = toAppRole(account.role);
      setRole(nextRole);
      addToast('Đăng nhập thành công', 'success');
      const tournamentId = navigationState?.registrationTournamentId;
      const bookingReturnTo = navigationState?.bookingReturnTo;
      if (nextRole === 'Customer' && typeof tournamentId === 'string') {
        navigate(`/tournaments/${encodeURIComponent(tournamentId)}`, { replace: true });
      } else if (nextRole === 'Customer' && typeof bookingReturnTo === 'string'
          && /^\/(bookings|recurring)\/new(?:\?|$)/.test(bookingReturnTo)) {
        navigate(bookingReturnTo, { replace: true });
      } else {
        navigate(nextRole === 'Coach' ? '/coach' : nextRole === 'Admin' || nextRole === 'Staff' ? '/ops/dashboard' : '/', {
          replace: true,
        });
      }
    } catch (error) {
      const problem = error instanceof ApiError ? error.problem : undefined;
      if (problem?.code === 'ACCOUNT_PENDING_VERIFICATION' && problem.email) {
        navigate('/register/verify', {
          replace: true,
          state: {
            fromLogin: true, email: problem.email, purpose: 'registration',
            coachActivation: problem.coachActivation,
            expiresAt: problem.expiresAt, resendCooldownSeconds: problem.resendCooldownSeconds ?? 0,
            deliveryError: problem.deliveryError,
          } satisfies VerifyNavState,
        });
        return;
      }
      setSubmitError(apiMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = identifier.trim();
    const normalized = trimmed.includes('@') ? trimmed.toLowerCase() : trimmed.replace(/\s+/g, '');
    const errs: { identifier?: string; password?: string } = {};
    if (normalized.length < 3) errs.identifier = 'Vui lòng nhập số điện thoại hoặc email đã đăng ký.';
    if (password.trim().length === 0) errs.password = 'Vui lòng nhập mật khẩu.';
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      e.currentTarget.querySelector<HTMLInputElement>(errs.identifier ? '[name="identifier"]' : '[name="password"]')?.focus();
      return;
    }

    await performLogin(normalized, password);
  };

  const quickLogin = (account: LoginAccount) => {
    setIdentifier(account.backendIdentifier);
    setPassword(account.password);
    setFieldErrors({});
    void performLogin(account.backendIdentifier, account.password);
  };

  return (
      <AccountLayout>
        {submitError && <InlineBanner tone="danger" title="Không thể đăng nhập" description={submitError} />}

        <form onSubmit={handleLogin} noValidate className="space-y-4">
          <TextInput
              label="Số điện thoại hoặc email"
              type="text"
              name="identifier"
              autoComplete="username"
              spellCheck={false}
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Nhập số điện thoại hoặc email"
              leftIcon={<Phone className="w-4 h-4" />}
              error={fieldErrors.identifier}
          />

          <PasswordInput
              label="Mật khẩu"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              error={fieldErrors.password}
              rightSlot={
                <Link to="/forgot-password" className="text-xs font-semibold text-brand hover:underline">
                  Quên mật khẩu?
                </Link>
              }
          />

          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting} rightIcon={<ArrowRight size={18}/>}>
            Đăng nhập
          </Button>
        </form>

        {import.meta.env.DEV && (
          <details className="border-t border-line pt-4">
            <summary className="cursor-pointer text-sm font-medium text-ink-secondary hover:text-brand">Đăng nhập nhanh bằng tài khoản mẫu</summary>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {LOGIN_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => quickLogin(account)}
                  className="text-center py-3 px-1 rounded-xl bg-canvas border border-line hover:border-brand hover:bg-brand-soft transition-colors duration-150 cursor-pointer disabled:opacity-60"
                >
                  <span className="block text-sm font-bold text-ink">{account.label}</span>
                  <span className="sr-only">{account.description}</span>
                  <span className="block text-[11px] text-ink-secondary mt-1 num-tabular">
                    {account.backendIdentifier}
                  </span>
                </button>
              ))}
            </div>
          </details>
        )}
      </AccountLayout>
  );
};

/* =========================================================
2. ĐĂNG KÝ (/register)
========================================================= */
export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pwStrength = useMemo(() => {
    if (!password) return { score: 0, label: 'Chưa nhập mật khẩu', color: 'bg-line' };
    let s = 0;
    if (password.length >= 8) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/\d/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;

    if (s <= 1) return { score: 1, label: 'Yếu — thêm chữ hoa và chữ số', color: 'bg-state-danger' };
    if (s === 2) return { score: 2, label: 'Trung bình — nên thêm ký tự đặc biệt', color: 'bg-state-warning' };
    if (s === 3) return { score: 3, label: 'Khá mạnh', color: 'bg-state-info' };
    return { score: 4, label: 'Rất mạnh — đạt chuẩn bảo mật', color: 'bg-state-success' };
  }, [password]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    const normalizedPhone = phone.replace(/\s+/g, '');
    const normalizedEmail = email.trim().toLowerCase();
    const nextErr: Record<string, string> = {};

    const normalizedName = name.trim();
    if (normalizedName.length < 2 || normalizedName.length > 100) {
      nextErr.name = 'Họ và tên phải dài từ 2 đến 100 ký tự.';
    }
    if (!/^(?:0\d{9}|\+[1-9]\d{1,14})$/.test(normalizedPhone)) {
      nextErr.phone = 'Nhập SĐT Việt Nam 10 số hoặc số E.164 hợp lệ.';
    }
    if (normalizedEmail.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      nextErr.email = 'Email bắt buộc, đúng định dạng và tối đa 150 ký tự.';
    }
    if (password.length < 8 || password.length > 72 || !password.trim()
        || !/\p{L}/u.test(password) || !/\d/.test(password)) {
      nextErr.password = 'Mật khẩu phải dài 8–72 ký tự và có ít nhất một chữ cái cùng một chữ số.';
    }
    if (confirmPw !== password) nextErr.confirmPw = 'Mật khẩu nhập lại không khớp.';
    if (!agreed) nextErr.agreed = 'Bạn cần đồng ý với điều khoản đặt sân và chính sách hủy.';

    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) {
      const form = e.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus());
      return;
    }

    setSubmitting(true);
    try {
      const challenge = await api<OtpChallengeView>('/auth/register', 'POST', {
        name: normalizedName,
        phone: normalizedPhone,
        email: normalizedEmail,
        password,
      });
      addToast('Đã gửi mã xác minh OTP gồm 6 chữ số', 'info', `Kiểm tra hộp thư ${challenge.email}`);
      navigate(`/register/verify?email=${encodeURIComponent(challenge.email)}`, {
        state: {
          email: challenge.email,
          purpose: challenge.purpose,
          resendCooldownSeconds: challenge.resendCooldownSeconds,
          expiresAt: challenge.expiresAt,
        } satisfies VerifyNavState,
      });
    } catch (error) {
      setSubmitError(apiMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
      <AccountLayout register>
        {submitError && (
            <InlineBanner
                tone="danger"
                title="Đăng ký không thành công"
                description={submitError}
            />
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <TextInput
              label="Họ và tên"
              name="fullName"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nguyễn Văn An"
              leftIcon={<User className="w-4 h-4" />}
              error={errors.name}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <TextInput
                label="Số điện thoại"
                type="tel"
                leftIcon={<Phone size={16}/>}
                name="phone"
                autoComplete="tel"
                spellCheck={false}
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0908 112 233"
                error={errors.phone}
            />
            <TextInput
                label="Email nhận mã OTP"
                type="email"
                name="email"
                autoComplete="email"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="an@example.com"
                leftIcon={<Mail size={16}/>}
                error={errors.email}
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <PasswordInput
                label="Mật khẩu"
                name="newPassword"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Từ 8 đến 72 ký tự"
                error={errors.password}
            />
            <PasswordInput
                label="Nhập lại mật khẩu"
                name="confirmPassword"
                autoComplete="new-password"
                required
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                error={errors.confirmPw}
            />
          </div>
          <div className="space-y-2">
            {password && (
              <div className="grid grid-cols-4 gap-1.5 h-1" aria-hidden="true">
                {[1, 2, 3, 4].map(bar => (
                  <div key={bar} className={`rounded-full ${pwStrength.score >= bar ? pwStrength.color : 'bg-line'}`} />
                ))}
              </div>
            )}
            <p className="text-xs text-ink-secondary" aria-live="polite">
              Mật khẩu cần 8–72 ký tự, có cả chữ và số.
              {password && <span className="block mt-1">Độ mạnh: {pwStrength.label}</span>}
            </p>
          </div>

          <div className="space-y-1">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                  type="checkbox"
                  checked={agreed}
                  aria-invalid={Boolean(errors.agreed)}
                  aria-describedby={errors.agreed ? 'terms-error' : undefined}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#0B6E4F] rounded"
              />
              <span className="text-xs text-ink-secondary leading-relaxed">
              Tôi đồng ý với Quy định vận hành sân, Chính sách giữ sân 15 phút và Điều khoản hoàn hủy của CourtLine.
            </span>
            </label>
            {errors.agreed && <p id="terms-error" className="text-xs text-state-danger font-medium">{errors.agreed}</p>}
          </div>

          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting} rightIcon={<ArrowRight size={18}/>}>
            Tiếp tục xác minh OTP
          </Button>
        </form>
      </AccountLayout>
  );
};

/* =========================================================
3. XÁC MINH OTP (/register/verify)
========================================================= */
export const VerifyOtpPage: React.FC = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { addToast } = useApp();

  const navState = (location.state ?? {}) as VerifyNavState;
  const [deliveryError, setDeliveryError] = useState(navState.deliveryError);
  const coachActivation = navState.coachActivation === true;
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [email, setEmail] = useState(navState.email ?? searchParams.get('email') ?? '');
  const [purpose, setPurpose] = useState(navState.purpose ?? 'registration');
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(navState.resendCooldownSeconds ?? OTP_COOLDOWN_SECONDS);
  const [otpExpiresAt, setOtpExpiresAt] = useState(navState.expiresAt);
  const [otpRemaining, setOtpRemaining] = useState<number | null>(() =>
    navState.expiresAt ? secondsUntil(navState.expiresAt) : null
  );
  const [otpError, setOtpError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (countdown <= 0 || verified) return;
    const t = window.setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [countdown, verified]);

  useEffect(() => {
    if (otpRemaining === null || otpRemaining <= 0 || verified) return;
    const t = window.setInterval(() => setOtpRemaining(secondsUntil(otpExpiresAt)), 1000);
    return () => window.clearInterval(t);
  }, [otpExpiresAt, otpRemaining, verified]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 150) {
      setOtpError('Vui lòng nhập email đã đăng ký.');
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      setOtpError('Vui lòng nhập đủ 6 chữ số OTP.');
      return;
    }
    if (otpRemaining !== null && otpRemaining <= 0) {
      setOtpError('Mã OTP đã hết hạn. Gửi mã mới để tiếp tục.');
      return;
    }

    setSubmitting(true);
    setOtpError(undefined);
    try {
      if (coachActivation && newPassword !== confirmation) {
        setOtpError('Hai mật khẩu chưa khớp.');
        return;
      }
      await api(coachActivation ? '/auth/coach-activation/confirm' : '/auth/register/verify', 'POST',
        { email: normalizedEmail, otp, ...(coachActivation ? { newPassword } : {}) });
      setNewPassword('');
      setConfirmation('');
      setOtp('');
      setVerified(true);
      addToast('Xác minh tài khoản thành công', 'success');
    } catch (error) {
      setOtpError(apiMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const normalizedEmail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setOtpError('Vui lòng nhập email để gửi lại mã OTP.');
      return;
    }

    setResending(true);
    setOtpError(undefined);
    try {
      const challenge = coachActivation
        ? await api<OtpChallengeView>('/auth/coach-activation/resend', 'POST')
        : await api<OtpChallengeView>('/auth/otp/resend', 'POST', { email: normalizedEmail, purpose });
      setOtp('');
      setPurpose(challenge.purpose);
      setDeliveryError(undefined);
      setOtpExpiresAt(challenge.expiresAt);
      setOtpRemaining(challenge.expiresAt ? secondsUntil(challenge.expiresAt) : null);
      setCountdown(challenge.resendCooldownSeconds || OTP_COOLDOWN_SECONDS);
      addToast('Đã gửi mã OTP mới vào email của bạn', 'info');
    } catch (error) {
      setOtpError(apiMessage(error));
    } finally {
      setResending(false);
    }
  };

  const knownEmail = navState.email || searchParams.get('email');
  return (
    <AccountShell>
      {verified ? (
        <AccountSuccess title="Xác minh thành công" message={coachActivation ? 'Đã đặt mật khẩu mới. Hãy đăng nhập lại bằng mật khẩu này.' : 'Tài khoản của bạn đã được kích hoạt.'}/>
      ) : (
        <>
          <Link to={navState.fromLogin ? '/login' : '/register'} className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
            <ArrowLeft size={16}/> {navState.fromLogin ? 'Quay lại đăng nhập' : 'Quay lại đăng ký'}
          </Link>
          <div className="space-y-2">
            <h1 className="text-[28px] font-bold tracking-tight">{coachActivation ? 'Xác minh và đặt mật khẩu mới' : navState.fromLogin ? 'Tài khoản chưa xác minh' : 'Xác thực email'}</h1>
            {deliveryError && <div role="alert"><InlineBanner tone="danger" title={deliveryError}/></div>}
            <p className="text-sm text-ink-secondary">
              {deliveryError ? <>Chưa gửi được mã mới đến <strong className="break-all text-ink">{email}</strong>. Nếu còn mã hợp lệ, bạn có thể nhập bên dưới.</>
                : knownEmail ? <>Nhập mã đã gửi đến <strong className="break-all text-ink">{email}</strong>.</>
                : 'Nhập email đăng ký và mã OTP bạn đã nhận.'}
            </p>
          </div>
          <form onSubmit={handleVerify} className="space-y-5">
            {!knownEmail && (
              <TextInput label="Email đã đăng ký" type="email" autoComplete="email" required value={email}
                onChange={event => setEmail(event.target.value)} placeholder="an@example.com" leftIcon={<Mail size={16}/>}/>
            )}
            <OtpFields value={otp} onChange={setOtp} error={otpError} remaining={otpRemaining}
              countdown={countdown} submitting={submitting} resending={resending} onResend={handleResend}/>
            {coachActivation && <>
              <PasswordInput label="Mật khẩu mới" autoComplete="new-password" required minLength={8} maxLength={72}
                value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="8–72 ký tự, có chữ và số"/>
              <PasswordInput label="Nhập lại mật khẩu mới" autoComplete="new-password" required maxLength={72}
                value={confirmation} onChange={e => setConfirmation(e.target.value)} placeholder="Xác nhận mật khẩu"/>
            </>}
            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}
              disabled={resending || submitting || otpRemaining === 0} rightIcon={<ArrowRight size={18}/>}>
              {coachActivation ? 'Xác minh và lưu mật khẩu' : 'Xác nhận mã OTP'}
            </Button>
          </form>
        </>
      )}
    </AccountShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { addToast } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState('');
  const [purpose, setPurpose] = useState('PASSWORD_RESET');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [otpExpiresAt, setOtpExpiresAt] = useState<string>();
  const [otpRemaining, setOtpRemaining] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (countdown <= 0 || step !== 2) return;
    const t = window.setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [countdown, step]);

  useEffect(() => {
    if (otpRemaining === null || otpRemaining <= 0 || step !== 2) return;
    const t = window.setInterval(() => setOtpRemaining(secondsUntil(otpExpiresAt)), 1000);
    return () => window.clearInterval(t);
  }, [otpExpiresAt, otpRemaining, step]);

  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setErr('Email bắt buộc, đúng định dạng và tối đa 150 ký tự.');
      return;
    }

    setSubmitting(true);
    setErr('');
    try {
      const challenge = await api<OtpChallengeView>('/auth/password-reset/request', 'POST', {
        email: normalizedEmail,
      });
      setEmail(challenge.email);
      setOtp('');
      setPurpose(challenge.purpose);
      setOtpExpiresAt(challenge.expiresAt);
      setOtpRemaining(challenge.expiresAt ? secondsUntil(challenge.expiresAt) : null);
      setCountdown(challenge.resendCooldownSeconds || OTP_COOLDOWN_SECONDS);
      setStep(2);
      addToast('Đã gửi mã khôi phục gồm 6 chữ số', 'info');
    } catch (error) {
      setErr(apiMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setErr('Vui lòng nhập đủ 6 chữ số OTP.');
      return;
    }
    if (otpRemaining !== null && otpRemaining <= 0) {
      setErr('Mã OTP đã hết hạn. Gửi mã mới để tiếp tục.');
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 72 || !newPassword.trim()
        || !/\p{L}/u.test(newPassword) || !/\d/.test(newPassword)) {
      setErr('Mật khẩu phải dài 8–72 ký tự và có ít nhất một chữ cái cùng một chữ số.');
      return;
    }
    if (confirmNewPassword !== newPassword) {
      setErr('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    setErr('');
    try {
      await api('/auth/password-reset/confirm', 'POST', {
        email: email.trim(),
        otp,
        newPassword,
      });
      setStep(3);
      addToast('Đặt lại mật khẩu thành công', 'success');
    } catch (error) {
      setErr(apiMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setErr('');
    try {
      const challenge = await api<OtpChallengeView>('/auth/otp/resend', 'POST', {
        email: email.trim(),
        purpose,
      });
      setOtp('');
      setPurpose(challenge.purpose);
      setOtpExpiresAt(challenge.expiresAt);
      setOtpRemaining(challenge.expiresAt ? secondsUntil(challenge.expiresAt) : null);
      setCountdown(challenge.resendCooldownSeconds || OTP_COOLDOWN_SECONDS);
      addToast('Đã gửi lại mã OTP khôi phục', 'info');
    } catch (error) {
      setErr(apiMessage(error));
    } finally {
      setResending(false);
    }
  };

  return (
    <AccountShell>
      {step === 3 ? (
        <AccountSuccess title="Đã cập nhật mật khẩu" message="Bạn có thể đăng nhập bằng mật khẩu mới."/>
      ) : (
        <>
          {step === 1 ? (
            <Link to="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
              <ArrowLeft size={16}/> Quay lại đăng nhập
            </Link>
          ) : (
            <button type="button" disabled={submitting || resending}
              className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"
              onClick={() => {
                setErr('');
                setOtp('');
                setNewPassword('');
                setConfirmNewPassword('');
                setStep(1);
              }}>
              <ArrowLeft size={16}/> Đổi email
            </button>
          )}
          <div className="space-y-2">
            <h1 className="text-[28px] font-bold tracking-tight">{step === 1 ? 'Quên mật khẩu?' : 'Đặt lại mật khẩu'}</h1>
            <p className="text-sm text-ink-secondary">
              {step === 1 ? 'Nhập email đã đăng ký để nhận mã khôi phục mật khẩu.'
                : <>Nhập mã đã gửi đến <strong className="break-all text-ink">{email}</strong> và tạo mật khẩu mới.</>}
            </p>
          </div>
          {step === 1 ? (
            <form onSubmit={handleStep1} className="space-y-5">
              <TextInput label="Email đã đăng ký" type="email" required autoComplete="email"
                value={email} onChange={event => setEmail(event.target.value)} placeholder="an@example.com"
                leftIcon={<Mail size={16}/>} error={err || undefined}/>
              <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting} rightIcon={<ArrowRight size={18}/>}>
                Gửi mã OTP
              </Button>
            </form>
          ) : (
            <form onSubmit={handleStep2} className="space-y-4">
              <OtpFields value={otp} onChange={setOtp} remaining={otpRemaining} countdown={countdown}
                submitting={submitting} resending={resending} onResend={handleResend}/>
              <PasswordInput label="Mật khẩu mới" autoComplete="new-password" required value={newPassword}
                onChange={event => setNewPassword(event.target.value)} placeholder="8–72 ký tự, gồm chữ và số"/>
              <PasswordInput label="Nhập lại mật khẩu mới" autoComplete="new-password" required value={confirmNewPassword}
                onChange={event => setConfirmNewPassword(event.target.value)} placeholder="Nhập lại mật khẩu mới"/>
              {err && <p role="alert" className="text-sm text-state-danger">{err}</p>}
              <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}
                disabled={submitting || resending || otpRemaining === 0} rightIcon={<ArrowRight size={18}/>}>
                Lưu mật khẩu mới
              </Button>
            </form>
          )}
        </>
      )}
    </AccountShell>
  );
};
