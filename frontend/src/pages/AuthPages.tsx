import React, { useEffect, useMemo, useState } from 'react';
import { useAccountSession } from '../context/foundationSessionContext';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, apiMessage, type Account } from '../api/tv2';
import { LOGIN_ACCOUNTS } from '../data/loginAccounts';
import type { LoginAccount } from '../data/loginAccounts';
import {
  Button,
  InlineBanner,
  OtpInput6,
  PasswordInput,
  Stepper,
  TextInput,
} from '../components/ui/Primitives';

type OtpChallengeView = {
  email: string;
  purpose: string;
  expiresAt?: string;
  resendCooldownSeconds: number;
};

type VerifyNavState = {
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

/* Shared Left Architectural Court Illustration Column for 2-Column Auth */
const AuthBrandColumn: React.FC<{ headline: string; subcopy: string }> = ({ headline, subcopy }) => (
    <div className="hidden lg:flex lg:w-[46%] bg-[#073B2A] text-white p-10 xl:p-14 flex-col justify-between relative overflow-hidden">
      <div className="relative z-10 flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2.5" translate="no">
        <img
          src="/logo.png"
          alt="CourtLine"
          className="h-16 w-auto object-contain shrink-0"
        />
          <span className="text-lg font-bold tracking-tight">CourtLine</span>
        </Link>
        <Link to="/" className="text-xs text-white/80 hover:text-white inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Về trang chủ
        </Link>
      </div>

      <div className="relative z-10 my-auto py-8 space-y-6">
        <svg
            viewBox="0 0 460 220"
            className="w-full max-w-md rounded-card border border-white/15 bg-[#094A35] p-3"
            aria-hidden="true"
        >
          <rect x="20" y="20" width="420" height="180" fill="#0B6E4F" stroke="#FFFFFF" strokeWidth="2.5" />
          <rect x="165" y="21.5" width="130" height="177" fill="rgba(7,59,42,0.5)" />
          <line x1="165" y1="20" x2="165" y2="200" stroke="#FFFFFF" strokeWidth="2" />
          <line x1="295" y1="20" x2="295" y2="200" stroke="#FFFFFF" strokeWidth="2" />
          <line x1="20" y1="110" x2="165" y2="110" stroke="#FFFFFF" strokeWidth="2" />
          <line x1="295" y1="110" x2="440" y2="110" stroke="#FFFFFF" strokeWidth="2" />
          <line x1="230" y1="10" x2="230" y2="210" stroke="#C6F432" strokeWidth="3" strokeDasharray="5 4" />
          <circle cx="340" cy="72" r="7" fill="#C6F432" />
        </svg>

        <div className="space-y-3 max-w-md">
          <h2 className="text-2xl xl:text-3xl font-bold leading-snug">{headline}</h2>
          <p className="text-sm text-white/80 leading-relaxed">{subcopy}</p>
        </div>
      </div>

      <div className="relative z-10 grid grid-cols-3 gap-4 pt-6 border-t border-white/15 text-xs num-tabular">
        <div>
          <p className="text-lime-ball font-bold text-base">15 sân</p>
          <p className="text-white/75">Quận 1 · Thủ Đức · Bình Thạnh</p>
        </div>
        <div>
          <p className="text-lime-ball font-bold text-base">30 phút</p>
          <p className="text-white/75">Đơn vị khung đặt linh hoạt</p>
        </div>
        <div>
          <p className="text-lime-ball font-bold text-base">15 phút</p>
          <p className="text-white/75">Giữ sân an toàn khi thanh toán</p>
        </div>
      </div>
    </div>
);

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
      setSubmitError(apiMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = identifier.trim();
    const normalized = trimmed.includes('@') ? trimmed.toLowerCase() : trimmed.replace(/\s+/g, '');
    const errs: { identifier?: string; password?: string } = {};
    if (normalized.length < 3) errs.identifier = 'Vui lòng nhập số điện thoại hoặc email đã đăng ký.';
    if (password.trim().length === 0) errs.password = 'Vui lòng nhập mật khẩu.';
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    await performLogin(normalized, password);
  };

  const quickLogin = (account: LoginAccount) => {
    setIdentifier(account.backendIdentifier);
    setPassword(account.password);
    setFieldErrors({});
    void performLogin(account.backendIdentifier, account.password);
  };

  return (
      <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
        <AuthBrandColumn
            headline="Quản lý lịch đặt sân, điểm thưởng và giải đấu trong một tài khoản."
            subcopy="Theo dõi tức thì mã sân được phân bổ, lịch cố định hàng tuần và đổi điểm lấy voucher ưu đãi cho ca chơi tiếp theo."
        />

        <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md space-y-6">
            <div className="flex items-center justify-between lg:hidden pb-2">
              <Link to="/" className="text-sm font-semibold text-brand inline-flex items-center gap-1.5">
                <ArrowLeft className="w-4 h-4" /> Về trang chủ CourtLine
              </Link>
            </div>

            <div>
              <h1 className="text-2xl sm:text-[28px] font-bold text-ink">Đăng nhập tài khoản</h1>
              <p className="text-sm text-ink-secondary mt-1">
                Nhập số điện thoại hoặc email đã đăng ký để đặt sân hoặc truy cập hệ thống vận hành.
              </p>
            </div>

            {submitError && <InlineBanner tone="danger" title="Không thể đăng nhập" description={submitError} />}

            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <TextInput
                  label="Số điện thoại hoặc Email"
                  type="text"
                  name="identifier"
                  autoComplete="username"
                  spellCheck={false}
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="09xx xxx xxx hoặc email…"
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
                  placeholder="Nhập mật khẩu của bạn…"
                  error={fieldErrors.password}
                  rightSlot={
                    <Link to="/forgot-password" className="text-xs font-semibold text-brand hover:underline">
                      Quên mật khẩu?
                    </Link>
                  }
              />

              <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
                Đăng nhập
              </Button>
            </form>

            <p className="text-center text-sm text-ink-secondary pt-2">
              Chưa có tài khoản hội viên?{' '}
              <Link to="/register" className="font-semibold text-brand hover:underline">
                Đăng ký miễn phí
              </Link>
            </p>
            {import.meta.env.DEV && (
              <div className="pt-4 border-t border-line space-y-2.5">
                <p className="text-xs font-semibold text-ink-secondary">Chọn nhanh tài khoản</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {LOGIN_ACCOUNTS.map((account) => (
                    <button
                      key={account.email}
                      type="button"
                      disabled={submitting}
                      onClick={() => quickLogin(account)}
                      className="text-left p-3 rounded-control bg-canvas border border-line hover:border-brand hover:bg-brand-soft transition-colors duration-150 cursor-pointer disabled:opacity-60"
                    >
                      <span className="block text-sm font-bold text-ink">{account.label}</span>
                      <span className="block text-[11px] text-ink-secondary">{account.description}</span>
                      <span className="block text-[11px] text-brand font-semibold mt-1.5 break-all">
                        {account.backendIdentifier}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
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

  const handleSubmit = async (e: React.FormEvent) => {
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
    if (Object.keys(nextErr).length > 0) return;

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
      <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
        <AuthBrandColumn
            headline="Tạo tài khoản hội viên CourtLine chỉ trong 1 phút."
            subcopy="Tích lũy 1 điểm thưởng cho mỗi 10.000 đ chi tiêu hợp lệ, ưu tiên đăng ký các giải đấu Đôi miễn phí tại chi nhánh."
        />

        <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md space-y-5">
            <div>
              <h1 className="text-2xl sm:text-[28px] font-bold text-ink">Đăng ký tài khoản mới</h1>
              <p className="text-sm text-ink-secondary mt-1">
                Điền thông tin cá nhân để nhận mã xác thực OTP qua email.
              </p>
            </div>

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
                  placeholder="Nguyễn Văn An…"
                  leftIcon={<User className="w-4 h-4" />}
                  error={errors.name}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <TextInput
                    label="Số điện thoại"
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    spellCheck={false}
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0908 112 233…"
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
                    placeholder="an.nguyen@courtline.example…"
                    hint="Dùng để nhận mã OTP xác minh tài khoản"
                    error={errors.email}
                />
              </div>

              <div className="space-y-2">
                <PasswordInput
                    label="Mật khẩu"
                    name="newPassword"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 8 ký tự…"
                    error={errors.password}
                />
                <div className="space-y-1">
                  <div className="grid grid-cols-4 gap-1.5 h-1.5">
                    {[1, 2, 3, 4].map((bar) => (
                        <div
                            key={bar}
                            className={`rounded-full transition-colors duration-150 ${
                                pwStrength.score >= bar ? pwStrength.color : 'bg-line'
                            }`}
                        />
                    ))}
                  </div>
                  <p className="text-[11px] text-ink-secondary">
                    Mật khẩu 8–72 ký tự, có chữ và số. Độ mạnh: {pwStrength.label}
                  </p>
                </div>
              </div>

              <PasswordInput
                  label="Nhập lại mật khẩu"
                  name="confirmPassword"
                  autoComplete="new-password"
                  required
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Nhập lại khớp mật khẩu trên…"
                  error={errors.confirmPw}
              />

              <div className="space-y-1">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-[#0B6E4F] rounded"
                  />
                  <span className="text-xs text-ink-secondary leading-relaxed">
                  Tôi đồng ý với Quy định vận hành sân, Chính sách giữ sân 15 phút và Điều khoản hoàn hủy của CourtLine.
                </span>
                </label>
                {errors.agreed && <p className="text-xs text-state-danger font-medium">{errors.agreed}</p>}
              </div>

              <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
                Tiếp tục xác minh OTP
              </Button>
            </form>

            <p className="text-center text-sm text-ink-secondary">
              Đã có tài khoản?{' '}
              <Link to="/login" className="font-semibold text-brand hover:underline">
                Đăng nhập ngay
              </Link>
            </p>
          </div>
        </div>
      </div>
  );
};

/* =========================================================
3. XÁC MINH OTP (/register/verify)
========================================================= */
export const VerifyOtpPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { addToast } = useApp();

  const navState = (location.state ?? {}) as VerifyNavState;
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
      await api('/auth/register/verify', 'POST', {
        email: normalizedEmail,
        otp,
      });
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
      const challenge = await api<OtpChallengeView>('/auth/otp/resend', 'POST', {
        email: normalizedEmail,
        purpose,
      });
      setPurpose(challenge.purpose);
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

  return (
      <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
        <AuthBrandColumn
            headline="Xác thực bảo mật hai lớp qua mã OTP 6 chữ số."
            subcopy="Đảm bảo mỗi tài khoản gắn với thông tin liên hệ thực để bảo vệ quyền lợi giữ sân và hoàn tiền chính xác."
        />

        <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md space-y-6">
            {verified ? (
                <div className="card-surface p-8 text-center space-y-4">
                  <div className="w-14 h-14 rounded-full bg-state-success-bg text-state-success mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                  </div>
                  <h1 className="text-2xl font-bold text-ink">Xác minh tài khoản thành công</h1>
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    Tài khoản hội viên của bạn đã được kích hoạt. Bạn có thể đăng nhập ngay để đặt sân và tích điểm thưởng.
                  </p>
                  <Button variant="primary" size="lg" fullWidth onClick={() => navigate('/login')}>
                    Vào trang Đăng nhập
                  </Button>
                </div>
            ) : (
                <>
                  <div>
                    <Link to="/register" className="text-xs font-semibold text-brand inline-flex items-center gap-1 mb-3">
                      <ArrowLeft className="w-3.5 h-3.5" /> Quay lại chỉnh sửa email
                    </Link>
                    <h1 className="text-2xl sm:text-[28px] font-bold text-ink">Nhập mã xác minh OTP</h1>
                    <p className="text-sm text-ink-secondary mt-1">
                      Chúng tôi vừa gửi mã gồm 6 chữ số đến hộp thư{' '}
                      <span className="font-medium text-ink">{email || 'của bạn'}</span>.
                    </p>
                  </div>

                  <form onSubmit={handleVerify} className="space-y-5">
                    {!navState.email && !searchParams.get('email') && (
                        <TextInput
                            label="Email đã đăng ký"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="an.nguyen@courtline.example…"
                            leftIcon={<Mail className="w-4 h-4" />}
                        />
                    )}

                    <OtpInput6 value={otp} onChange={setOtp} error={otpError} />

                    <div className="flex items-center justify-between text-xs num-tabular">
                  <span className="text-ink-secondary">
                    {countdown > 0 ? `Có thể gửi lại mã sau ${countdown} giây` : 'Chưa nhận được mã?'}
                  </span>
                      <button
                          type="button"
                          disabled={countdown > 0 || resending}
                          onClick={handleResend}
                          className="font-semibold text-brand disabled:text-ink-muted cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> {resending ? 'Đang gửi…' : 'Gửi lại mã'}
                      </button>
                    </div>
                    <p className={otpRemaining === 0 ? 'text-xs text-state-danger' : 'text-xs text-ink-secondary'}>
                      {otpRemaining === null
                        ? 'Máy chủ sẽ kiểm tra thời hạn mã; nếu mã hết hạn, vui lòng gửi mã mới.'
                        : otpRemaining > 0
                          ? `Mã OTP còn hiệu lực ${otpRemaining} giây.`
                          : 'Mã OTP đã hết hạn; vui lòng gửi mã mới.'}
                    </p>

                    <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}
                      disabled={submitting || otpRemaining === 0}>
                      Xác nhận mã OTP
                    </Button>
                  </form>
                </>
            )}
          </div>
        </div>
      </div>
  );
};

/* =========================================================
4. KHÔI PHỤC MẬT KHẨU (/forgot-password) — Stepper 3 bước
========================================================= */
export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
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
      <div className="min-h-screen flex flex-col lg:flex-row bg-surface">
        <AuthBrandColumn
            headline="Khôi phục quyền truy cập tài khoản an toàn trong 3 bước."
            subcopy="Mọi Booking sắp tới và số dư điểm thưởng của bạn được giữ nguyên sau khi cập nhật mật khẩu mới."
        />

        <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md space-y-6">
            <Link to="/login" className="text-xs font-semibold text-brand inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Đăng nhập
            </Link>

            <div>
              <h1 className="text-2xl sm:text-[28px] font-bold text-ink">Khôi phục mật khẩu</h1>
              <p className="text-sm text-ink-secondary mt-1">Làm theo trình tự 3 bước để thiết lập mật khẩu mới.</p>
            </div>

            <Stepper
                steps={['Nhập Email', 'Xác thực OTP', 'Hoàn tất']}
                currentStep={step}
            />

            {step === 1 && (
                <form onSubmit={handleStep1} className="space-y-4 pt-2">
                  <TextInput
                      label="Email tài khoản"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="an.nguyen@courtline.example…"
                      leftIcon={<Mail className="w-4 h-4" />}
                      error={err || undefined}
                  />
                  <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
                    Nhận mã xác thực OTP
                  </Button>
                </form>
            )}

            {step === 2 && (
                <form onSubmit={handleStep2} className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-ink">Mã xác thực OTP 6 chữ số</span>
                    <OtpInput6 value={otp} onChange={setOtp} error={err || undefined} />
                    <p className={otpRemaining === 0 ? 'text-xs text-state-danger' : 'text-xs text-ink-secondary'}>
                      {otpRemaining === null
                        ? 'Máy chủ sẽ kiểm tra thời hạn mã; nếu mã hết hạn, vui lòng gửi mã mới.'
                        : otpRemaining > 0
                          ? `Mã OTP còn hiệu lực ${otpRemaining} giây.`
                          : 'Mã OTP đã hết hạn; vui lòng gửi mã mới.'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs num-tabular">
                <span className="text-ink-secondary">
                  {countdown > 0 ? `Có thể gửi lại mã sau ${countdown} giây` : 'Chưa nhận được mã?'}
                </span>
                    <button
                        type="button"
                        disabled={countdown > 0 || resending}
                        onClick={handleResend}
                        className="font-semibold text-brand disabled:text-ink-muted cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> {resending ? 'Đang gửi…' : 'Gửi lại mã'}
                    </button>
                  </div>

                  <PasswordInput
                      label="Mật khẩu mới"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Tối thiểu 8 ký tự…"
                  />
                  <PasswordInput
                      label="Nhập lại mật khẩu mới"
                      autoComplete="new-password"
                      required
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Nhập lại khớp mật khẩu mới…"
                      error={err && confirmNewPassword !== newPassword ? err : undefined}
                  />
                  <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
                    Lưu mật khẩu mới
                  </Button>
                </form>
            )}

            {step === 3 && (
                <div className="card-surface p-7 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-state-success-bg text-state-success mx-auto flex items-center justify-center">
                    <KeyRound className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h2 className="text-lg font-bold text-ink">Mật khẩu đã được cập nhật</h2>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    Bạn có thể sử dụng mật khẩu mới để đăng nhập ngay trên mọi thiết bị.
                  </p>
                  <Button variant="primary" fullWidth onClick={() => navigate('/login')}>
                    Đăng nhập ngay
                  </Button>
                </div>
            )}
          </div>
        </div>
      </div>
  );
};
