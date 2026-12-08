import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldAlert,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useFoundationSession } from '../context/FoundationSession';
import { ApiError, apiMessage } from '../api/tv2';
import {
  Button,
  InlineBanner,
  OtpInput6,
  PasswordInput,
  Stepper,
  TextInput,
} from '../components/ui/Primitives';

/* Shared Left Architectural Court Illustration Column for 2-Column Auth */
const AuthBrandColumn: React.FC<{ headline: string; subcopy: string }> = ({ headline, subcopy }) => (
  <div className="hidden lg:flex lg:w-[46%] bg-[#073B2A] text-white p-10 xl:p-14 flex-col justify-between relative overflow-hidden">
    <div className="relative z-10 flex items-center justify-between">
      <Link to="/" className="inline-flex items-center gap-2.5" translate="no">
        <span className="w-9 h-9 rounded-control bg-brand border border-white/20 flex items-center justify-center">
          <svg viewBox="0 0 28 28" className="w-5 h-5" aria-hidden="true">
            <rect x="3" y="5" width="22" height="18" rx="2.5" fill="none" stroke="#FFFFFF" strokeWidth="2" />
            <line x1="14" y1="5" x2="14" y2="23" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="20.5" cy="10" r="3" fill="#C6F432" />
          </svg>
        </span>
        <span className="text-lg font-bold tracking-tight">CourtLine</span>
      </Link>
      <Link to="/" className="text-xs text-white/80 hover:text-white inline-flex items-center gap-1">
        <ArrowLeft className="w-3.5 h-3.5" /> Về trang chủ
      </Link>
    </div>

    {/* Architectural Court SVG Artwork */}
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
  const { login } = useFoundationSession();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ phone?: string; password?: string }>({});
  const [authBanner, setAuthBanner] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const normalized = phone.replace(/\s+/g, '');
    const identifier = /^0\d{9}$/.test(normalized) ? '+84' + normalized.slice(1) : normalized;
    const errors: {phone?: string; password?: string} = {};
    if (!/^\+[1-9]\d{7,14}$/.test(identifier)) errors.phone = 'Nhập số điện thoại có mã quốc gia.';
    if (!password) errors.password = 'Nhập mật khẩu.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setSubmitting(true);
    setAuthBanner('');
    try {
      const account = await login(identifier, password);
      navigate(account.role === 'admin' ? '/admin/branches' : account.role === 'staff' ? '/ops/maintenance' : '/availability');
    } catch (error) {
      setAuthBanner(error instanceof ApiError && error.status === 401 ?
        'Số điện thoại hoặc mật khẩu không đúng.' : apiMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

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
              Nhập số điện thoại đã đăng ký để đặt sân hoặc truy cập hệ thống vận hành.
            </p>
          </div>

          {import.meta.env.DEV && <div className="p-3 rounded-control bg-canvas border border-line flex flex-wrap gap-2">
            {([['Admin', '+12025550100'], ['Staff', '+12025550101'], ['Customer', '+12025550102']]).map(([label, number]) =>
              <Button key={label} type="button" variant="secondary" onClick={() => setPhone(number)}>{label} demo</Button>)}
          </div>}
          {authBanner && <InlineBanner tone="danger" title="Không thể đăng nhập" description={authBanner} />}

          <form onSubmit={handleLogin} noValidate className="space-y-4">
            <TextInput
              label="Số điện thoại"
              type="tel"
              name="phone"
              autoComplete="tel"
              spellCheck={false}
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09xx xxx xxx…"
              leftIcon={<Phone className="w-4 h-4" />}
              error={fieldErrors.phone}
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
  const [agreed, setAgreed] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErr: Record<string, string> = {};
    if (name.trim().length < 3) nextErr.name = 'Vui lòng nhập đầy đủ họ và tên.';
    if (!/^0\d{9}$/.test(phone.replace(/\s+/g, ''))) nextErr.phone = 'Số điện thoại phải gồm 10 chữ số bắt đầu bằng số 0.';
    if (!/^\S+@\S+\.\S+$/.test(email)) nextErr.email = 'Địa chỉ email không hợp lệ.';
    if (password.length < 8) nextErr.password = 'Mật khẩu cần tối thiểu 8 ký tự.';
    if (confirmPw !== password) nextErr.confirmPw = 'Mật khẩu nhập lại không khớp.';
    if (!agreed) nextErr.agreed = 'Bạn cần đồng ý với điều khoản đặt sân và chính sách hủy.';

    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return;

    addToast('Đã gửi mã xác minh OTP gồm 6 chữ số', 'info', `Kiểm tra hộp thư ${email}`);
    navigate(`/register/verify?email=${encodeURIComponent(email)}&phone=${encodeURIComponent(phone)}`);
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
              {/* 4-segment Password Strength Meter */}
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
                <p className="text-[11px] text-ink-secondary">Độ mạnh mật khẩu: {pwStrength.label}</p>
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

            <Button type="submit" variant="primary" size="lg" fullWidth>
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
  const { addToast } = useApp();

  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(60);
  const [resendCount, setResendCount] = useState(0);
  const [otpError, setOtpError] = useState<string | undefined>();
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (countdown <= 0 || verified) return;
    const t = window.setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [countdown, verified]);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) {
      setOtpError('Vui lòng nhập đủ 6 chữ số OTP.');
      return;
    }
    if (otp === '000000') {
      setOtpError('Mã OTP không chính xác. Vui lòng kiểm tra lại email.');
      return;
    }
    if (otp === '111111') {
      setOtpError('Mã OTP này đã hết hạn hiệu lực (quá 5 phút). Vui lòng bấm Gửi lại mã mới.');
      return;
    }
    setOtpError(undefined);
    setVerified(true);
    addToast('Xác minh tài khoản thành công', 'success');
  };

  const handleResend = () => {
    if (resendCount >= 3) {
      setOtpError('Bạn đã yêu cầu gửi lại quá nhiều lần (tối đa 3 lần/15 phút). Vui lòng thử lại sau.');
      return;
    }
    setResendCount((c) => c + 1);
    setCountdown(60);
    setOtpError(undefined);
    addToast('Đã gửi mã OTP mới vào email của bạn', 'info');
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
                  Chúng tôi vừa gửi mã gồm 6 chữ số đến hộp thư điện tử của bạn.
                </p>
              </div>

              {/* Test shortcuts for required error states */}
              <div className="p-3 rounded-control bg-canvas border border-line space-y-1.5">
                <p className="text-[11px] font-semibold text-ink-secondary">Kiểm thử nhanh các trạng thái OTP:</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setOtp('261207');
                      setOtpError(undefined);
                    }}
                    className="px-2.5 py-1 rounded text-xs bg-surface border border-line hover:border-brand cursor-pointer"
                  >
                    Mã hợp lệ (261207)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtp('000000');
                      setOtpError('Mã OTP không chính xác. Vui lòng kiểm tra lại.');
                    }}
                    className="px-2.5 py-1 rounded text-xs bg-state-danger-bg text-state-danger border border-state-danger-border cursor-pointer"
                  >
                    Mã sai
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtp('111111');
                      setOtpError('Mã OTP đã hết hạn hiệu lực. Vui lòng yêu cầu mã mới.');
                    }}
                    className="px-2.5 py-1 rounded text-xs bg-state-warning-bg text-state-warning border border-state-warning-border cursor-pointer"
                  >
                    Mã hết hạn
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResendCount(3);
                      setOtpError('Gửi quá nhiều lần: Tài khoản tạm chặn gửi OTP trong 15 phút.');
                    }}
                    className="px-2.5 py-1 rounded text-xs bg-state-orange-bg text-state-orange border border-state-orange-border cursor-pointer"
                  >
                    Gửi quá nhiều lần
                  </button>
                </div>
              </div>

              <form onSubmit={handleVerify} className="space-y-5">
                <OtpInput6 value={otp} onChange={setOtp} error={otpError} />

                <div className="flex items-center justify-between text-xs num-tabular">
                  <span className="text-ink-secondary">
                    {countdown > 0 ? `Có thể gửi lại mã sau ${countdown} giây` : 'Chưa nhận được mã?'}
                  </span>
                  <button
                    type="button"
                    disabled={countdown > 0}
                    onClick={handleResend}
                    className="font-semibold text-brand disabled:text-ink-muted cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Gửi lại mã
                  </button>
                </div>

                <Button type="submit" variant="primary" size="lg" fullWidth>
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
  const [identifier, setIdentifier] = useState('quan.nguyen@courtline.example');
  const [otp, setOtp] = useState('682910');
  const [newPassword, setNewPassword] = useState('');
  const [err, setErr] = useState('');

  const handleStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (identifier.trim().length < 5) {
      setErr('Vui lòng nhập số điện thoại hoặc email đã đăng ký.');
      return;
    }
    setErr('');
    setStep(2);
    addToast('Đã gửi mã khôi phục gồm 6 chữ số', 'info');
  };

  const handleStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) {
      setErr('Vui lòng nhập đủ 6 chữ số OTP.');
      return;
    }
    if (newPassword.length < 8) {
      setErr('Mật khẩu mới cần có ít nhất 8 ký tự.');
      return;
    }
    setErr('');
    setStep(3);
    addToast('Đặt lại mật khẩu thành công', 'success');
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
            steps={['Nhập SĐT / Email', 'Xác thực OTP', 'Hoàn tất']}
            currentStep={step}
          />

          {step === 1 && (
            <form onSubmit={handleStep1} className="space-y-4 pt-2">
              <TextInput
                label="Số điện thoại hoặc Email tài khoản"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="0908 112 233 hoặc email…"
                leftIcon={<Mail className="w-4 h-4" />}
                error={err || undefined}
              />
              <Button type="submit" variant="primary" size="lg" fullWidth>
                Nhận mã xác thực OTP
              </Button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleStep2} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-ink">Mã xác thực OTP 6 chữ số</span>
                <OtpInput6 value={otp} onChange={setOtp} />
              </div>
              <PasswordInput
                label="Mật khẩu mới"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự…"
                error={err || undefined}
              />
              <Button type="submit" variant="primary" size="lg" fullWidth>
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
