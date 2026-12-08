import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TODAY_STR } from '../data/mockData';
import {
  addMinutesToTime,
  calculateDetailedQuote,
  formatDateVN,
  formatVND,
  generateHalfHourSlots,
  getDayGroup,
  getVietnameseWeekday,
  timeToMinutes,
} from '../utils/format';
import { Button, InlineBanner, SelectInput, StatusBadge } from '../components/ui/Primitives';
import { PageStateBoundary } from '../components/ui/Overlays';
import { PickleballCourtSvg } from '../components/domain/PickleballCourtSvg';

/* =========================================================
   1. TRANG CHỦ CÔNG KHAI (/) — Mode: Persuade
========================================================= */
export const HomePage: React.FC = () => {
  const { branches, courts, courtTypes, tournaments, simState, setSimState } = useApp();
  const navigate = useNavigate();

  const [branchId, setBranchId] = useState('b-q1');
  const [courtTypeId, setCourtTypeId] = useState('ct-vip');
  const [date, setDate] = useState(TODAY_STR);
  const [startTime, setStartTime] = useState('17:00');
  const [duration, setDuration] = useState('90');

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      branch: branchId,
      type: courtTypeId,
      date,
      time: startTime,
      duration,
    });
    navigate(`/availability?${params.toString()}`);
  };

  const openTournaments = tournaments.filter((t) => t.status !== 'draft');

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-16">
        {/* HERO SECTION: Architectural Court Precision + Working Quick Availability Mechanism */}
        <section className="border-b border-line bg-surface">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 items-center">
            {/* Left 7 Cols: Value thesis & Live branch status */}
            <div className="lg:col-span-7 space-y-3 sm:space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-soft border border-[#B8DFCE] text-brand text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-brand shrink-0" aria-hidden="true" />
                <span>3 cụm sân chuẩn USAPA · Quận 1 · Thủ Đức · Bình Thạnh</span>
              </div>

              <h1 className="text-[26px] sm:text-4xl lg:text-[42px] font-bold text-ink leading-[1.16] tracking-tight">
                Đặt sân Pickleball theo khung 30 phút, báo giá minh bạch từng ca chơi.
              </h1>

              <p className="text-sm sm:text-base text-ink-secondary max-w-2xl leading-relaxed">
                Chọn loại sân tiêu chuẩn hoặc sân VIP có mái che — hệ thống tự động tính giá chính xác ngay cả khi ca chơi vắt qua khung cao điểm 17:00 và cấp mã sân ngay khi xác nhận.
              </p>

              {/* Live Court Readiness Strip (Desktop/Tablet inside hero left; keeps mobile first-viewport compact for immediate booking form access) */}
              <div className="hidden sm:grid grid-cols-3 gap-3 max-w-xl pt-1">
                {branches.map((b) => {
                  const branchCourts = courts.filter((c) => c.branchId === b.id && c.status === 'ready');
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBranchId(b.id)}
                      className={`text-left p-3.5 rounded-control border transition-colors duration-150 cursor-pointer ${
                        branchId === b.id
                          ? 'border-brand bg-brand-soft/60'
                          : 'border-line bg-canvas hover:border-line-strong'
                      }`}
                    >
                      <p className="text-xs font-bold text-ink">{b.district}</p>
                      <p className="text-xs text-brand font-semibold mt-0.5 num-tabular">
                        {branchCourts.length} sân sẵn sàng
                      </p>
                      <p className="text-[11px] text-ink-secondary mt-0.5 num-tabular">
                        Từ {formatVND(b.minPricePerHour)}/giờ
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:flex flex-wrap items-center gap-6 text-xs text-ink-secondary pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-brand" aria-hidden="true" />
                  Giữ sân online 15 phút
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-brand" aria-hidden="true" />
                  Đặt lịch cố định hàng tuần tự kiểm xung đột
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-brand" aria-hidden="true" />
                  Tích 1 điểm mỗi 10.000 đ đổi voucher
                </span>
              </div>
            </div>

            {/* Right 5 Cols: Deep Court Quick Booking & Instant Quote Panel */}
            <div className="lg:col-span-5">
              <div className="rounded-card bg-[#073B2A] p-1.5 shadow-elevated border border-[#125841]">
                <div className="px-3.5 py-2 flex items-center justify-between text-xs text-white/90">
                  <span className="font-semibold flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-lime-ball" aria-hidden="true" />
                    Tra cứu sân trống & Báo giá nhanh
                  </span>
                  <span className="num-tabular text-white/70">06:00 – 22:00</span>
                </div>

                <form
                  onSubmit={handleQuickSearch}
                  className="bg-surface rounded-[12px] p-4 sm:p-5 space-y-3 sm:space-y-4 text-ink"
                >
                  <SelectInput
                    label="Chi nhánh"
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    options={branches.map((b) => ({
                      value: b.id,
                      label: `${b.name} (${b.address})`,
                    }))}
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <SelectInput
                      label="Loại sân"
                      value={courtTypeId}
                      onChange={(e) => setCourtTypeId(e.target.value)}
                      options={courtTypes.map((ct) => ({
                        value: ct.id,
                        label: ct.name,
                      }))}
                    />
                    <div>
                      <label htmlFor="hero-date" className="block text-sm font-medium text-ink mb-1.5">
                        Ngày chơi
                      </label>
                      <input
                        id="hero-date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full h-10 rounded-control border border-line px-2.5 text-sm num-tabular bg-surface"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <SelectInput
                      label="Giờ bắt đầu"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      options={generateHalfHourSlots('06:00', '21:00').map((s) => ({
                        value: s,
                        label: s,
                      }))}
                    />
                    <SelectInput
                      label="Thời lượng"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      options={[
                        { value: '60', label: '60 phút (1 giờ)' },
                        { value: '90', label: '90 phút (1,5 giờ)' },
                        { value: '120', label: '120 phút (2 giờ)' },
                        { value: '150', label: '150 phút (2,5 giờ)' },
                      ]}
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Xem khung sân trống & báo giá
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: 3 BRANCHES */}
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-ink">Hệ thống 3 cụm sân tại TP.HCM</h2>
              <p className="text-sm text-ink-secondary mt-1">
                Đồng bộ mặt sân tiêu chuẩn thi đấu, khu thuê vợt Carbon T700 và đội ngũ huấn luyện viên chứng chỉ quốc tế.
              </p>
            </div>
            <Link to="/availability" className="text-sm font-semibold text-brand hover:underline inline-flex items-center gap-1">
              <span>So sánh khung trống cả 3 chi nhánh</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {branches.map((b) => {
              const bCourts = courts.filter((c) => c.branchId === b.id);
              const vipCount = bCourts.filter((c) => c.courtTypeId === 'ct-vip').length;
              const stdCount = bCourts.filter((c) => c.courtTypeId === 'ct-std').length;

              return (
                <article key={b.id} className="card-surface overflow-hidden flex flex-col interactive-lift">
                  {/* Architectural Court Graphic Header */}
                  <div className="h-32 bg-[#073B2A] p-4 flex flex-col justify-between relative overflow-hidden">
                    <svg
                      viewBox="0 0 240 90"
                      className="absolute right-2 bottom-0 w-44 h-24 opacity-25 pointer-events-none"
                      aria-hidden="true"
                    >
                      <rect x="8" y="8" width="224" height="74" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
                      <line x1="86" y1="8" x2="86" y2="82" stroke="#FFFFFF" strokeWidth="2" />
                      <line x1="154" y1="8" x2="154" y2="82" stroke="#FFFFFF" strokeWidth="2" />
                      <line x1="120" y1="2" x2="120" y2="88" stroke="#C6F432" strokeWidth="2.5" strokeDasharray="4 3" />
                      <line x1="8" y1="45" x2="86" y2="45" stroke="#FFFFFF" strokeWidth="2" />
                      <line x1="154" y1="45" x2="232" y2="45" stroke="#FFFFFF" strokeWidth="2" />
                    </svg>

                    <div className="flex items-center justify-between relative z-10">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-white text-xs font-semibold num-tabular">
                        Mã cụm: {b.code}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-lime-ball text-ink text-xs font-bold num-tabular">
                        {bCourts.length} sân
                      </span>
                    </div>
                    <div className="relative z-10">
                      <h3 className="text-lg font-bold text-white">{b.name}</h3>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <p className="text-xs text-ink-secondary flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
                        <span>{b.address}</span>
                      </p>
                      <p className="text-xs text-ink-secondary flex items-center gap-1.5 num-tabular">
                        <Clock className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
                        <span>Giờ mở cửa: {b.openTime} – {b.closeTime} (T2–CN)</span>
                      </p>
                      <p className="text-xs text-ink-secondary leading-relaxed pt-1">{b.description}</p>
                    </div>

                    <div className="pt-3 border-t border-line space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-ink-secondary">
                          {stdCount} Tiêu chuẩn · {vipCount} VIP mái che
                        </span>
                        <span className="font-bold text-brand num-tabular">
                          Từ {formatVND(b.minPricePerHour)}/h
                        </span>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth
                        onClick={() => navigate(`/availability?branch=${b.id}`)}
                      >
                        Đặt sân tại {b.district}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* SECTION 3: 3-STEP BOOKING WORKFLOW */}
        <section className="bg-surface border-y border-line py-12">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold text-ink">Quy trình đặt sân 3 bước rõ ràng</h2>
              <p className="text-sm text-ink-secondary mt-1">
                Không cần tự dò từng mã sân lẻ — chỉ chọn loại sân và khung giờ mong muốn, hệ thống lo phần còn lại.
              </p>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: 'Bước 1',
                  title: 'Chọn loại sân & khung 30 phút',
                  desc: 'Xem ngay số lượng sân còn trống theo từng khung 30 phút và bảng bóc tách giá chi tiết khi vắt qua giờ cao điểm.',
                },
                {
                  step: 'Bước 2',
                  title: 'Thêm HLV, dịch vụ & giữ chỗ 15 phút',
                  desc: 'Tùy chọn thuê kèm HLV chi nhánh, đặt trước vợt Carbon hoặc nước uống. Áp voucher tích điểm trực tiếp vào đơn.',
                },
                {
                  step: 'Bước 3',
                  title: 'Nhận mã sân tự động & QR Check-in',
                  desc: 'Thanh toán online nhận ngay mã sân cố định (như Q1-04) và mã QR check-in tại quầy, hoặc chọn thanh toán tại sân.',
                },
              ].map((item) => (
                <li key={item.step} className="p-6 rounded-card bg-canvas border border-line space-y-2.5">
                  <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-full bg-brand-soft text-brand num-tabular">
                    {item.step}
                  </span>
                  <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                  <p className="text-xs text-ink-secondary leading-relaxed">{item.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* SECTION 4: UPCOMING DOUBLES TOURNAMENTS */}
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-ink">Giải đấu Đôi cộng đồng tại chi nhánh</h2>
              <p className="text-sm text-ink-secondary mt-1">
                Thể thức Đôi loại trực tiếp miễn phí lệ phí tham gia, kết nối cộng đồng người chơi tại từng cụm sân.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('/tournaments')}>
              Xem tất cả giải đấu
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {openTournaments.map((trn) => {
              const branch = branches.find((b) => b.id === trn.branchId);
              const approvedOrPending = trn.teams.filter((t) => t.status !== 'rejected').length;
              return (
                <div key={trn.id} className="card-surface p-6 flex flex-col justify-between gap-5 interactive-lift">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <StatusBadge status={trn.status} />
                      <span className="text-xs font-medium text-ink-secondary num-tabular">
                        Thi đấu: {formatDateVN(trn.tournamentDate)} · {branch?.name}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-ink">{trn.name}</h3>
                    <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                      {trn.formatDescription}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-line">
                    <div className="flex items-center justify-between text-xs num-tabular">
                      <span className="text-ink-secondary">Số đội đăng ký</span>
                      <span className="font-semibold text-ink">
                        {approvedOrPending}/{trn.maxTeams} đội · Miễn phí tham gia
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full bg-brand rounded-full"
                        style={{ width: `${Math.min(100, (approvedOrPending / trn.maxTeams) * 100)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-ink-secondary num-tabular">
                        Hạn đăng ký: {formatDateVN(trn.registrationDeadline)}
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        className="whitespace-nowrap shrink-0"
                        onClick={() => navigate(`/tournaments/${trn.id}`)}
                      >
                        Chi tiết & Đăng ký
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   2. TRA CỨU SÂN TRỐNG & BÁO GIÁ (/availability) — Mode: Operate
========================================================= */
export const AvailabilityPage: React.FC = () => {
  const {
    branches,
    courtTypes,
    courts,
    bookings,
    maintenanceBlocks,
    tournaments,
    priceRules,
    simState,
    setSimState,
  } = useApp();

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [branchId, setBranchId] = useState(searchParams.get('branch') || 'b-q1');
  const [selectedTypeId, setSelectedTypeId] = useState(searchParams.get('type') || 'all');
  const [date, setDate] = useState(searchParams.get('date') || TODAY_STR);
  const [selectedStart, setSelectedStart] = useState(searchParams.get('time') || '16:30');
  const [durationMinutes, setDurationMinutes] = useState(Number(searchParams.get('duration')) || 90);
  const [courtCount, setCourtCount] = useState(1);
  const [quoteCourtTypeId, setQuoteCourtTypeId] = useState(
    searchParams.get('type') && searchParams.get('type') !== 'all' ? searchParams.get('type')! : 'ct-vip'
  );

  const selectedBranch = branches.find((b) => b.id === branchId) || branches[0];
  const allStartSlots = useMemo(() => generateHalfHourSlots('06:00', '21:30'), []);

  // Compute available courts count for a given courtType, startTime & durationMinutes
  const checkTypeSlotAvailability = (ctId: string, start: string): {
    availableCount: number;
    totalReadyCourts: number;
    reason?: 'outside_hours' | 'tournament' | 'maintenance' | 'sold_out';
  } => {
    const startMin = timeToMinutes(start);
    const endMin = startMin + durationMinutes;
    if (startMin < timeToMinutes(selectedBranch.openTime) || endMin > timeToMinutes(selectedBranch.closeTime)) {
      return { availableCount: 0, totalReadyCourts: 0, reason: 'outside_hours' };
    }

    const typeCourts = courts.filter((c) => c.branchId === branchId && c.courtTypeId === ctId && c.status !== 'inactive');
    let free = 0;
    let mntCount = 0;
    let trnCount = 0;

    for (const c of typeCourts) {
      if (c.status === 'maintenance') {
        mntCount++;
        continue;
      }
      const hasMnt = maintenanceBlocks.some(
        (m) =>
          m.date === date &&
          m.courtIds.includes(c.id) &&
          timeToMinutes(m.startTime) < endMin &&
          timeToMinutes(m.endTime) > startMin
      );
      if (hasMnt) {
        mntCount++;
        continue;
      }

      const hasTrn = tournaments.some((t) =>
        t.matches.some(
          (m) =>
            m.courtCode === c.code &&
            m.scheduledDate === date &&
            m.scheduledTime &&
            timeToMinutes(m.scheduledTime) < endMin &&
            timeToMinutes(m.scheduledTime) + 60 > startMin
        )
      );
      if (hasTrn) {
        trnCount++;
        continue;
      }

      const hasBk = bookings.some(
        (b) =>
          b.date === date &&
          b.courtId === c.id &&
          !['cancelled', 'expired', 'no-show'].includes(b.status) &&
          timeToMinutes(b.startTime) < endMin &&
          timeToMinutes(b.endTime) > startMin
      );
      if (!hasBk) free++;
    }

    if (free === 0) {
      if (trnCount > 0) return { availableCount: 0, totalReadyCourts: typeCourts.length, reason: 'tournament' };
      if (mntCount > 0 && mntCount === typeCourts.length)
        return { availableCount: 0, totalReadyCourts: typeCourts.length, reason: 'maintenance' };
      return { availableCount: 0, totalReadyCourts: typeCourts.length, reason: 'sold_out' };
    }

    return { availableCount: free, totalReadyCourts: typeCourts.length };
  };

  const visibleTypes = courtTypes.filter((ct) => selectedTypeId === 'all' || ct.id === selectedTypeId);

  const activeAvail = checkTypeSlotAvailability(quoteCourtTypeId, selectedStart);

  const quote = useMemo(
    () =>
      calculateDetailedQuote({
        branchId,
        courtTypeId: quoteCourtTypeId,
        date,
        startTime: selectedStart,
        durationMinutes,
        courtCount,
        priceRules,
      }),
    [branchId, quoteCourtTypeId, date, selectedStart, durationMinutes, courtCount, priceRules]
  );

  // Nearest suggested slot when current selection has insufficient courts
  const nearestSuggestedSlot = useMemo(() => {
    if (activeAvail.availableCount >= courtCount) return null;
    for (const s of allStartSlots) {
      if (checkTypeSlotAvailability(quoteCourtTypeId, s).availableCount >= courtCount) {
        return s;
      }
    }
    return null;
  }, [activeAvail.availableCount, courtCount, quoteCourtTypeId, branchId, date, durationMinutes]);

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-semibold text-ink">Tra cứu sân trống & Báo giá chi tiết</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Chọn khung giờ theo loại sân — hệ thống tự động phân mã sân tối ưu sau khi xác nhận để đảm bảo sân liền mạch.
            </p>
          </div>
          <div className="text-xs text-ink-secondary bg-surface px-3.5 py-2 rounded-control border border-line num-tabular">
            {getVietnameseWeekday(date)}, {formatDateVN(date)} · Nhóm giá:{' '}
            <strong className="text-ink">{getDayGroup(date) === 'weekend' ? 'Cuối tuần' : 'Ngày thường'}</strong>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="card-surface p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <SelectInput
            label="Chi nhánh"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            options={branches.map((b) => ({ value: b.id, label: b.name }))}
          />
          <SelectInput
            label="Loại sân"
            value={selectedTypeId}
            onChange={(e) => {
              setSelectedTypeId(e.target.value);
              if (e.target.value !== 'all') setQuoteCourtTypeId(e.target.value);
            }}
            options={[
              { value: 'all', label: 'Tất cả loại sân' },
              ...courtTypes.map((ct) => ({ value: ct.id, label: ct.name })),
            ]}
          />
          <div>
            <label htmlFor="avail-date" className="block text-sm font-medium text-ink mb-1.5">
              Ngày đặt sân
            </label>
            <input
              id="avail-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 rounded-control border border-line px-3 text-sm num-tabular bg-surface"
            />
          </div>
          <SelectInput
            label="Thời lượng (Bội số 30p)"
            value={String(durationMinutes)}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            options={[
              { value: '60', label: '60 phút (2 block 30p)' },
              { value: '90', label: '90 phút (3 block 30p)' },
              { value: '120', label: '120 phút (4 block 30p)' },
              { value: '150', label: '150 phút (5 block 30p)' },
              { value: '180', label: '180 phút (6 block 30p)' },
            ]}
          />
          <SelectInput
            label="Số lượng sân cần"
            value={String(courtCount)}
            onChange={(e) => setCourtCount(Number(e.target.value))}
            options={[
              { value: '1', label: '1 sân (2–4 người chơi)' },
              { value: '2', label: '2 sân (Nhóm 6–8 người)' },
              { value: '3', label: '3 sân (Giao lưu CLB)' },
            ]}
          />
        </div>

        {/* Main 2-column Layout: Left Slot Grid by Court Type, Right Sticky Detailed Quote */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            {visibleTypes.map((ct) => {
              return (
                <section key={ct.id} className="card-surface p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-semibold text-ink">{ct.name}</h2>
                        {ct.isCovered && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-soft text-brand">
                            Mái che 9m
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-secondary mt-0.5">{ct.surfaceSpec}</p>
                    </div>
                    <span className="text-xs text-ink-secondary">
                      Hệ thống tự động phân mã sân sau khi xác nhận
                    </span>
                  </div>

                  {/* Grid of 30-minute start slots */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                    {allStartSlots.map((slot) => {
                      const check = checkTypeSlotAvailability(ct.id, slot);
                      if (check.reason === 'outside_hours') return null;

                      const enough = check.availableCount >= courtCount;
                      const isSelected = quoteCourtTypeId === ct.id && selectedStart === slot;
                      const slotPreviewQuote = calculateDetailedQuote({
                        branchId,
                        courtTypeId: ct.id,
                        date,
                        startTime: slot,
                        durationMinutes,
                        courtCount,
                        priceRules,
                      });

                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            setQuoteCourtTypeId(ct.id);
                            setSelectedStart(slot);
                          }}
                          className={`p-3 rounded-control border text-left transition-colors duration-150 cursor-pointer flex flex-col justify-between gap-1.5 ${
                            isSelected
                              ? 'border-brand bg-brand text-white shadow-card'
                              : enough
                              ? 'border-line bg-surface hover:border-brand/60 hover:bg-brand-soft/30'
                              : 'border-line bg-surface-muted/80 opacity-70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-sm font-bold num-tabular">{slot}</span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded num-tabular ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : enough
                                  ? 'bg-brand-soft text-brand'
                                  : check.reason === 'tournament'
                                  ? 'bg-state-info-bg text-state-info'
                                  : check.reason === 'maintenance'
                                  ? 'bg-state-orange-bg text-state-orange'
                                  : 'bg-state-danger-bg text-state-danger'
                              }`}
                            >
                              {enough
                                ? `Còn ${check.availableCount} sân`
                                : check.availableCount > 0
                                ? `Chỉ còn ${check.availableCount}`
                                : check.reason === 'tournament'
                                ? 'Có giải'
                                : check.reason === 'maintenance'
                                ? 'Bảo trì'
                                : 'Hết sân'}
                            </span>
                          </div>
                          <span
                            className={`text-xs num-tabular ${
                              isSelected ? 'text-white/90' : 'text-ink-secondary'
                            }`}
                          >
                            {formatVND(slotPreviewQuote.totalCourtFee)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* RIGHT STICKY QUOTE CARD */}
          <aside className="lg:col-span-4 lg:sticky lg:top-[88px] space-y-4">
            <div className="card-surface p-6 space-y-5">
              <div className="flex items-start justify-between gap-2 border-b border-line pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-ink">Phiếu báo giá tạm tính</h2>
                  <p className="text-xs text-ink-secondary mt-0.5">{selectedBranch.name}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-surface-muted text-xs font-semibold text-ink num-tabular">
                  {courtCount} sân · {durationMinutes}p
                </span>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Loại sân</span>
                  <span className="font-semibold text-ink">
                    {courtTypes.find((c) => c.id === quoteCourtTypeId)?.name}
                  </span>
                </div>
                <div className="flex justify-between num-tabular">
                  <span className="text-ink-secondary">Thời gian</span>
                  <span className="font-semibold text-ink">
                    {selectedStart} – {addMinutesToTime(selectedStart, durationMinutes)} ({formatDateVN(date)})
                  </span>
                </div>
              </div>

              {/* Multi-rate transition notice */}
              {quote.hasMultiRateTransition && (
                <div className="p-3 rounded-control bg-state-info-bg border border-state-info-border text-xs text-state-info flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Khung giờ đã chọn vắt qua mốc chuyển giá <strong>17:00</strong>. Hệ thống bóc tách chính xác từng block 30 phút bên dưới.
                  </span>
                </div>
              )}

              {/* 30-Minute Block Breakdown */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-secondary">
                  Chi tiết từng block 30 phút ({courtCount} sân)
                </p>
                <div className="rounded-control border border-line divide-y divide-line bg-canvas">
                  {quote.blocks.map((blk) => (
                    <div
                      key={blk.startTime}
                      className="px-3.5 py-2.5 flex items-center justify-between text-xs num-tabular"
                    >
                      <div>
                        <span className="font-semibold text-ink">
                          {blk.startTime} – {blk.endTime}
                        </span>
                        <span
                          className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            blk.isPeak
                              ? 'bg-state-warning-bg text-state-warning'
                              : 'bg-surface border border-line text-ink-secondary'
                          }`}
                        >
                          {blk.isPeak ? 'Cao điểm' : 'Khung thường'} ({formatVND(blk.hourlyRate)}/h)
                        </span>
                      </div>
                      <span className="font-semibold text-ink">{formatVND(blk.blockTotal)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Availability Status or Warning */}
              {activeAvail.availableCount < courtCount && (
                <div className="p-3.5 rounded-control bg-state-danger-bg border border-state-danger-border text-xs space-y-2">
                  <p className="font-semibold text-state-danger">
                    {activeAvail.reason === 'outside_hours'
                      ? 'Khung giờ vượt quá giờ đóng cửa chi nhánh (22:00).'
                      : activeAvail.reason === 'tournament'
                      ? 'Khung giờ này đang phục vụ trận đấu thuộc Giải Đôi chi nhánh.'
                      : activeAvail.reason === 'maintenance'
                      ? 'Sân đang trong khung bảo trì định kỳ.'
                      : `Không đủ ${courtCount} sân trống ở khung ${selectedStart}.`}
                  </p>
                  {nearestSuggestedSlot && (
                    <Button
                      size="sm"
                      variant="secondary"
                      fullWidth
                      onClick={() => setSelectedStart(nearestSuggestedSlot)}
                    >
                      Chuyển sang khung trống gần nhất ({nearestSuggestedSlot})
                    </Button>
                  )}
                </div>
              )}

              {/* Total & CTA */}
              <div className="pt-4 border-t border-line space-y-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-ink-secondary">Tổng phí sân tạm tính</span>
                  <span className="text-2xl font-bold text-brand num-tabular">
                    {formatVND(quote.totalCourtFee)}
                  </span>
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={activeAvail.availableCount < courtCount}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => {
                    const params = new URLSearchParams({
                      branch: branchId,
                      type: quoteCourtTypeId,
                      date,
                      time: selectedStart,
                      duration: String(durationMinutes),
                      courts: String(courtCount),
                    });
                    navigate(`/bookings/new?${params.toString()}`);
                  }}
                >
                  Đặt sân khung giờ này
                </Button>
                <p className="text-[11px] text-center text-ink-secondary">
                  Bước tiếp theo: Tùy chọn thêm HLV, thuê vợt và áp mã Voucher giảm giá.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   3. LUẬT CHƠI PICKLEBALL (/rules) — Mode: Read
========================================================= */
export const RulesPage: React.FC = () => {
  const { simState, setSimState } = useApp();
  const navigate = useNavigate();

  const sections = [
    { id: 'diagram', title: '1. Sơ đồ kích thước sân' },
    { id: 'scoring', title: '2. Cách tính điểm & Đọc điểm' },
    { id: 'serve', title: '3. Luật giao bóng & Hai lần nảy' },
    { id: 'kitchen', title: '4. Luật vùng Non-Volley (Kitchen)' },
    { id: 'faults', title: '5. Các lỗi thường gặp khi thi đấu' },
  ];

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Sticky Left TOC */}
          <aside className="lg:col-span-3 lg:sticky lg:top-[88px] space-y-4">
            <div className="card-surface p-4 space-y-3">
              <p className="text-xs font-bold text-ink">Mục lục tra cứu nhanh</p>
              <nav aria-label="Mục lục luật chơi" className="space-y-1">
                {sections.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="block px-3 py-2 rounded-control text-xs font-medium text-ink-secondary hover:text-brand hover:bg-brand-soft/50 transition-colors duration-150"
                  >
                    {s.title}
                  </a>
                ))}
              </nav>
            </div>

            {/* Quick Remember Summary Card */}
            <div className="rounded-card bg-[#073B2A] text-white p-5 space-y-3 border border-[#125841]">
              <div className="flex items-center gap-2 text-lime-ball text-xs font-bold">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Nhớ nhanh trong 30 giây</span>
              </div>
              <ul className="space-y-2 text-xs text-white/90 leading-relaxed list-disc pl-4">
                <li>Chỉ đội <strong>đang cầm giao bóng</strong> mới được ghi điểm.</li>
                <li>Bóng phải <strong>nảy 1 lần mỗi bên sân</strong> (Two-Bounce Rule) trước khi được đánh volley trên không.</li>
                <li>Không được đập volley khi chân chạm <strong>vùng Kitchen 2,13m</strong>.</li>
                <li>Đọc đủ 3 con số trong đánh đôi: <strong>Điểm mình – Điểm đối phương – Lượt giao (1 hoặc 2)</strong>.</li>
              </ul>
            </div>
          </aside>

          {/* Editorial Main Content (16px body, optimal 68ch reading measure) */}
          <article className="lg:col-span-9 space-y-10 max-w-[70ch]">
            <header className="space-y-3 border-b border-line pb-6">
              <h1 className="text-3xl sm:text-[34px] font-bold text-ink leading-tight">
                Cẩm nang Luật chơi Pickleball Chuẩn Thi Đấu
              </h1>
              <p className="text-base text-ink-secondary leading-relaxed">
                Tóm tắt đầy đủ, dễ hiểu các quy tắc cốt lõi theo chuẩn USAPA áp dụng tại toàn bộ hệ thống sân và các giải đôi cộng đồng của CourtLine.
              </p>
            </header>

            <section id="diagram" className="scroll-mt-24 space-y-4">
              <h2 className="text-xl font-bold text-ink">1. Sơ đồ sân tiêu chuẩn (13,41m × 6,10m)</h2>
              <p className="text-base text-ink-secondary leading-relaxed">
                Một sân Pickleball có cùng kích thước với sân cầu lông đánh đôi (rộng 6,10m, dài 13,41m), lưới giữa cao 91,4cm ở hai cột biên và võng nhẹ còn 86,4cm tại tâm lưới. Bấm vào từng vùng trên sơ đồ dưới đây để xem quy tắc vị trí:
              </p>
              <PickleballCourtSvg interactive />
            </section>

            <section id="scoring" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-bold text-ink">2. Cách ghi điểm & Thứ tự hô điểm đánh đôi</h2>
              <p className="text-base text-ink leading-[1.7]">
                Một set đấu tiêu chuẩn kết thúc ở <strong>11 điểm</strong> và đội thắng phải dẫn cách biệt tối thiểu <strong>2 điểm</strong> (ví dụ: 11–9, 12–10). Tại các trận Chung kết giải chi nhánh, trận đấu có thể áp dụng chạm 15 điểm.
              </p>
              <div className="card-surface p-5 space-y-2 text-sm">
                <p className="font-semibold text-ink">Ví dụ khi trọng tài hoặc người giao bóng hô: <span className="text-brand num-tabular font-bold">“4 – 2 – 2”</span></p>
                <ul className="space-y-1.5 text-ink-secondary list-disc pl-5">
                  <li>Số thứ nhất (<strong>4</strong>): Điểm hiện tại của đội đang giao bóng.</li>
                  <li>Số thứ hai (<strong>2</strong>): Điểm hiện tại của đội đỡ giao bóng.</li>
                  <li>Số thứ ba (<strong>2</strong>): Người giao bóng thứ 2 của đội đang cầm giao. (Riêng lượt mở màn đầu trận luôn bắt đầu bằng <strong className="num-tabular">0 – 0 – 2</strong> để tránh lợi thế quá lớn cho đội giao trước).</li>
                </ul>
              </div>
            </section>

            <section id="serve" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-bold text-ink">3. Giao bóng thấp tay & Quy tắc Hai lần nảy (Two-Bounce Rule)</h2>
              <p className="text-base text-ink leading-[1.7]">
                Cú giao bóng phải thực hiện <strong>thấp tay từ dưới lên</strong>: điểm tiếp xúc bóng nằm dưới thắt lưng, đầu vợt thấp hơn cổ tay, đánh chéo sân vào ô giao bóng đối diện (bóng không được rơi vào vùng Kitchen hoặc đè lên vạch Kitchen khi giao).
              </p>
              <p className="text-base text-ink leading-[1.7]">
                <strong>Quy tắc 2 lần nảy bắt buộc:</strong> Sau cú giao bóng, đội đỡ phải để bóng nảy 1 lần trên sân mình rồi mới đánh trả; tiếp đó đội giao bóng cũng phải để cú trả bóng nảy 1 lần bên sân mình rồi mới được đánh. Kể từ chạm thứ 3 trở đi, hai đội được tự do đánh bóng trên không (volley) hoặc đợi nảy.
              </p>
            </section>

            <section id="kitchen" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-bold text-ink">4. Luật vùng Non-Volley (Vùng “Bếp” — Kitchen 2,13m)</h2>
              <p className="text-base text-ink leading-[1.7]">
                Khu vực rộng 2,13m tính từ lưới về mỗi bên được gọi là vùng Non-Volley (Kitchen). Quy định quan trọng nhất:
              </p>
              <ul className="space-y-2 text-base text-ink leading-[1.65] list-disc pl-5">
                <li>Bạn <strong>được phép bước vào vùng Kitchen</strong> bất cứ lúc nào để đánh một quả bóng <strong>đã nảy xuống mặt sân</strong>.</li>
                <li>Bạn <strong>phạm lỗi mất điểm</strong> nếu đánh bóng trên không (volley) khi bất kỳ phần nào của bàn chân đang chạm vùng Kitchen hoặc chạm vạch giới hạn Kitchen.</li>
                <li>Nếu bạn nhảy đập volley từ ngoài vạch Kitchen nhưng <strong>đà quán tính</strong> làm chân đáp xuống vùng Kitchen (hoặc làm rơi mũ, vợt vào Kitchen) ngay sau cú volley, pha bóng đó vẫn tính là phạm lỗi.</li>
              </ul>
            </section>

            <section id="faults" className="scroll-mt-24 space-y-4">
              <h2 className="text-xl font-bold text-ink">5. Bốn lỗi thường gặp nhất của người mới chơi</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    title: 'Tràn lưới đánh Volley sớm',
                    desc: 'Đội giao bóng chạy lên lưới bắt volley ngay cú trả giao bóng của đối thủ khi bóng chưa kịp nảy lần thứ 2.',
                  },
                  {
                    title: 'Giao bóng chạm vạch Kitchen',
                    desc: 'Khác với các vạch biên dọc và cuối sân (chạm vạch là trong sân), riêng lúc giao bóng nếu chạm vạch Kitchen bị tính là lỗi ngắn.',
                  },
                  {
                    title: 'Dẫm vạch Baseline khi giao',
                    desc: 'Một bàn chân dẫm lên vạch cuối sân trước thời điểm mặt vợt chạm bóng khi thực hiện cú giao.',
                  },
                  {
                    title: 'Đứng sai ô Chẵn / Lẻ',
                    desc: 'Quên đổi chỗ đồng đội sau khi ghi điểm, dẫn tới sai vị trí người giao bóng theo điểm số hiện tại.',
                  },
                ].map((f) => (
                  <div key={f.title} className="card-surface p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-ink">{f.title}</h3>
                    <p className="text-xs text-ink-secondary leading-relaxed">{f.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            <div className="card-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-brand-soft/50 border-[#B8DFCE]">
              <div>
                <h3 className="text-base font-bold text-ink">Đã nắm vững luật chơi?</h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Đặt sân trải nghiệm hoặc thuê kèm Huấn luyện viên hướng dẫn kỹ thuật trong 60 phút đầu tiên.
                </p>
              </div>
              <Button
                variant="primary"
                className="whitespace-nowrap shrink-0"
                onClick={() => navigate('/availability')}
              >
                Tra cứu sân trống ngay
              </Button>
            </div>
          </article>
        </div>
      </div>
    </PageStateBoundary>
  );
};
