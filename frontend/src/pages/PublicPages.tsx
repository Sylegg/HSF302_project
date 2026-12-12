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
import { DataPanel, useJson } from './tv2/Shared';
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
import type { CourtZoneKey } from '../components/domain/PickleballCourtSvg';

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
    navigate(`/demo/availability?${params.toString()}`);
  };

  const openTournaments = tournaments.filter((t) => t.status !== 'draft');

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-16">
        {/* HERO + SCROLLING TICKER */}
        <div>
        <section
          className="relative border-b border-line bg-[#073B2A] overflow-hidden"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgba(7, 59, 42, 0.86) 0%, rgba(7, 59, 42, 0.64) 55%, rgba(7, 59, 42, 0.40) 100%), url('/hero.png')",
            backgroundSize: 'cover',
            backgroundPosition: 'center bottom',
          }}
        >
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 sm:py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            {/* Left 7 Cols: Concise Headline & Key Highlights */}
            <div className="lg:col-span-7 space-y-4 sm:space-y-5 text-white">
              <h1 className="text-[28px] sm:text-4xl lg:text-[44px] font-bold leading-[1.15] tracking-tight max-w-xl">
                Đặt sân Pickleball nhanh chóng, minh bạch.
              </h1>

              <div className="hidden sm:flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-white/90 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-lime-ball" aria-hidden="true" />
                  Đặt theo khung 30 phút
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-lime-ball" aria-hidden="true" />
                  Giữ sân online 15 phút
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-lime-ball" aria-hidden="true" />
                  Tích điểm đổi voucher
                </span>
              </div>
            </div>

            {/* Right 5 Cols: Elevated Crisp White Quick Booking & Instant Quote Panel */}
            <div className="lg:col-span-5">
              <div className="rounded-card bg-surface border border-white/80 border-t-4 border-t-lime-ball shadow-[0_20px_50px_rgba(0,0,0,0.35)] overflow-hidden">
                <div className="px-5 py-3.5 bg-surface-muted/60 border-b border-line flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-ink flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-brand shrink-0" aria-hidden="true" />
                    Tra cứu sân trống & Báo giá nhanh
                  </span>
                  <span className="px-2 py-0.5 rounded-control bg-brand-soft text-brand text-[11px] font-semibold num-tabular shrink-0">
                    06:00 – 22:00
                  </span>
                </div>

                <form
                  onSubmit={handleQuickSearch}
                  className="bg-surface p-5 space-y-4 text-ink"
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

        {/* SCROLLING MARQUEE STRIP */}
        <div
          aria-label="Điểm nổi bật hệ thống"
          className="bg-[#073B2A] border-b border-[#125841] text-white/90 py-2.5 overflow-hidden select-none"
        >
          <div className="animate-marquee items-center gap-8 text-xs font-medium tracking-wide">
            {[0, 1].map((loop) => (
              <div key={loop} className="flex items-center gap-8 shrink-0 pr-8">
                {[
                  'Đặt sân theo khung 30 phút',
                  'Quận 1 · TP. Thủ Đức · Bình Thạnh',
                  'Giữ sân online 15 phút',
                  'Đặt sân cố định hàng tuần tự kiểm xung đột',
                  'Thuê vợt Carbon T700 & HLV chuẩn quốc tế',
                  'Tích 1 điểm mỗi 10.000 đ đổi voucher',
                ].map((text) => (
                  <span key={`${loop}-${text}`} className="inline-flex items-center gap-2.5 whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-lime-ball shrink-0" aria-hidden="true" />
                    <span>{text}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        </div>

        {/* SECTION 2: 3 BRANCHES */}
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-brand">
                Cụm sân tiêu chuẩn
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
                Hệ thống cụm sân tại CourtLine
              </h2>
              <p className="text-sm text-ink-secondary max-w-2xl">
                Đồng bộ mặt sân tiêu chuẩn thi đấu, khu thuê vợt Carbon T700 và đội ngũ huấn luyện viên chứng chỉ quốc tế.
              </p>
            </div>
            <Link
              to="/demo/availability"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control border border-line bg-surface hover:border-brand hover:text-brand text-sm font-semibold text-ink transition-colors duration-150 shrink-0"
            >
              <span>So sánh khung trống các chi nhánh</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {branches.map((b) => {
              const bCourts = courts.filter((c) => c.branchId === b.id);
              const vipCount = bCourts.filter((c) => c.courtTypeId === 'ct-vip').length;
              const stdCount = bCourts.filter((c) => c.courtTypeId === 'ct-std').length;
              const branchImg = `/branch-${b.code.toLowerCase()}.png`;

              return (
                <article
                  key={b.id}
                  className="group card-surface overflow-hidden flex flex-col interactive-lift hover:shadow-elevated transition-shadow duration-200"
                >
                  {/* Visual Court Photo Header */}
                  <div className="h-56 bg-[#073B2A] relative overflow-hidden">
                    <img
                      src={branchImg}
                      alt={b.name}
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fallback) {
                          e.currentTarget.dataset.fallback = '1';
                          e.currentTarget.src = '/hero.png';
                        }
                      }}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#073B2A]/95 via-[#073B2A]/30 to-black/20"
                      aria-hidden="true"
                    />

                    <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 z-10">
                      <span className="px-2.5 py-1 rounded-control bg-black/45 backdrop-blur-sm border border-white/15 text-white text-[11px] font-semibold num-tabular">
                        Mã cụm: {b.code}
                      </span>
                      <span className="px-2.5 py-1 rounded-control bg-lime-ball text-ink text-xs font-bold num-tabular shadow-sm">
                        {bCourts.length} sân sẵn sàng
                      </span>
                    </div>

                    <div className="absolute bottom-3.5 left-4 right-4 z-10 space-y-1">
                      <h3 className="text-xl font-bold text-white leading-tight">{b.name}</h3>
                      <p className="text-xs text-white/85 flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-lime-ball shrink-0" aria-hidden="true" />
                        <span className="truncate">{b.address}</span>
                      </p>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4 bg-surface">
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-2.5 rounded-control bg-surface-muted/70 border border-line/80">
                          <span className="block text-[11px] text-ink-secondary">Loại sân</span>
                          <span className="block text-xs font-bold text-ink mt-0.5 num-tabular">
                            {stdCount} Chuẩn · {vipCount} VIP
                          </span>
                        </div>
                        <div className="p-2.5 rounded-control bg-surface-muted/70 border border-line/80">
                          <span className="block text-[11px] text-ink-secondary flex items-center gap-1">
                            <Clock className="w-3 h-3 text-brand" aria-hidden="true" />
                            Giờ mở cửa
                          </span>
                          <span className="block text-xs font-bold text-ink mt-0.5 num-tabular">
                            {b.openTime} – {b.closeTime}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-ink-secondary leading-relaxed">{b.description}</p>
                    </div>

                    <div className="pt-3.5 border-t border-line flex items-center justify-between gap-3">
                      <div>
                        <span className="block text-[11px] text-ink-secondary">Giá chỉ từ</span>
                        <span className="text-base font-bold text-brand num-tabular">
                          {formatVND(b.minPricePerHour)}
                          <span className="text-xs font-medium text-ink-secondary">/giờ</span>
                        </span>
                      </div>
                      <Button
                        variant="primary"
                        size="sm"
                        rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/demo/availability?branch=${b.id}`)}
                      >
                        Đặt sân ngay
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* SECTION 3: 3-STEP BOOKING WORKFLOW */}
        <section className="bg-surface border-y border-line py-14">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-8">
            <div className="space-y-1.5 max-w-2xl">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-brand">
                Đặt sân trong 3 bước
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
                Quy trình đặt sân 3 bước rõ ràng
              </h2>
              <p className="text-sm text-ink-secondary">
                Không cần tự dò từng mã sân lẻ — chỉ chọn loại sân và khung giờ mong muốn, hệ thống lo phần còn lại.
              </p>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  num: '01',
                  step: 'Bước 1',
                  icon: Calendar,
                  title: 'Chọn loại sân & khung 30 phút',
                  desc: 'Xem ngay số lượng sân còn trống theo từng khung 30 phút và bảng bóc tách giá chi tiết khi vắt qua giờ cao điểm.',
                },
                {
                  num: '02',
                  step: 'Bước 2',
                  icon: Sparkles,
                  title: 'Thêm HLV, dịch vụ & giữ chỗ 15 phút',
                  desc: 'Tùy chọn thuê kèm HLV chi nhánh, đặt trước vợt Carbon hoặc nước uống. Áp voucher tích điểm trực tiếp vào đơn.',
                },
                {
                  num: '03',
                  step: 'Bước 3',
                  icon: ShieldCheck,
                  title: 'Nhận mã sân tự động & QR Check-in',
                  desc: 'Thanh toán online nhận ngay mã sân cố định (như Q1-04) và mã QR check-in tại quầy, hoặc chọn thanh toán tại sân.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.step}
                    className="card-surface p-6 space-y-4 border-t-4 border-t-brand interactive-lift hover:shadow-elevated transition-shadow duration-200"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-control bg-[#073B2A] text-lime-ball text-xs font-bold flex items-center justify-center num-tabular">
                          {item.num}
                        </span>
                        <span className="text-xs font-bold uppercase tracking-wider text-brand">
                          {item.step}
                        </span>
                      </div>
                      <span className="w-8 h-8 rounded-control bg-brand-soft text-brand flex items-center justify-center">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-ink leading-snug">{item.title}</h3>
                      <p className="text-xs text-ink-secondary leading-relaxed">{item.desc}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* SECTION 4: UPCOMING DOUBLES TOURNAMENTS */}
        <section className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-brand">
                Cộng đồng & Giải đấu
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
                Giải đấu Đôi cộng đồng tại chi nhánh
              </h2>
              <p className="text-sm text-ink-secondary max-w-2xl">
                Thể thức Đôi loại trực tiếp miễn phí lệ phí tham gia, kết nối cộng đồng người chơi tại từng cụm sân.
              </p>
            </div>
            <Link
              to="/tournaments"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control border border-line bg-surface hover:border-brand hover:text-brand text-sm font-semibold text-ink transition-colors duration-150 shrink-0"
            >
              <span>Xem tất cả giải đấu</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {openTournaments.map((trn) => {
              const branch = branches.find((b) => b.id === trn.branchId);
              const approvedOrPending = trn.teams.filter((t) => t.status !== 'rejected').length;
              return (
                <article
                  key={trn.id}
                  className="card-surface overflow-hidden flex flex-col justify-between interactive-lift hover:shadow-elevated transition-shadow duration-200"
                >
                  <div className="bg-[#073B2A] px-6 py-4 text-white space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <StatusBadge status={trn.status} />
                      <span className="text-xs font-medium text-white/85 inline-flex items-center gap-1.5 num-tabular">
                        <Calendar className="w-3.5 h-3.5 text-lime-ball shrink-0" aria-hidden="true" />
                        {formatDateVN(trn.tournamentDate)} · {branch?.name}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white leading-snug">{trn.name}</h3>
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between gap-5 bg-surface">
                    <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                      {trn.formatDescription}
                    </p>

                    <div className="p-3.5 rounded-control bg-surface-muted/70 border border-line/80 space-y-2">
                      <div className="flex items-center justify-between text-xs num-tabular">
                        <span className="text-ink-secondary font-medium inline-flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-brand shrink-0" aria-hidden="true" />
                          Số đội đăng ký
                        </span>
                        <span className="font-bold text-ink">
                          {approvedOrPending}/{trn.maxTeams} đội · Miễn phí tham gia
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-control bg-line overflow-hidden">
                        <div
                          className="h-full bg-brand rounded-control"
                          style={{ width: `${Math.min(100, (approvedOrPending / trn.maxTeams) * 100)}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-3.5 border-t border-line flex items-center justify-between gap-3">
                      <span className="text-xs text-ink-secondary num-tabular">
                        Hạn đăng ký: <strong className="text-ink">{formatDateVN(trn.registrationDeadline)}</strong>
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                        className="whitespace-nowrap shrink-0"
                        onClick={() => navigate(`/tournaments/${trn.id}`)}
                      >
                        Chi tiết & Đăng ký
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   2. TRA CỨU SÂN MẪU (/demo/availability) — Mode: Operate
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
interface RuleNote {
  title: string;
  detail: string;
}

interface RulesView {
  source: string;
  edition: string;
  content: {
    highlights: string[];
    sections: { id: string; title: string; paragraphs: string[]; notes: RuleNote[] }[];
    courtZones: Record<CourtZoneKey, RuleNote>;
  };
}

export const RulesPage: React.FC = () => {
  const navigate = useNavigate();
  const query = useJson<RulesView>('/rules');
  const rules = query.data;

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10">
      <DataPanel {...query} empty={!rules?.content.sections.length}>
        {rules && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <aside className="lg:col-span-3 lg:sticky lg:top-[88px] space-y-4">
              <div className="card-surface p-4 space-y-3">
                <p className="text-xs font-bold text-ink">Mục lục tra cứu nhanh</p>
                <nav aria-label="Mục lục luật chơi" className="space-y-1">
                  {rules.content.sections.map(section => (
                    <a
                      key={section.id}
                      href={`#${section.id}`}
                      className="block px-3 py-2 rounded-control text-xs font-medium text-ink-secondary hover:text-brand hover:bg-brand-soft/50 transition-colors duration-150"
                    >
                      {section.title}
                    </a>
                  ))}
                </nav>
              </div>

              <div className="rounded-card bg-[#073B2A] text-white p-5 space-y-3 border border-[#125841]">
                <div className="flex items-center gap-2 text-lime-ball text-xs font-bold">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Nhớ nhanh trong 30 giây</span>
                </div>
                <ul className="space-y-2 text-xs text-white/90 leading-relaxed list-disc pl-4">
                  {rules.content.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}
                </ul>
              </div>
            </aside>

            <article className="lg:col-span-9 space-y-10 max-w-[70ch]">
              <header className="space-y-3 border-b border-line pb-6">
                <h1 className="text-3xl sm:text-[34px] font-bold text-ink leading-tight">
                  Cẩm nang Luật chơi Pickleball Chuẩn Thi Đấu
                </h1>
                <p className="text-base text-ink-secondary leading-relaxed">
                  Tóm tắt tiếng Việt các quy tắc cốt lõi.{' '}
                  <a href={rules.source} className="font-semibold text-brand underline">
                    USA Pickleball Official Rulebook · Ấn bản {rules.edition}
                  </a>
                </p>
              </header>

              {rules.content.sections.map(section => (
                <section key={section.id} id={section.id} className="scroll-mt-24 space-y-4">
                  <h2 className="text-xl font-bold text-ink">{section.title}</h2>
                  {section.paragraphs.map(paragraph => (
                    <p key={paragraph} className="text-base text-ink leading-[1.7]">{paragraph}</p>
                  ))}
                  {section.id === 'diagram' && <PickleballCourtSvg zones={rules.content.courtZones} />}
                  {section.id === 'scoring' && (
                    <div className="card-surface p-5 space-y-2 text-sm">
                      {section.notes.map(note => (
                        <p className="text-ink-secondary" key={note.title}>
                          <strong className="text-ink">{note.title}.</strong> {note.detail}
                        </p>
                      ))}
                    </div>
                  )}
                  {section.id === 'faults' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {section.notes.map(note => (
                        <div key={note.title} className="card-surface p-4 space-y-1.5">
                          <h3 className="text-sm font-bold text-ink">{note.title}</h3>
                          <p className="text-xs text-ink-secondary leading-relaxed">{note.detail}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ))}

              <div className="card-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-brand-soft/50 border-[#B8DFCE]">
                <div>
                  <h3 className="text-base font-bold text-ink">Đã nắm vững luật chơi?</h3>
                  <p className="text-xs text-ink-secondary mt-0.5">Tra cứu sân còn trống để lên lịch chơi thử.</p>
                </div>
                <Button variant="primary" className="whitespace-nowrap shrink-0" onClick={() => navigate('/availability')}>
                  Tra cứu sân trống ngay
                </Button>
              </div>
            </article>
          </div>
        )}
      </DataPanel>
    </div>
  );
};
