import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Plus,
  QrCode,
  RefreshCw,
  Repeat,
  Search,
  Sparkles,
  Ticket,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TODAY_STR } from '../data/mockData';
import {
  Booking,
  Order,
  OrderLineItem,
  RecurringSeries,
  RecurringSessionItem,
} from '../types/domain';
import {
  addMinutesToTime,
  calculateDetailedQuote,
  formatDateVN,
  formatVND,
  generateHalfHourSlots,
  getVietnameseWeekday,
  timeToMinutes,
} from '../utils/format';
import {
  Button,
  HoldCountdown,
  InlineBanner,
  RadioCardGroup,
  SelectInput,
  StatCard,
  StatusBadge,
  Stepper,
  Tabs,
  TextInput,
  Timeline,
} from '../components/ui/Primitives';
import {
  ConfirmModal,
  Drawer,
  EmptyStateBox,
  ErrorStateScreen,
  Modal,
  PageStateBoundary,
} from '../components/ui/Overlays';
import { VoucherPickerModal } from '../components/domain/VoucherPickerModal';

/* =========================================================
   1. CUSTOMER ĐẶT SÂN LẺ (/bookings/new) — Wizard 4 bước + Cột phải dính
========================================================= */
export const NewBookingWizardPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    role,
    currentUser,
    branches,
    courtTypes,
    courts,
    bookings,
    setBookings,
    orders,
    setOrders,
    coaches,
    services,
    priceRules,
    customerVouchers,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1 state
  const [branchId, setBranchId] = useState(searchParams.get('branch') || 'b-q1');
  const [courtTypeId, setCourtTypeId] = useState(searchParams.get('type') || 'ct-vip');
  const [date, setDate] = useState(searchParams.get('date') || TODAY_STR);
  const [startTime, setStartTime] = useState(searchParams.get('time') || '18:00');
  const [durationMinutes, setDurationMinutes] = useState(Number(searchParams.get('duration')) || 90);
  const [courtCount, setCourtCount] = useState(Number(searchParams.get('courts')) || 1);

  // Step 2 state (Coach + Services)
  const [selectedCoachId, setSelectedCoachId] = useState<string>('');
  const [coachDuration, setCoachDuration] = useState(60); // min 60m, multiples of 30m
  const [serviceQty, setServiceQty] = useState<Record<string, number>>({});

  // Step 3 state (Payment & Voucher & Outcome Scenario)
  const [paymentMethod, setPaymentMethod] = useState<'online' | 'at_court'>('online');
  const [voucherCode, setVoucherCode] = useState<string | null>(null);
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [outcomeMode, setOutcomeMode] = useState<'success' | 'conflict_409' | 'expired_hold'>('success');

  // Step 4 created record
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);

  const endTime = addMinutesToTime(startTime, durationMinutes);
  const branch = branches.find((b) => b.id === branchId) || branches[0];
  const courtType = courtTypes.find((ct) => ct.id === courtTypeId) || courtTypes[0];

  // Auto-find free courts of selected type (Customer never picks raw court code!)
  const freeCourts = useMemo(() => {
    const sMin = timeToMinutes(startTime);
    const eMin = sMin + durationMinutes;
    return courts.filter((c) => {
      if (c.branchId !== branchId || c.courtTypeId !== courtTypeId || c.status !== 'ready') return false;
      const overlapped = bookings.some(
        (b) =>
          b.date === date &&
          b.courtId === c.id &&
          !['cancelled', 'expired', 'no-show'].includes(b.status) &&
          timeToMinutes(b.startTime) < eMin &&
          timeToMinutes(b.endTime) > sMin
      );
      return !overlapped;
    });
  }, [courts, bookings, branchId, courtTypeId, date, startTime, durationMinutes]);

  const courtQuote = useMemo(
    () =>
      calculateDetailedQuote({
        branchId,
        courtTypeId,
        date,
        startTime,
        durationMinutes,
        courtCount,
        priceRules,
      }),
    [branchId, courtTypeId, date, startTime, durationMinutes, courtCount, priceRules]
  );

  const branchCoaches = coaches.filter((c) => c.branchId === branchId && c.isActive);
  const pickedCoach = branchCoaches.find((c) => c.id === selectedCoachId);
  const coachFee = pickedCoach ? Math.round((pickedCoach.pricePerHour * coachDuration) / 60) : 0;

  const branchServices = services.filter((s) => s.branchConfigs[branchId]?.enabled);
  const serviceFee = branchServices.reduce((sum, sv) => {
    const q = serviceQty[sv.id] || 0;
    const p = sv.branchConfigs[branchId]?.price || sv.defaultPrice;
    return sum + q * p;
  }, 0);

  const grossSubtotal = courtQuote.totalCourtFee + coachFee + serviceFee;
  const activeVoucher = customerVouchers.find((v) => v.code === voucherCode);
  const discount =
    activeVoucher && grossSubtotal >= activeVoucher.minOrderAmount
      ? Math.min(activeVoucher.discountAmount, grossSubtotal)
      : 0;
  const netTotal = Math.max(0, grossSubtotal - discount);

  const handleConfirmWizard = () => {
    if (role === 'Guest') {
      addToast('Vui lòng đăng nhập để xác nhận đặt sân', 'info');
      navigate('/login');
      return;
    }

    if (outcomeMode !== 'success') {
      setStep(4);
      return;
    }

    const assignedCourt = freeCourts[0] || courts.find((c) => c.branchId === branchId) || courts[0];
    const bkCode = `BK-2612-${Math.floor(130 + Math.random() * 850)}`;
    const ordId = `ord-${Date.now()}`;
    const ordCode = `ORD-2612-${Math.floor(200 + Math.random() * 790)}`;

    const orderItems: OrderLineItem[] = [
      {
        id: `oi-c-${Date.now()}`,
        name: `Phí ${courtType.name} (${startTime}–${endTime} · ${courtCount} sân)`,
        type: 'court',
        quantity: (durationMinutes / 60) * courtCount,
        unit: 'giờ',
        unitPrice: Math.round(courtQuote.totalCourtFee / ((durationMinutes / 60) * courtCount)),
        subtotal: courtQuote.totalCourtFee,
        fulfillmentStatus: 'included',
      },
    ];

    if (pickedCoach) {
      orderItems.push({
        id: `oi-ch-${Date.now()}`,
        name: `${pickedCoach.name} (${coachDuration} phút)`,
        type: 'coach',
        quantity: coachDuration / 60,
        unit: 'giờ',
        unitPrice: pickedCoach.pricePerHour,
        subtotal: coachFee,
        fulfillmentStatus: 'confirmed_available',
      });
    }

    branchServices.forEach((sv, idx) => {
      const q = serviceQty[sv.id] || 0;
      if (q > 0) {
        const price = sv.branchConfigs[branchId]?.price || sv.defaultPrice;
        orderItems.push({
          id: `oi-sv-${Date.now()}-${idx}`,
          name: sv.name,
          type: sv.category,
          serviceId: sv.id,
          quantity: q,
          returnedQuantity: 0,
          unit: sv.unit,
          unitPrice: price,
          subtotal: q * price,
          fulfillmentStatus: 'pending_confirm',
        });
      }
    });

    const newOrd: Order = {
      id: ordId,
      code: ordCode,
      branchId,
      type: 'main',
      bookingCode: bkCode,
      customerId: currentUser?.id,
      customerName: currentUser?.name || 'Nguyễn Minh Quân',
      customerPhone: currentUser?.phone || '0908 112 233',
      createdAt: '07/12/2026 15:42',
      items: orderItems,
      subtotal: grossSubtotal,
      voucherCode: discount > 0 ? voucherCode || undefined : undefined,
      voucherDiscount: discount,
      totalDue: netTotal,
      paidAmount: 0,
      refundedAmount: 0,
      paymentStatus: 'unpaid',
      events: [],
    };

    const newBk: Booking = {
      id: `bk-${Date.now()}`,
      code: bkCode,
      branchId,
      courtTypeId,
      courtId: assignedCourt.id,
      customerId: currentUser?.id,
      customerName: currentUser?.name || 'Nguyễn Minh Quân',
      customerPhone: currentUser?.phone || '0908 112 233',
      date,
      startTime,
      endTime,
      durationMinutes,
      courtCount,
      coachId: pickedCoach?.id,
      coachStartTime: pickedCoach ? startTime : undefined,
      coachDurationMinutes: pickedCoach ? coachDuration : undefined,
      status: paymentMethod === 'online' ? 'held' : 'confirmed',
      paymentMethod,
      holdExpiresAt: paymentMethod === 'online' ? Date.now() + 15 * 60 * 1000 : undefined,
      orderId: ordId,
      courtFee: courtQuote.totalCourtFee,
      totalEstimate: netTotal,
      timeline: [
        {
          time: '07/12/2026 15:42',
          label:
            paymentMethod === 'online'
              ? `Giữ sân 15 phút chờ thanh toán — Dự kiến phân sân ${assignedCourt.code}`
              : `Xác nhận đặt sân thanh toán tại quầy — Phân sân ${assignedCourt.code}`,
          actor: currentUser?.name || 'Khách hàng',
        },
      ],
    };

    newOrd.bookingId = newBk.id;

    setOrders((prev) => [newOrd, ...prev]);
    setBookings((prev) => [newBk, ...prev]);
    setCreatedBooking(newBk);
    setStep(4);
    addToast(`Đã khởi tạo Booking ${bkCode}`, 'success');
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="space-y-3">
          <h1 className="text-[28px] font-semibold text-ink">Đặt sân Pickleball trực tuyến</h1>
          <Stepper
            steps={['1. Chọn lịch & loại sân', '2. Thêm HLV & dịch vụ', '3. Xem lại & thanh toán', '4. Kết quả']}
            currentStep={step}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 8 COLS: WIZARD STEPS */}
          <div className="lg:col-span-8 space-y-6">
            {step === 1 && (
              <section className="card-surface p-6 space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-ink">Bước 1 — Chọn chi nhánh, loại sân & khung giờ</h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Khách hàng không cần chọn mã sân lẻ — hệ thống tự động phân sân tốt nhất cùng loại sau khi xác nhận.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <SelectInput
                    label="Chi nhánh"
                    value={branchId}
                    onChange={(e) => {
                      setBranchId(e.target.value);
                      setSelectedCoachId('');
                    }}
                    options={branches.map((b) => ({ value: b.id, label: b.name }))}
                  />
                  <SelectInput
                    label="Loại sân"
                    value={courtTypeId}
                    onChange={(e) => setCourtTypeId(e.target.value)}
                    options={courtTypes.map((ct) => ({ value: ct.id, label: ct.name }))}
                  />
                  <div>
                    <label htmlFor="wiz-date" className="block text-sm font-medium text-ink mb-1.5">
                      Ngày chơi
                    </label>
                    <input
                      id="wiz-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full h-10 rounded-control border border-line px-3 text-sm num-tabular bg-surface"
                    />
                  </div>
                  <SelectInput
                    label="Số lượng sân"
                    value={String(courtCount)}
                    onChange={(e) => setCourtCount(Number(e.target.value))}
                    options={[
                      { value: '1', label: '1 sân' },
                      { value: '2', label: '2 sân' },
                    ]}
                  />
                  <SelectInput
                    label="Giờ bắt đầu"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    options={generateHalfHourSlots('06:00', '21:00').map((s) => ({ value: s, label: s }))}
                  />
                  <SelectInput
                    label="Thời lượng (Bội số 30 phút)"
                    value={String(durationMinutes)}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    options={[
                      { value: '60', label: '60 phút' },
                      { value: '90', label: '90 phút' },
                      { value: '120', label: '120 phút' },
                      { value: '150', label: '150 phút' },
                    ]}
                  />
                </div>

                {/* Live Availability Banner */}
                {freeCourts.length >= courtCount ? (
                  <InlineBanner
                    tone="success"
                    title={`Khả dụng ngay: Còn ${freeCourts.length} ${courtType.name} trống trong khung ${startTime}–${endTime}`}
                    description="Mã sân cụ thể sẽ được hệ thống khóa và hiển thị ngay khi hoàn tất bước xác nhận."
                  />
                ) : (
                  <InlineBanner
                    tone="danger"
                    title={`Khung ${startTime}–${endTime} không đủ ${courtCount} sân trống`}
                    description="Vui lòng đổi giờ bắt đầu sang khung lân cận (ví dụ 19:30 hoặc 08:30) hoặc đổi loại sân."
                  />
                )}

                <div className="flex justify-end pt-2">
                  <Button
                    variant="primary"
                    disabled={freeCourts.length < courtCount}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => setStep(2)}
                  >
                    Tiếp tục: Chọn HLV & Dịch vụ
                  </Button>
                </div>
              </section>
            )}

            {step === 2 && (
              <section className="card-surface p-6 space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-ink">Bước 2 — Thuê kèm Huấn luyện viên & Dịch vụ (Tùy chọn)</h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    HLV đặt tối thiểu 60 phút, tính theo block 30 phút nằm trong khoảng thời gian đặt sân ({startTime}–{endTime}).
                  </p>
                </div>

                {/* Coaches List */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-ink">Huấn luyện viên tại {branch.name}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {branchCoaches.map((ch) => {
                      const isBusy = Object.keys(ch.bookedSlots).some((k) => k.endsWith(startTime));
                      const isSelected = selectedCoachId === ch.id;
                      return (
                        <div
                          key={ch.id}
                          className={`p-4 rounded-control border transition-colors duration-150 ${
                            isBusy
                              ? 'opacity-55 bg-surface-muted border-line'
                              : isSelected
                              ? 'border-brand bg-brand-soft/50'
                              : 'border-line bg-surface'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <span className="w-10 h-10 rounded-full bg-[#073B2A] text-lime-ball text-xs font-bold flex items-center justify-center shrink-0">
                                {ch.avatarInitials}
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-ink">{ch.name}</p>
                                <p className="text-[11px] text-ink-secondary">{ch.certification}</p>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-brand num-tabular">
                              {formatVND(ch.pricePerHour)}/h
                            </span>
                          </div>
                          <p className="text-xs text-ink-secondary mt-2">{ch.specialty}</p>

                          <div className="mt-3 pt-2.5 border-t border-line flex items-center justify-between">
                            {isBusy ? (
                              <span className="text-xs font-medium text-state-warning">
                                Đang bận lịch ca {startTime}
                              </span>
                            ) : (
                              <>
                                <span className="text-xs text-state-success font-medium">Lịch rảnh phù hợp</span>
                                <Button
                                  size="sm"
                                  variant={isSelected ? 'primary' : 'secondary'}
                                  onClick={() => setSelectedCoachId(isSelected ? '' : ch.id)}
                                >
                                  {isSelected ? 'Đã chọn HLV' : 'Chọn HLV'}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {pickedCoach && (
                    <div className="p-3.5 rounded-control bg-brand-soft/50 border border-[#B8DFCE] max-w-xs">
                      <SelectInput
                        label="Thời lượng tập cùng HLV (tối thiểu 60 phút)"
                        value={String(coachDuration)}
                        onChange={(e) => setCoachDuration(Number(e.target.value))}
                        options={[60, 90, 120]
                          .filter((m) => m <= durationMinutes)
                          .map((m) => ({
                            value: String(m),
                            label: `${m} phút (${formatVND((pickedCoach.pricePerHour * m) / 60)})`,
                          }))}
                      />
                    </div>
                  )}
                </div>

                {/* Services Counters */}
                <div className="space-y-3 pt-2 border-t border-line">
                  <h3 className="text-sm font-bold text-ink">Đặt trước Dụng cụ & Nước uống tại sân</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {branchServices.map((sv) => {
                      const price = sv.branchConfigs[branchId]?.price || sv.defaultPrice;
                      const qty = serviceQty[sv.id] || 0;
                      return (
                        <div
                          key={sv.id}
                          className="p-3.5 rounded-control border border-line bg-canvas flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-sm font-semibold text-ink">{sv.name}</p>
                            <p className="text-xs text-ink-secondary num-tabular">
                              {formatVND(price)} / {sv.unit}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setServiceQty((q) => ({ ...q, [sv.id]: Math.max(0, (q[sv.id] || 0) - 1) }))
                              }
                              className="w-8 h-8 rounded-control border border-line bg-surface font-bold cursor-pointer"
                            >
                              −
                            </button>
                            <span className="w-6 text-center text-sm font-semibold num-tabular">{qty}</span>
                            <button
                              type="button"
                              onClick={() => setServiceQty((q) => ({ ...q, [sv.id]: (q[sv.id] || 0) + 1 }))}
                              className="w-8 h-8 rounded-control border border-line bg-surface font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Button variant="secondary" onClick={() => setStep(1)}>
                    Quay lại Bước 1
                  </Button>
                  <Button
                    variant="primary"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => setStep(3)}
                  >
                    Tiếp tục: Xem lại & Thanh toán
                  </Button>
                </div>
              </section>
            )}

            {step === 3 && (
              <section className="card-surface p-6 space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-ink">Bước 3 — Phương thức thanh toán & Ưu đãi</h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Kiểm tra lại các block khung giờ và chọn hình thức giữ sân phù hợp.
                  </p>
                </div>

                <RadioCardGroup
                  name="booking_pay_method"
                  value={paymentMethod}
                  onChange={(v) => setPaymentMethod(v as 'online' | 'at_court')}
                  options={[
                    {
                      value: 'online',
                      title: 'Thanh toán online (Giữ sân 15 phút)',
                      badge: 'Khuyên dùng',
                      description:
                        'Hệ thống khóa giữ sân ngay trong 15 phút để bạn quét QR hoặc thanh toán thẻ qua cổng Sandbox.',
                    },
                    {
                      value: 'at_court',
                      title: 'Thanh toán tại quầy lễ tân',
                      badge: 'Thu trước Check-in',
                      description:
                        'Bạn cần đến sớm 10 phút và thanh toán đủ 100% Order tại quầy trước khi nhân viên mở sân Check-in.',
                    },
                  ]}
                />

                {paymentMethod === 'online' && <HoldCountdown initialSeconds={900} />}

                {/* Voucher Box */}
                <div className="p-4 rounded-control bg-canvas border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">Voucher ưu đãi của bạn</p>
                    <p className="text-xs text-ink-secondary">
                      {voucherCode
                        ? `Đang áp dụng mã ${voucherCode} (Giảm ${formatVND(discount)})`
                        : 'Mỗi đơn đặt sân được áp dụng tối đa 01 voucher đủ điều kiện.'}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Ticket className="w-4 h-4" />}
                    onClick={() => setVoucherModalOpen(true)}
                  >
                    {voucherCode ? 'Đổi voucher khác' : 'Chọn voucher có sẵn'}
                  </Button>
                </div>

                {/* Outcome Scenario Selector for UX Demo Testing */}
                <div className="p-3.5 rounded-control bg-surface-muted border border-line space-y-2">
                  <p className="text-xs font-semibold text-ink-secondary">
                    Chế độ mô phỏng kết quả Bước 4 (Dành cho kiểm thử luồng UX):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ['success', 'Đặt thành công & Cấp mã sân'],
                        ['conflict_409', 'Lỗi 409: Vừa có người đặt trước'],
                        ['expired_hold', 'Hết hạn giữ sân 15 phút'],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setOutcomeMode(mode)}
                        className={`px-3 py-1.5 rounded-control text-xs font-medium border cursor-pointer ${
                          outcomeMode === mode
                            ? 'bg-brand text-white border-brand'
                            : 'bg-surface text-ink border-line'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Button variant="secondary" onClick={() => setStep(2)}>
                    Quay lại Bước 2
                  </Button>
                  <Button variant="primary" size="lg" onClick={handleConfirmWizard}>
                    Xác nhận đặt sân ({formatVND(netTotal)})
                  </Button>
                </div>
              </section>
            )}

            {step === 4 && (
              <section className="card-surface p-8 space-y-6">
                {outcomeMode === 'conflict_409' ? (
                  <div className="text-center max-w-lg mx-auto space-y-4">
                    <div className="w-14 h-14 rounded-full bg-state-warning-bg text-state-warning mx-auto flex items-center justify-center">
                      <AlertTriangle className="w-7 h-7" aria-hidden="true" />
                    </div>
                    <h2 className="text-xl font-bold text-ink">409 — Vừa có người đặt trước khung giờ này</h2>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      Sân trống cuối cùng của khung <strong>{startTime}–{endTime}</strong> vừa được khách khác giữ chỗ thành công cách đây vài giây. Chọn nhanh một trong các khung trống liền kề dưới đây:
                    </p>
                    <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                      {['19:30', '20:00', '08:30'].map((alt) => (
                        <Button
                          key={alt}
                          variant="secondary"
                          onClick={() => {
                            setStartTime(alt);
                            setOutcomeMode('success');
                            setStep(3);
                          }}
                        >
                          Đổi sang khung {alt}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : outcomeMode === 'expired_hold' ? (
                  <div className="text-center max-w-lg mx-auto space-y-4">
                    <div className="w-14 h-14 rounded-full bg-state-danger-bg text-state-danger mx-auto flex items-center justify-center">
                      <Clock className="w-7 h-7" aria-hidden="true" />
                    </div>
                    <h2 className="text-xl font-bold text-ink">Phiên giữ sân 15 phút đã hết hạn</h2>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      Do quá 15 phút chưa nhận được xác nhận thanh toán, hệ thống đã tự động giải phóng sân để phục vụ khách khác.
                    </p>
                    <Button
                      variant="primary"
                      onClick={() => {
                        setOutcomeMode('success');
                        setStep(1);
                      }}
                    >
                      Kiểm tra lại sân trống & Đặt lại
                    </Button>
                  </div>
                ) : (
                  createdBooking && (
                    <div className="space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-state-success-bg text-state-success flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                          </div>
                          <div>
                            <h2 className="text-xl font-bold text-ink">
                              {createdBooking.status === 'held'
                                ? 'Đã giữ sân thành công — Chờ thanh toán'
                                : 'Đặt sân thành công'}
                            </h2>
                            <p className="text-xs text-ink-secondary num-tabular mt-0.5">
                              Mã Booking: <strong className="text-ink">{createdBooking.code}</strong>
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={createdBooking.status} />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                        <div className="sm:col-span-8 space-y-3 text-sm">
                          <div className="p-4 rounded-control bg-brand-soft/60 border border-[#B8DFCE] flex items-center justify-between">
                            <div>
                              <span className="text-xs text-ink-secondary block">Mã sân được hệ thống phân bổ</span>
                              <span className="text-2xl font-bold text-brand num-tabular">
                                {courts.find((c) => c.id === createdBooking.courtId)?.code}
                              </span>
                            </div>
                            <span className="text-xs font-semibold text-brand">{courtType.name}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-3 text-xs num-tabular">
                            <div className="p-3 rounded-control bg-canvas border border-line">
                              <span className="text-ink-secondary block">Chi nhánh</span>
                              <strong className="text-ink">{branch.name}</strong>
                            </div>
                            <div className="p-3 rounded-control bg-canvas border border-line">
                              <span className="text-ink-secondary block">Khung giờ</span>
                              <strong className="text-ink">
                                {createdBooking.startTime}–{createdBooking.endTime} ({formatDateVN(createdBooking.date)})
                              </strong>
                            </div>
                          </div>
                        </div>

                        {/* Authored Check-in QR SVG */}
                        <div className="sm:col-span-4 flex flex-col items-center p-4 rounded-control border border-line bg-canvas">
                          <svg
                            viewBox="0 0 120 120"
                            className="w-28 h-28"
                            role="img"
                            aria-label={`Mã QR Check-in cho ${createdBooking.code}`}
                          >
                            <rect width="120" height="120" rx="8" fill="#FFFFFF" />
                            <rect x="12" y="12" width="30" height="30" fill="none" stroke="#0F1F1A" strokeWidth="6" />
                            <rect x="21" y="21" width="12" height="12" fill="#0B6E4F" />
                            <rect x="78" y="12" width="30" height="30" fill="none" stroke="#0F1F1A" strokeWidth="6" />
                            <rect x="87" y="21" width="12" height="12" fill="#0B6E4F" />
                            <rect x="12" y="78" width="30" height="30" fill="none" stroke="#0F1F1A" strokeWidth="6" />
                            <rect x="21" y="87" width="12" height="12" fill="#0B6E4F" />
                            <rect x="52" y="16" width="8" height="8" fill="#0F1F1A" />
                            <rect x="52" y="32" width="16" height="8" fill="#0F1F1A" />
                            <rect x="48" y="52" width="24" height="16" fill="#0B6E4F" />
                            <rect x="80" y="54" width="10" height="22" fill="#0F1F1A" />
                            <rect x="54" y="82" width="14" height="14" fill="#0F1F1A" />
                            <rect x="78" y="86" width="28" height="10" fill="#0F1F1A" />
                            <rect x="92" y="100" width="14" height="8" fill="#0B6E4F" />
                          </svg>
                          <span className="text-[11px] font-semibold text-ink-secondary mt-2 num-tabular">
                            QR Check-in tại quầy
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-line">
                        <Button
                          variant="secondary"
                          onClick={() => navigate(`/bookings/${createdBooking.id}`)}
                        >
                          Xem chi tiết Booking
                        </Button>
                        {createdBooking.status === 'held' && (
                          <Button
                            variant="primary"
                            onClick={() => navigate(`/orders/${createdBooking.orderId}/payment`)}
                          >
                            Thanh toán ngay ({formatVND(createdBooking.totalEstimate)})
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                )}
              </section>
            )}
          </div>

          {/* RIGHT 4 COLS: STICKY SUMMARY & PRICE QUOTE */}
          <aside className="lg:col-span-4 lg:sticky lg:top-[88px]">
            <div className="card-surface p-6 space-y-4">
              <h2 className="text-base font-semibold text-ink border-b border-line pb-3">
                Tóm tắt & Giá tạm tính
              </h2>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Chi nhánh</span>
                  <span className="font-semibold text-ink">{branch.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Loại sân</span>
                  <span className="font-semibold text-ink">
                    {courtType.name} × {courtCount}
                  </span>
                </div>
                <div className="flex justify-between num-tabular">
                  <span className="text-ink-secondary">Lịch đặt</span>
                  <span className="font-semibold text-ink">
                    {startTime}–{endTime} · {formatDateVN(date)}
                  </span>
                </div>
              </div>

              {/* Block breakdown */}
              <div className="rounded-control bg-canvas border border-line p-3 space-y-1.5 text-xs num-tabular">
                <p className="font-semibold text-ink-secondary">Phí sân theo block 30 phút:</p>
                {courtQuote.blocks.map((b) => (
                  <div key={b.startTime} className="flex justify-between">
                    <span>
                      {b.startTime}–{b.endTime}
                    </span>
                    <span className="font-medium">{formatVND(b.blockTotal)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-xs num-tabular pt-2 border-t border-line">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Tổng phí sân</span>
                  <span className="font-semibold">{formatVND(courtQuote.totalCourtFee)}</span>
                </div>
                {coachFee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Phí HLV ({coachDuration}p)</span>
                    <span className="font-semibold">{formatVND(coachFee)}</span>
                  </div>
                )}
                {serviceFee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Dịch vụ đặt kèm</span>
                    <span className="font-semibold">{formatVND(serviceFee)}</span>
                  </div>
                )}
                {discount > 0 && (
                  <div className="flex justify-between text-state-success font-semibold">
                    <span>Giảm Voucher ({voucherCode})</span>
                    <span>−{formatVND(discount)}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-line flex items-baseline justify-between">
                <span className="text-sm font-semibold text-ink">Tổng tạm tính</span>
                <span className="text-2xl font-bold text-brand num-tabular">{formatVND(netTotal)}</span>
              </div>
            </div>
          </aside>
        </div>

        <VoucherPickerModal
          open={voucherModalOpen}
          onClose={() => setVoucherModalOpen(false)}
          vouchers={customerVouchers}
          orderSubtotal={grossSubtotal}
          selectedCode={voucherCode || undefined}
          onApply={setVoucherCode}
        />
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   2. DANH SÁCH BOOKING CỦA CUSTOMER (/bookings)
========================================================= */
export const CustomerBookingsPage: React.FC = () => {
  const {
    role,
    currentUser,
    bookings,
    branches,
    courtTypes,
    courts,
    recurringSeries,
    simState,
    setSimState,
  } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'upcoming' | 'done' | 'cancelled'>('upcoming');

  const myBookings = bookings.filter((b) => (role === 'Customer' ? b.customerId === currentUser?.id : true));

  const filtered = myBookings.filter((b) => {
    if (tab === 'upcoming') return ['held', 'confirmed', 'checked-in'].includes(b.status);
    if (tab === 'done') return b.status === 'completed';
    return ['cancelled', 'no-show', 'expired'].includes(b.status);
  });

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Lịch đặt sân của tôi</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Theo dõi mã sân được phân bổ, thời gian giữ chỗ và chuỗi đặt lịch cố định hàng tuần.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Repeat className="w-4 h-4" />}
              onClick={() => navigate(`/recurring/${recurringSeries[0]?.id || 'rec-1'}`)}
            >
              Chuỗi lịch cố định ({recurringSeries.length})
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => navigate('/bookings/new')}
            >
              Đặt sân mới
            </Button>
          </div>
        </div>

        <Tabs
          tabs={[
            {
              id: 'upcoming',
              label: 'Sắp tới & Đang giữ',
              count: myBookings.filter((b) => ['held', 'confirmed', 'checked-in'].includes(b.status)).length,
            },
            {
              id: 'done',
              label: 'Đã hoàn thành',
              count: myBookings.filter((b) => b.status === 'completed').length,
            },
            {
              id: 'cancelled',
              label: 'Đã hủy / Hết hạn',
              count: myBookings.filter((b) => ['cancelled', 'no-show', 'expired'].includes(b.status)).length,
            },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as 'upcoming' | 'done' | 'cancelled')}
        />

        {filtered.length === 0 ? (
          <EmptyStateBox
            title="Chưa có lịch đặt sân nào trong mục này"
            description="Tra cứu ngay khung giờ trống tại 3 chi nhánh Quận 1, Thủ Đức và Bình Thạnh."
            actionLabel="Tìm sân trống ngay"
            onAction={() => navigate('/availability')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((bk) => {
              const br = branches.find((b) => b.id === bk.branchId);
              const ct = courtTypes.find((t) => t.id === bk.courtTypeId);
              const court = courts.find((c) => c.id === bk.courtId);
              return (
                <article key={bk.id} className="card-surface p-5 flex flex-col justify-between gap-4 interactive-lift">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-sm font-bold text-ink num-tabular">{bk.code}</span>
                      <div className="flex items-center gap-2">
                        {bk.status === 'held' && <HoldCountdown expiresAt={bk.holdExpiresAt} compact />}
                        <StatusBadge status={bk.status} />
                      </div>
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-ink">
                        {br?.name} — {ct?.name}
                      </h2>
                      <p className="text-xs text-ink-secondary num-tabular mt-1">
                        {getVietnameseWeekday(bk.date)}, {formatDateVN(bk.date)} ·{' '}
                        <strong className="text-ink">
                          {bk.startTime} – {bk.endTime}
                        </strong>{' '}
                        ({bk.durationMinutes} phút)
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                    <div className="text-xs num-tabular">
                      <span className="text-ink-secondary">Mã sân: </span>
                      <strong className="text-brand">{court?.code || 'Tự động cấp'}</strong>
                      <span className="mx-2 text-line-strong">|</span>
                      <strong className="text-ink">{formatVND(bk.totalEstimate)}</strong>
                    </div>

                    <div className="flex items-center gap-2">
                      {bk.status === 'held' && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => navigate(`/orders/${bk.orderId}/payment`)}
                        >
                          Thanh toán
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/bookings/${bk.id}`)}
                      >
                        Chi tiết
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   3. CHI TIẾT BOOKING, ĐỔI LỊCH & HỦY SÂN (/bookings/:id)
========================================================= */
export const BookingDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    bookings,
    setBookings,
    branches,
    courtTypes,
    courts,
    coaches,
    orders,
    priceRules,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Bận việc đột xuất');
  const [cancelNote, setCancelNote] = useState('');

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newStartTime, setNewStartTime] = useState('19:30');

  const bk = bookings.find((b) => b.id === id) || bookings[0];
  if (!bk) return <ErrorStateScreen code="404" onRetryOrBack={() => navigate('/bookings')} />;

  const br = branches.find((b) => b.id === bk.branchId);
  const ct = courtTypes.find((t) => t.id === bk.courtTypeId);
  const court = courts.find((c) => c.id === bk.courtId);
  const coach = coaches.find((c) => c.id === bk.coachId);
  const linkedOrder = orders.find((o) => o.id === bk.orderId);

  const canModify = ['held', 'confirmed'].includes(bk.status);

  const rescheduleQuote = calculateDetailedQuote({
    branchId: bk.branchId,
    courtTypeId: bk.courtTypeId,
    date: bk.date,
    startTime: newStartTime,
    durationMinutes: bk.durationMinutes,
    courtCount: bk.courtCount,
    priceRules,
  });
  const priceDiff = rescheduleQuote.totalCourtFee - bk.courtFee;

  const estimatedRefund = linkedOrder ? linkedOrder.paidAmount : 0;

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <Link to="/bookings" className="text-xs font-semibold text-brand inline-flex items-center gap-1 hover:underline">
              <ArrowLeft className="w-3.5 h-3.5" /> Quay lại danh sách Booking
            </Link>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-[28px] font-bold text-ink num-tabular">{bk.code}</h1>
              <StatusBadge status={bk.status} />
            </div>
            <p className="text-xs text-ink-secondary">
              {br?.name} · Khách đặt: <strong className="text-ink">{bk.customerName}</strong> ({bk.customerPhone})
            </p>
          </div>

          {canModify && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="secondary" size="sm" onClick={() => setRescheduleOpen(true)}>
                Đổi khung giờ
              </Button>
              <Button variant="secondary" size="sm" onClick={() => navigate(`/orders/${bk.orderId}`)}>
                Thêm dịch vụ / Xem Order
              </Button>
              <Button variant="danger" size="sm" onClick={() => setCancelOpen(true)}>
                Hủy Booking
              </Button>
            </div>
          )}
        </div>

        {bk.status === 'held' && <HoldCountdown expiresAt={bk.holdExpiresAt} />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <section className="card-surface p-6 space-y-4">
              <h2 className="text-base font-semibold text-ink border-b border-line pb-3">
                Thông tin phân sân & Dịch vụ đi kèm
              </h2>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-control bg-brand-soft/60 border border-[#B8DFCE]">
                  <span className="text-xs text-ink-secondary block">Mã sân chính thức</span>
                  <span className="text-2xl font-bold text-brand num-tabular">{court?.code}</span>
                  <span className="block text-xs text-ink-secondary mt-0.5">{ct?.name}</span>
                </div>
                <div className="p-4 rounded-control bg-canvas border border-line num-tabular">
                  <span className="text-xs text-ink-secondary block">Thời gian sử dụng</span>
                  <span className="text-lg font-bold text-ink">
                    {bk.startTime} – {bk.endTime}
                  </span>
                  <span className="block text-xs text-ink-secondary mt-0.5">
                    {formatDateVN(bk.date)} ({bk.durationMinutes} phút)
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-sm pt-2">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Huấn luyện viên đi kèm</span>
                  <span className="font-semibold text-ink">
                    {coach ? `${coach.name} (${bk.coachDurationMinutes} phút)` : 'Không thuê HLV'}
                  </span>
                </div>
                <div className="flex justify-between num-tabular">
                  <span className="text-ink-secondary">Order tài chính liên kết</span>
                  <Link to={`/orders/${bk.orderId}`} className="font-bold text-brand hover:underline">
                    {linkedOrder?.code || 'ORD-2612-101'} ({formatVND(bk.totalEstimate)})
                  </Link>
                </div>
              </div>
            </section>
          </div>

          <div className="lg:col-span-5">
            <section className="card-surface p-6 space-y-4">
              <h2 className="text-base font-semibold text-ink border-b border-line pb-3">
                Dòng thời gian lịch sử Booking
              </h2>
              <Timeline
                items={bk.timeline.map((ev) => ({
                  time: ev.time,
                  title: ev.label,
                  subtitle: `Thực hiện bởi: ${ev.actor}`,
                }))}
              />
            </section>
          </div>
        </div>

        {/* Modal: Đổi lịch có so sánh giá cũ / mới & chênh lệch */}
        <Modal
          open={rescheduleOpen}
          onClose={() => setRescheduleOpen(false)}
          title="Đổi khung giờ đặt sân"
          description="Chọn khung giờ trống mới trong ngày. Hệ thống tự động tính phần chênh lệch giá sân."
          footer={
            <>
              <Button variant="secondary" onClick={() => setRescheduleOpen(false)}>
                Đóng
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const nextEnd = addMinutesToTime(newStartTime, bk.durationMinutes);
                  setBookings((prev) =>
                    prev.map((item) =>
                      item.id === bk.id
                        ? {
                            ...item,
                            startTime: newStartTime,
                            endTime: nextEnd,
                            courtFee: rescheduleQuote.totalCourtFee,
                            totalEstimate: item.totalEstimate + priceDiff,
                            timeline: [
                              ...item.timeline,
                              {
                                time: '07/12/2026 15:48',
                                label: `Đổi lịch từ ${bk.startTime} sang ${newStartTime}–${nextEnd}`,
                                actor: bk.customerName,
                              },
                            ],
                          }
                        : item
                    )
                  );
                  setRescheduleOpen(false);
                  addToast('Đã đổi lịch đặt sân thành công', 'success');
                }}
              >
                Xác nhận đổi lịch
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <SelectInput
              label="Chọn khung giờ bắt đầu mới (cùng thời lượng)"
              value={newStartTime}
              onChange={(e) => setNewStartTime(e.target.value)}
              options={['08:30', '10:00', '14:00', '16:30', '19:30', '20:00'].map((s) => ({
                value: s,
                label: `${s} – ${addMinutesToTime(s, bk.durationMinutes)}`,
              }))}
            />

            <div className="p-4 rounded-control bg-canvas border border-line space-y-2 text-xs num-tabular">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Phí sân khung giờ cũ ({bk.startTime})</span>
                <span className="font-semibold">{formatVND(bk.courtFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Phí sân khung giờ mới ({newStartTime})</span>
                <span className="font-semibold">{formatVND(rescheduleQuote.totalCourtFee)}</span>
              </div>
              <div className="pt-2 border-t border-line flex justify-between text-sm font-bold">
                <span>Chênh lệch cần thanh toán / hoàn</span>
                <span className={priceDiff > 0 ? 'text-state-warning' : 'text-state-success'}>
                  {priceDiff > 0 ? `+${formatVND(priceDiff)}` : formatVND(priceDiff)}
                </span>
              </div>
            </div>
          </div>
        </Modal>

        {/* Danger Modal: Hủy Booking nêu chính sách hủy & tiền dự kiến hoàn */}
        <ConfirmModal
          open={cancelOpen}
          onClose={() => setCancelOpen(false)}
          danger
          title={`Xác nhận hủy Booking ${bk.code}?`}
          description="Chính sách hủy sân: Hủy trước giờ chơi từ 24 giờ trở lên được hoàn 100% số tiền đã thanh toán; hủy sát giờ dưới 6 giờ không hoàn phí sân."
          consequenceNote={`Số tiền dự kiến hoàn về phương thức thanh toán ban đầu: ${formatVND(
            estimatedRefund
          )}. Sân ${court?.code} sẽ được mở lại ngay lập tức.`}
          confirmLabel="Xác nhận hủy sân"
          onConfirm={() => {
            setBookings((prev) =>
              prev.map((item) =>
                item.id === bk.id
                  ? {
                      ...item,
                      status: 'cancelled',
                      timeline: [
                        ...item.timeline,
                        {
                          time: '07/12/2026 15:50',
                          label: `Khách hủy Booking — Lý do: ${cancelReason}`,
                          actor: bk.customerName,
                        },
                      ],
                    }
                  : item
              )
            );
            addToast(`Đã hủy Booking ${bk.code}`, 'warning');
          }}
        >
          <div className="space-y-3 pt-1">
            <SelectInput
              label="Lý do hủy sân"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              options={[
                { value: 'Bận việc đột xuất', label: 'Bận việc cá nhân đột xuất' },
                { value: 'Đặt nhầm ngày/giờ', label: 'Đặt nhầm ngày hoặc chi nhánh' },
                { value: 'Thời tiết / Sức khỏe', label: 'Lý do sức khỏe / thiếu đồng đội' },
              ]}
            />
            <TextInput
              label="Ghi chú thêm (tùy chọn)"
              value={cancelNote}
              onChange={(e) => setCancelNote(e.target.value)}
              placeholder="Ghi chú cho bộ phận hoàn tiền…"
            />
          </div>
        </ConfirmModal>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   4. ĐẶT LỊCH CỐ ĐỊNH HÀNG TUẦN (/recurring/new & /recurring/:id)
========================================================= */
export const RecurringBookingNewPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    branches,
    courtTypes,
    currentUser,
    recurringSeries,
    setRecurringSeries,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [branchId, setBranchId] = useState('b-q1');
  const [courtTypeId, setCourtTypeId] = useState('ct-vip');
  const [courtCount, setCourtCount] = useState(1);
  const [selectedDays, setSelectedDays] = useState<number[]>([2, 5]); // T3, T6
  const [dayTimeSlots, setDayTimeSlots] = useState<Record<number, string[]>>({
    2: ['18:00–19:30'],
    5: ['18:00–19:30'],
  });
  const [startDate, setStartDate] = useState('2026-12-08');
  const [endDate, setEndDate] = useState('2026-12-29');

  // Preview sessions with realistic conflicts (3 choices per conflict!)
  const [previewSessions, setPreviewSessions] = useState<RecurringSessionItem[]>([
    {
      id: 'ps-1',
      date: '2026-12-08',
      dayLabel: 'Thứ 3',
      originalStartTime: '18:00',
      originalEndTime: '19:30',
      price: 300000,
      status: 'valid',
    },
    {
      id: 'ps-2',
      date: '2026-12-11',
      dayLabel: 'Thứ 6',
      originalStartTime: '18:00',
      originalEndTime: '19:30',
      suggestedStartTime: '19:30',
      suggestedEndTime: '21:00',
      price: 300000,
      status: 'conflict',
      conflictReason: 'Hết sân VIP khung 18:00–19:30 (Đã kín 2/2 sân)',
      resolution: 'use_suggested',
    },
    {
      id: 'ps-3',
      date: '2026-12-15',
      dayLabel: 'Thứ 3',
      originalStartTime: '18:00',
      originalEndTime: '19:30',
      price: 300000,
      status: 'valid',
    },
    {
      id: 'ps-4',
      date: '2026-12-18',
      dayLabel: 'Thứ 6',
      originalStartTime: '18:00',
      originalEndTime: '19:30',
      suggestedStartTime: '16:30',
      suggestedEndTime: '18:00',
      price: 270000,
      status: 'conflict',
      conflictReason: 'Trùng lịch bảo trì đèn sân định kỳ (18:00–20:00)',
      resolution: 'skip',
    },
    {
      id: 'ps-5',
      date: '2026-12-22',
      dayLabel: 'Thứ 3',
      originalStartTime: '18:00',
      originalEndTime: '19:30',
      price: 300000,
      status: 'valid',
    },
    {
      id: 'ps-6',
      date: '2026-12-25',
      dayLabel: 'Thứ 6',
      originalStartTime: '18:00',
      originalEndTime: '19:30',
      price: 300000,
      status: 'valid',
    },
  ]);

  const toggleDay = (d: number) => {
    setSelectedDays((prev) => {
      const exists = prev.includes(d);
      const next = exists ? prev.filter((x) => x !== d) : [...prev, d].sort();
      if (!exists && !dayTimeSlots[d]) {
        setDayTimeSlots((m) => ({ ...m, [d]: ['18:00–19:30'] }));
      }
      return next;
    });
  };

  const activeSessions = previewSessions.filter(
    (s) => s.status === 'valid' || (s.status === 'conflict' && s.resolution !== 'skip')
  );
  const skippedCount = previewSessions.length - activeSessions.length;
  const totalSeriesPrice = activeSessions.reduce((sum, s) => sum + s.price, 0);

  const handleConfirmSeries = () => {
    const newId = `rec-${Date.now()}`;
    const newSeries: RecurringSeries = {
      id: newId,
      code: `RC-2026-00${recurringSeries.length + 1}`,
      customerId: currentUser?.id || 'u-cust-1',
      customerName: currentUser?.name || 'Nguyễn Minh Quân',
      branchId,
      courtTypeId,
      courtCount,
      daysOfWeek: selectedDays,
      timeRangesText: 'Lịch lặp hàng tuần đã xác nhận',
      startDate,
      endDate,
      status: 'active',
      sessions: previewSessions.map((s, i) => ({
        ...s,
        status: s.status === 'conflict' && s.resolution === 'skip' ? 'skipped' : 'booked',
        bookingCode: `BK-2612-R${20 + i}`,
        orderCode: `ORD-2612-R${20 + i}`,
      })),
    };
    setRecurringSeries((prev) => [newSeries, ...prev]);
    setStep(3);
    addToast(`Đã tạo chuỗi lịch cố định ${newSeries.code}`, 'success');
  };

  const dayLabels = [
    { idx: 1, short: 'T2' },
    { idx: 2, short: 'T3' },
    { idx: 3, short: 'T4' },
    { idx: 4, short: 'T5' },
    { idx: 5, short: 'T6' },
    { idx: 6, short: 'T7' },
    { idx: 7, short: 'CN' },
  ];

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="space-y-3">
          <h1 className="text-[28px] font-semibold text-ink">Đặt lịch cố định hàng tuần</h1>
          <p className="text-sm text-ink-secondary">
            Giữ lịch chơi đều đặn cho câu lạc bộ hoặc nhóm bạn. Hệ thống tự kiểm tra từng buổi trong kỳ và đề xuất giờ thay thế nếu có xung đột.
          </p>
          <Stepper
            steps={['1. Thiết lập mẫu tuần', '2. Xem trước & Xử lý xung đột', '3. Kết quả sinh buổi']}
            currentStep={step}
          />
        </div>

        {step === 1 && (
          <section className="card-surface p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <SelectInput
                label="Chi nhánh"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                options={branches.map((b) => ({ value: b.id, label: b.name }))}
              />
              <SelectInput
                label="Loại sân"
                value={courtTypeId}
                onChange={(e) => setCourtTypeId(e.target.value)}
                options={courtTypes.map((ct) => ({ value: ct.id, label: ct.name }))}
              />
              <SelectInput
                label="Số sân mỗi buổi"
                value={String(courtCount)}
                onChange={(e) => setCourtCount(Number(e.target.value))}
                options={[
                  { value: '1', label: '1 sân' },
                  { value: '2', label: '2 sân' },
                ]}
              />
            </div>

            {/* Weekday Chips */}
            <div className="space-y-2.5">
              <p className="text-sm font-medium text-ink">Chọn các thứ lặp lại trong tuần</p>
              <div className="flex flex-wrap gap-2">
                {dayLabels.map((d) => {
                  const active = selectedDays.includes(d.idx);
                  return (
                    <button
                      key={d.idx}
                      type="button"
                      onClick={() => toggleDay(d.idx)}
                      className={`w-12 h-10 rounded-control text-sm font-semibold border transition-colors duration-150 cursor-pointer ${
                        active
                          ? 'bg-brand text-white border-brand'
                          : 'bg-surface text-ink border-line hover:border-line-strong'
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Per-day time slots with "+ Thêm khung" */}
            <div className="space-y-3">
              {selectedDays.map((d) => {
                const slots = dayTimeSlots[d] || ['18:00–19:30'];
                const label = dayLabels.find((x) => x.idx === d)?.short;
                return (
                  <div key={d} className="p-4 rounded-control bg-canvas border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="px-2.5 py-1 rounded bg-brand-soft text-brand text-xs font-bold">
                        {label}
                      </span>
                      {slots.map((sl, idx) => (
                        <select
                          key={idx}
                          aria-label={`Khung giờ ${label} thứ ${idx + 1}`}
                          value={sl}
                          onChange={(e) => {
                            const next = [...slots];
                            next[idx] = e.target.value;
                            setDayTimeSlots((m) => ({ ...m, [d]: next }));
                          }}
                          className="h-9 rounded-control border border-line bg-surface px-3 text-xs font-semibold num-tabular"
                        >
                          <option value="07:00–08:30">07:00 – 08:30 (90p)</option>
                          <option value="16:30–18:00">16:30 – 18:00 (90p)</option>
                          <option value="18:00–19:30">18:00 – 19:30 (90p)</option>
                          <option value="19:30–21:00">19:30 – 21:00 (90p)</option>
                        </select>
                      ))}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() =>
                        setDayTimeSlots((m) => ({
                          ...m,
                          [d]: [...(m[d] || []), '19:30–21:00'],
                        }))
                      }
                    >
                      Thêm khung giờ
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* Period */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <div>
                <label htmlFor="rec-start" className="block text-sm font-medium text-ink mb-1.5">
                  Kỳ áp dụng từ ngày
                </label>
                <input
                  id="rec-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full h-10 rounded-control border border-line px-3 text-sm num-tabular bg-surface"
                />
              </div>
              <div>
                <label htmlFor="rec-end" className="block text-sm font-medium text-ink mb-1.5">
                  Đến hết ngày
                </label>
                <input
                  id="rec-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full h-10 rounded-control border border-line px-3 text-sm num-tabular bg-surface"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="primary"
                disabled={selectedDays.length === 0}
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => setStep(2)}
              >
                Kiểm tra & Xem trước các buổi sinh ra
              </Button>
            </div>
          </section>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <InlineBanner
              tone="warning"
              title="Phát hiện 2 buổi bị xung đột lịch sân trong kỳ đặt"
              description="Vui lòng chọn phương án xử lý cho từng buổi viền đỏ bên dưới (dùng khung đề xuất, chọn giờ khác, hoặc bỏ qua buổi đó). Mỗi buổi hợp lệ sẽ sinh 01 Order độc lập."
            />

            <div className="space-y-3">
              {previewSessions.map((ses) => {
                const isConflict = ses.status === 'conflict';
                return (
                  <div
                    key={ses.id}
                    className={`card-surface p-5 space-y-3 ${
                      isConflict ? 'border-state-danger bg-state-danger-bg/20' : ''
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-3 flex-wrap num-tabular">
                        <span className="text-sm font-bold text-ink">
                          {ses.dayLabel}, {formatDateVN(ses.date)}
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded bg-surface border border-line">
                          Giờ gốc: {ses.originalStartTime}–{ses.originalEndTime}
                        </span>
                        {isConflict ? (
                          <StatusBadge status="cancelled" customLabel="Xung đột lịch" />
                        ) : (
                          <StatusBadge status="confirmed" customLabel="Sân sẵn sàng" />
                        )}
                      </div>
                      <span className="text-sm font-bold text-brand num-tabular">
                        {ses.resolution === 'skip' ? '0 đ (Đã bỏ buổi)' : formatVND(ses.price)}
                      </span>
                    </div>

                    {isConflict && (
                      <div className="pt-2 border-t border-state-danger-border/60 space-y-2.5">
                        <p className="text-xs font-semibold text-state-danger">
                          Lý do xung đột: {ses.conflictReason}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSessions((prev) =>
                                prev.map((x) => (x.id === ses.id ? { ...x, resolution: 'use_suggested' } : x))
                              )
                            }
                            className={`px-3 py-1.5 rounded-control text-xs font-semibold border cursor-pointer ${
                              ses.resolution === 'use_suggested'
                                ? 'bg-brand text-white border-brand'
                                : 'bg-surface text-ink border-line'
                            }`}
                          >
                            1. Dùng giờ đề xuất ({ses.suggestedStartTime}–{ses.suggestedEndTime})
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSessions((prev) =>
                                prev.map((x) =>
                                  x.id === ses.id
                                    ? {
                                        ...x,
                                        resolution: 'custom_time',
                                        suggestedStartTime: '20:00',
                                        suggestedEndTime: '21:30',
                                      }
                                    : x
                                )
                              )
                            }
                            className={`px-3 py-1.5 rounded-control text-xs font-semibold border cursor-pointer ${
                              ses.resolution === 'custom_time'
                                ? 'bg-brand text-white border-brand'
                                : 'bg-surface text-ink border-line'
                            }`}
                          >
                            2. Chọn khung khác (20:00–21:30)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSessions((prev) =>
                                prev.map((x) => (x.id === ses.id ? { ...x, resolution: 'skip' } : x))
                              )
                            }
                            className={`px-3 py-1.5 rounded-control text-xs font-semibold border cursor-pointer ${
                              ses.resolution === 'skip'
                                ? 'bg-ink text-white border-ink'
                                : 'bg-surface text-ink border-line'
                            }`}
                          >
                            3. Bỏ qua buổi này
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Summary Bar */}
            <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-6 text-sm num-tabular">
                <div>
                  <span className="text-xs text-ink-secondary block">Buổi hợp lệ sẽ tạo</span>
                  <strong className="text-state-success">{activeSessions.length} buổi (Mỗi buổi 1 Order riêng)</strong>
                </div>
                <div>
                  <span className="text-xs text-ink-secondary block">Số buổi bỏ qua</span>
                  <strong className="text-ink">{skippedCount} buổi</strong>
                </div>
                <div>
                  <span className="text-xs text-ink-secondary block">Tổng chi phí dự kiến</span>
                  <strong className="text-xl text-brand">{formatVND(totalSeriesPrice)}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Button variant="secondary" onClick={() => setStep(1)}>
                  Quay lại sửa mẫu
                </Button>
                <Button variant="primary" onClick={handleConfirmSeries}>
                  Xác nhận tạo chuỗi lịch
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <section className="card-surface p-8 text-center max-w-xl mx-auto space-y-4">
            <div className="w-14 h-14 rounded-full bg-state-success-bg text-state-success mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-bold text-ink">Đã sinh thành công {activeSessions.length} buổi đặt cố định</h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Mỗi buổi chơi đã được gắn mã Booking và mã Order độc lập để bạn linh hoạt thanh toán hoặc hủy lẻ từng buổi khi cần.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Button variant="secondary" onClick={() => setStep(2)}>
                Xem lại cấu hình
              </Button>
              <Button
                variant="primary"
                onClick={() => navigate(`/recurring/${recurringSeries[0]?.id}`)}
              >
                Quản lý chi tiết chuỗi lịch
              </Button>
            </div>
          </section>
        )}
      </div>
    </PageStateBoundary>
  );
};

export const RecurringSeriesDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { recurringSeries, setRecurringSeries, branches, courtTypes, simState, setSimState, addToast } = useApp();

  const [cancelAllOpen, setCancelAllOpen] = useState(false);

  const series = recurringSeries.find((r) => r.id === id) || recurringSeries[0];
  if (!series) return <ErrorStateScreen code="404" onRetryOrBack={() => navigate('/bookings')} />;

  const br = branches.find((b) => b.id === series.branchId);
  const ct = courtTypes.find((t) => t.id === series.courtTypeId);
  const remainingBookedCount = series.sessions.filter((s) => s.status === 'booked').length;

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <Link to="/bookings" className="text-xs font-semibold text-brand inline-flex items-center gap-1 hover:underline">
              <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Lịch đặt sân
            </Link>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-ink num-tabular">Chuỗi lịch cố định {series.code}</h1>
              <StatusBadge status={series.status} />
            </div>
            <p className="text-xs text-ink-secondary num-tabular">
              {br?.name} · {ct?.name} · Kỳ: {formatDateVN(series.startDate)} – {formatDateVN(series.endDate)}
            </p>
          </div>
          {series.status === 'active' && remainingBookedCount > 0 && (
            <Button variant="danger" size="sm" onClick={() => setCancelAllOpen(true)}>
              Hủy toàn bộ chuỗi ({remainingBookedCount} buổi)
            </Button>
          )}
        </div>

        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                <th className="py-3.5 px-4">Ngày buổi chơi</th>
                <th className="py-3.5 px-4">Khung giờ</th>
                <th className="py-3.5 px-4">Mã Booking / Order riêng</th>
                <th className="py-3.5 px-4 text-right">Giá buổi</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {series.sessions.map((s) => (
                <tr key={s.id} className="hover:bg-surface-muted/40">
                  <td className="py-3.5 px-4 font-semibold num-tabular">
                    {s.dayLabel}, {formatDateVN(s.date)}
                  </td>
                  <td className="py-3.5 px-4 num-tabular">
                    {s.originalStartTime} – {s.originalEndTime}
                  </td>
                  <td className="py-3.5 px-4 text-xs num-tabular">
                    {s.bookingCode ? (
                      <>
                        <span className="font-semibold text-brand">{s.bookingCode}</span> · {s.orderCode}
                      </>
                    ) : (
                      <span className="text-ink-secondary">{s.conflictReason || 'Đã bỏ qua'}</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold num-tabular">{formatVND(s.price)}</td>
                  <td className="py-3.5 px-4">
                    <StatusBadge
                      status={s.status === 'booked' ? 'confirmed' : s.status === 'skipped' ? 'expired' : 'cancelled'}
                      customLabel={
                        s.status === 'booked' ? 'Đã giữ lịch' : s.status === 'skipped' ? 'Đã bỏ buổi' : 'Đã hủy buổi'
                      }
                    />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {s.status === 'booked' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setRecurringSeries((prev) =>
                            prev.map((r) =>
                              r.id === series.id
                                ? {
                                    ...r,
                                    sessions: r.sessions.map((item) =>
                                      item.id === s.id ? { ...item, status: 'cancelled' } : item
                                    ),
                                  }
                                : r
                            )
                          );
                          addToast(`Đã hủy buổi ngày ${formatDateVN(s.date)}`, 'warning');
                        }}
                      >
                        Hủy riêng buổi này
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ConfirmModal
          open={cancelAllOpen}
          onClose={() => setCancelAllOpen(false)}
          danger
          title={`Hủy toàn bộ chuỗi ${series.code}?`}
          description="Thao tác này sẽ hủy đồng loạt tất cả các buổi chưa diễn ra thuộc chuỗi đặt lịch cố định hàng tuần."
          consequenceNote={`Có ${remainingBookedCount} buổi sắp tới sẽ bị hủy và giải phóng sân ngay lập tức. Các buổi đã hoàn thành trước đó không bị ảnh hưởng.`}
          confirmLabel="Xác nhận hủy cả chuỗi"
          onConfirm={() => {
            setRecurringSeries((prev) =>
              prev.map((r) =>
                r.id === series.id
                  ? {
                      ...r,
                      status: 'cancelled',
                      sessions: r.sessions.map((s) => (s.status === 'booked' ? { ...s, status: 'cancelled' } : s)),
                    }
                  : r
              )
            );
            addToast(`Đã hủy toàn bộ chuỗi ${series.code}`, 'warning');
          }}
        />
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   5. VẬN HÀNH BOOKING TẠI CHI NHÁNH (Staff, Admin — /ops/bookings)
      (Bao gồm: Đặt walk-in, Chặn Check-in khi chưa thu đủ, Check-out, No-show, Đổi sân)
========================================================= */
export const OpsBookingsPage: React.FC = () => {
  const {
    role,
    effectiveBranchId,
    branches,
    courtTypes,
    courts,
    bookings,
    setBookings,
    orders,
    setOrders,
    priceRules,
    simState,
    setSimState,
    addToast,
  } = useApp();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [activeBk, setActiveBk] = useState<Booking | null>(null);

  // Walk-in Drawer
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkName, setWalkName] = useState('');
  const [walkPhone, setWalkPhone] = useState('');
  const [walkTypeId, setWalkTypeId] = useState('ct-std');
  const [walkCourtId, setWalkCourtId] = useState('c-q1-01');
  const [walkStart, setWalkStart] = useState('16:00');
  const [walkDuration, setWalkDuration] = useState(60);

  // Switch Court Modal & No-show Confirm
  const [switchCourtOpen, setSwitchCourtOpen] = useState(false);
  const [targetCourtId, setTargetCourtId] = useState('');
  const [switchReason, setSwitchReason] = useState('Mặt sân cũ cần lau khô sau mưa');
  const [noShowTarget, setNoShowTarget] = useState<Booking | null>(null);

  if (role === 'Guest' || role === 'Customer') {
    return <ErrorStateScreen code="403" onRetryOrBack={() => navigate('/bookings')} />;
  }

  const branch = branches.find((b) => b.id === effectiveBranchId) || branches[0];
  const branchBookings = bookings.filter((b) => b.branchId === effectiveBranchId);

  const filtered = branchBookings.filter((b) => {
    if (statusFilter !== 'all' && b.status !== statusFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      if (
        !b.code.toLowerCase().includes(q) &&
        !b.customerName.toLowerCase().includes(q) &&
        !b.customerPhone.includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const getOrderForBooking = (bk: Booking) => orders.find((o) => o.id === bk.orderId);

  const upcomingCount = branchBookings.filter((b) => ['held', 'confirmed'].includes(b.status)).length;
  const playingCount = branchBookings.filter((b) => b.status === 'checked-in').length;
  const unpaidCount = branchBookings.filter((b) => {
    const ord = getOrderForBooking(b);
    return ord && ord.totalDue > ord.paidAmount && !['cancelled', 'expired'].includes(b.status);
  }).length;

  const handleCreateWalkIn = () => {
    if (walkName.trim().length < 2) {
      addToast('Vui lòng nhập tên khách vãng lai', 'warning');
      return;
    }
    const q = calculateDetailedQuote({
      branchId: effectiveBranchId,
      courtTypeId: walkTypeId,
      date: TODAY_STR,
      startTime: walkStart,
      durationMinutes: walkDuration,
      courtCount: 1,
      priceRules,
    });
    const bkCode = `BK-2612-W${Math.floor(10 + Math.random() * 89)}`;
    const ordId = `ord-w-${Date.now()}`;
    const ordCode = `ORD-2612-W${Math.floor(10 + Math.random() * 89)}`;

    const newOrd: Order = {
      id: ordId,
      code: ordCode,
      branchId: effectiveBranchId,
      type: 'main',
      bookingCode: bkCode,
      customerName: `${walkName.trim()} (Walk-in)`,
      customerPhone: walkPhone.trim() || '0900 111 222',
      createdAt: '07/12/2026 15:52',
      items: [
        {
          id: `oi-w-${Date.now()}`,
          name: `Phí sân Walk-in (${walkStart}–${addMinutesToTime(walkStart, walkDuration)})`,
          type: 'court',
          quantity: walkDuration / 60,
          unit: 'giờ',
          unitPrice: Math.round(q.totalCourtFee / (walkDuration / 60)),
          subtotal: q.totalCourtFee,
          fulfillmentStatus: 'included',
        },
      ],
      subtotal: q.totalCourtFee,
      voucherDiscount: 0,
      totalDue: q.totalCourtFee,
      paidAmount: 0,
      refundedAmount: 0,
      paymentStatus: 'unpaid',
      events: [],
    };

    const newBk: Booking = {
      id: `bk-w-${Date.now()}`,
      code: bkCode,
      branchId: effectiveBranchId,
      courtTypeId: walkTypeId,
      courtId: walkCourtId,
      customerName: `${walkName.trim()} (Walk-in)`,
      customerPhone: walkPhone.trim() || '0900 111 222',
      isWalkIn: true,
      date: TODAY_STR,
      startTime: walkStart,
      endTime: addMinutesToTime(walkStart, walkDuration),
      durationMinutes: walkDuration,
      courtCount: 1,
      status: 'confirmed',
      paymentMethod: 'at_court',
      orderId: ordId,
      courtFee: q.totalCourtFee,
      totalEstimate: q.totalCourtFee,
      timeline: [
        {
          time: '07/12/2026 15:52',
          label: 'Tạo Booking Walk-in tại quầy lễ tân (Không tích điểm)',
          actor: 'Nhân viên lễ tân',
        },
      ],
    };
    newOrd.bookingId = newBk.id;

    setOrders((prev) => [newOrd, ...prev]);
    setBookings((prev) => [newBk, ...prev]);
    setWalkInOpen(false);
    setWalkName('');
    setWalkPhone('');
    addToast(`Đã tạo Booking Walk-in ${bkCode}`, 'success');
  };

  const liveActiveBk = activeBk ? bookings.find((b) => b.id === activeBk.id) || activeBk : null;
  const liveActiveOrder = liveActiveBk ? getOrderForBooking(liveActiveBk) : undefined;
  const liveUnpaidAmount = liveActiveOrder ? Math.max(0, liveActiveOrder.totalDue - liveActiveOrder.paidAmount) : 0;

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">
              Vận hành Booking trong ngày — {branch.name}
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Kiểm soát Check-in (chặn mở sân nếu chưa thu đủ Order), tạo khách Walk-in, đổi sân sự cố và ghi nhận No-show.
            </p>
          </div>
          <Button
            variant="primary"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => {
              const firstReady = courts.find((c) => c.branchId === effectiveBranchId && c.status === 'ready');
              if (firstReady) {
                setWalkTypeId(firstReady.courtTypeId);
                setWalkCourtId(firstReady.id);
              }
              setWalkInOpen(true);
            }}
          >
            Đặt sân Walk-in tại quầy
          </Button>
        </div>

        {/* Mini Daily Stats Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Ca sắp đến giờ" value={`${upcomingCount} Booking`} subtext="Trong hôm nay" tone="brand" />
          <StatCard label="Đang chơi trên sân" value={`${playingCount} sân`} subtext="Trạng thái Checked-in" />
          <StatCard
            label="Chưa thu đủ trước Check-in"
            value={`${unpaidCount} Booking`}
            subtext="Cần thu tại quầy trước khi mở sân"
            tone={unpaidCount > 0 ? 'warning' : 'default'}
          />
        </div>

        {/* Filter Bar */}
        <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Tìm tên khách, số điện thoại hoặc mã BK"
            placeholder="BK-2612-004, Vinh, 0945…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
          />
          <SelectInput
            label="Lọc theo trạng thái vận hành"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'held', label: 'Đang giữ (Held)' },
              { value: 'confirmed', label: 'Đã xác nhận (Confirmed)' },
              { value: 'checked-in', label: 'Đang chơi (Checked-in)' },
              { value: 'completed', label: 'Hoàn tất (Completed)' },
              { value: 'no-show', label: 'Vắng mặt (No-show)' },
              { value: 'cancelled', label: 'Đã hủy (Cancelled)' },
              { value: 'expired', label: 'Hết hạn giữ (Expired)' },
            ]}
          />
        </div>

        {/* Bookings Table */}
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                <th className="py-3.5 px-4">Mã Booking</th>
                <th className="py-3.5 px-4">Sân & Khung giờ</th>
                <th className="py-3.5 px-4">Khách hàng</th>
                <th className="py-3.5 px-4">Tình trạng thu Order</th>
                <th className="py-3.5 px-4">Trạng thái sân</th>
                <th className="py-3.5 px-4 text-right">Xử lý vận hành</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {filtered.map((bk) => {
                const court = courts.find((c) => c.id === bk.courtId);
                const ord = getOrderForBooking(bk);
                const unpaid = ord ? Math.max(0, ord.totalDue - ord.paidAmount) : 0;
                return (
                  <tr key={bk.id} className="hover:bg-surface-muted/40">
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => setActiveBk(bk)}
                        className="font-bold text-brand hover:underline num-tabular cursor-pointer"
                      >
                        {bk.code}
                      </button>
                      <p className="text-xs text-ink-secondary num-tabular">{formatDateVN(bk.date)}</p>
                    </td>
                    <td className="py-3.5 px-4 num-tabular">
                      <span className="font-bold text-ink">{court?.code}</span>
                      <p className="text-xs text-ink-secondary">
                        {bk.startTime} – {bk.endTime} ({bk.durationMinutes}p)
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-ink">{bk.customerName}</p>
                      <p className="text-xs text-ink-secondary num-tabular">{bk.customerPhone}</p>
                    </td>
                    <td className="py-3.5 px-4 num-tabular">
                      {unpaid > 0 ? (
                        <span className="text-xs font-semibold text-state-warning">
                          Còn thiếu {formatVND(unpaid)}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-state-success">
                          Đã thu đủ ({formatVND(bk.totalEstimate)})
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={bk.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setActiveBk(bk)}>
                        Mở thanh xử lý
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Drawer: Chi tiết xử lý Booking (Check-in guard, Check-out, No-show, Đổi sân) */}
        <Drawer
          open={Boolean(liveActiveBk)}
          onClose={() => setActiveBk(null)}
          title={liveActiveBk ? `Vận hành ${liveActiveBk.code}` : 'Xử lý Booking'}
          subtitle={liveActiveBk ? `${liveActiveBk.customerName} · ${liveActiveBk.startTime}–${liveActiveBk.endTime}` : ''}
        >
          {liveActiveBk && (
            <div className="space-y-5">
              <div className="flex items-center justify-between p-4 rounded-control bg-canvas border border-line">
                <div>
                  <span className="text-xs text-ink-secondary block">Mã sân hiện tại</span>
                  <span className="text-xl font-bold text-brand num-tabular">
                    {courts.find((c) => c.id === liveActiveBk.courtId)?.code}
                  </span>
                </div>
                <StatusBadge status={liveActiveBk.status} />
              </div>

              {/* BLOCKED CHECK-IN GUARD BANNER WHEN UNPAID */}
              {liveActiveBk.status === 'confirmed' && liveUnpaidAmount > 0 && (
                <InlineBanner
                  tone="warning"
                  title={`Chặn Check-in: Chưa thu đủ ${formatVND(liveUnpaidAmount)}`}
                  description="Quy định vận hành bắt buộc thu đủ 100% Order trước khi mở sân Check-in cho khách."
                  action={
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => navigate(`/ops/orders/${liveActiveBk.orderId}/collections`)}
                    >
                      Ghi thu tại sân
                    </Button>
                  }
                />
              )}

              {/* Status-driven Action Bar */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold text-ink-secondary">Thanh hành động theo trạng thái:</p>
                <div className="flex flex-wrap gap-2.5">
                  {liveActiveBk.status === 'confirmed' && (
                    <>
                      <Button
                        variant="primary"
                        disabled={liveUnpaidAmount > 0}
                        title={
                          liveUnpaidAmount > 0
                            ? 'Cần ghi thu đủ Order trước khi Check-in'
                            : 'Xác nhận khách nhận sân'
                        }
                        onClick={() => {
                          setBookings((prev) =>
                            prev.map((b) =>
                              b.id === liveActiveBk.id
                                ? {
                                    ...b,
                                    status: 'checked-in',
                                    timeline: [
                                      ...b.timeline,
                                      {
                                        time: '07/12/2026 15:55',
                                        label: 'Check-in mở sân thành công',
                                        actor: 'Nhân viên lễ tân',
                                      },
                                    ],
                                  }
                                : b
                            )
                          );
                          addToast(`Đã Check-in ${liveActiveBk.code}`, 'success');
                        }}
                      >
                        Check-in nhận sân
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => setNoShowTarget(liveActiveBk)}
                      >
                        Đánh dấu No-show
                      </Button>
                    </>
                  )}

                  {liveActiveBk.status === 'checked-in' && (
                    <Button
                      variant="primary"
                      onClick={() => {
                        setBookings((prev) =>
                          prev.map((b) =>
                            b.id === liveActiveBk.id
                              ? {
                                  ...b,
                                  status: 'completed',
                                  timeline: [
                                    ...b.timeline,
                                    {
                                      time: '07/12/2026 16:00',
                                      label: 'Check-out hoàn tất ca chơi',
                                      actor: 'Nhân viên lễ tân',
                                    },
                                  ],
                                }
                              : b
                          )
                        );
                        addToast(`Đã Check-out hoàn tất ${liveActiveBk.code}`, 'success');
                      }}
                    >
                      Check-out kết thúc ca
                    </Button>
                  )}

                  {['confirmed', 'checked-in'].includes(liveActiveBk.status) && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        const altCourts = courts.filter(
                          (c) =>
                            c.branchId === liveActiveBk.branchId &&
                            c.courtTypeId === liveActiveBk.courtTypeId &&
                            c.id !== liveActiveBk.courtId &&
                            c.status === 'ready'
                        );
                        setTargetCourtId(altCourts[0]?.id || liveActiveBk.courtId);
                        setSwitchCourtOpen(true);
                      }}
                    >
                      Đổi sang sân trống cùng loại
                    </Button>
                  )}

                  <Button
                    variant="ghost"
                    onClick={() => navigate(`/orders/${liveActiveBk.orderId}`)}
                  >
                    Mở Order liên kết
                  </Button>
                </div>
              </div>

              <div className="pt-3 border-t border-line space-y-3">
                <h3 className="text-sm font-bold text-ink">Lịch sử thao tác</h3>
                <Timeline
                  items={liveActiveBk.timeline.map((t) => ({
                    time: t.time,
                    title: t.label,
                    subtitle: t.actor,
                  }))}
                />
              </div>
            </div>
          )}
        </Drawer>

        {/* Drawer: Đặt sân Walk-in */}
        <Drawer
          open={walkInOpen}
          onClose={() => setWalkInOpen(false)}
          title="Đặt sân Walk-in cho khách vãng lai"
          subtitle={`${branch.name} — Cho phép chọn trực tiếp mã sân cụ thể`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setWalkInOpen(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={handleCreateWalkIn}>
                Tạo Booking Walk-in
              </Button>
            </>
          }
        >
          <InlineBanner
            tone="info"
            title="Khách vãng lai không cần tài khoản"
            description="Booking Walk-in được tạo nhanh bằng tên + SĐT liên hệ và không cộng điểm thưởng tích lũy."
          />

          <TextInput
            label="Họ tên khách Walk-in"
            required
            value={walkName}
            onChange={(e) => setWalkName(e.target.value)}
            placeholder="Lê Minh Hoàng…"
          />
          <TextInput
            label="Số điện thoại khách"
            type="tel"
            value={walkPhone}
            onChange={(e) => setWalkPhone(e.target.value)}
            placeholder="0938 112 233…"
          />

          <SelectInput
            label="Loại sân"
            value={walkTypeId}
            onChange={(e) => {
              setWalkTypeId(e.target.value);
              const firstC = courts.find(
                (c) => c.branchId === effectiveBranchId && c.courtTypeId === e.target.value && c.status === 'ready'
              );
              if (firstC) setWalkCourtId(firstC.id);
            }}
            options={courtTypes.map((ct) => ({ value: ct.id, label: ct.name }))}
          />

          <SelectInput
            label="Chọn mã sân cụ thể (Quyền lễ tân)"
            value={walkCourtId}
            onChange={(e) => setWalkCourtId(e.target.value)}
            options={courts
              .filter((c) => c.branchId === effectiveBranchId && c.courtTypeId === walkTypeId && c.status === 'ready')
              .map((c) => ({ value: c.id, label: `Sân ${c.code}` }))}
          />

          <div className="grid grid-cols-2 gap-3.5">
            <SelectInput
              label="Giờ bắt đầu"
              value={walkStart}
              onChange={(e) => setWalkStart(e.target.value)}
              options={generateHalfHourSlots('06:00', '21:00').map((s) => ({ value: s, label: s }))}
            />
            <SelectInput
              label="Thời lượng"
              value={String(walkDuration)}
              onChange={(e) => setWalkDuration(Number(e.target.value))}
              options={[
                { value: '60', label: '60 phút' },
                { value: '90', label: '90 phút' },
                { value: '120', label: '120 phút' },
              ]}
            />
          </div>
        </Drawer>

        {/* Modal: Đổi sân sự cố */}
        <Modal
          open={switchCourtOpen}
          onClose={() => setSwitchCourtOpen(false)}
          title="Đổi mã sân cùng loại"
          description="Áp dụng khi sân hiện tại gặp sự cố kỹ thuật hoặc cần điều phối vận hành."
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setSwitchCourtOpen(false)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!liveActiveBk || !targetCourtId) return;
                  const newCourt = courts.find((c) => c.id === targetCourtId);
                  setBookings((prev) =>
                    prev.map((b) =>
                      b.id === liveActiveBk.id
                        ? {
                            ...b,
                            courtId: targetCourtId,
                            timeline: [
                              ...b.timeline,
                              {
                                time: '07/12/2026 15:58',
                                label: `Đổi sang sân ${newCourt?.code} — Lý do: ${switchReason}`,
                                actor: 'Nhân viên lễ tân',
                              },
                            ],
                          }
                        : b
                    )
                  );
                  setSwitchCourtOpen(false);
                  addToast(`Đã chuyển khách sang sân ${newCourt?.code}`, 'success');
                }}
              >
                Xác nhận đổi sân
              </Button>
            </>
          }
        >
          {liveActiveBk && (
            <div className="space-y-4">
              <SelectInput
                label="Sân trống cùng loại khả dụng"
                value={targetCourtId}
                onChange={(e) => setTargetCourtId(e.target.value)}
                options={courts
                  .filter(
                    (c) =>
                      c.branchId === liveActiveBk.branchId &&
                      c.courtTypeId === liveActiveBk.courtTypeId &&
                      c.status === 'ready'
                  )
                  .map((c) => ({
                    value: c.id,
                    label: `Sân ${c.code} ${c.id === liveActiveBk.courtId ? '(Hiện tại)' : '(Còn trống)'}`,
                  }))}
              />
              <TextInput
                label="Lý do đổi sân"
                value={switchReason}
                onChange={(e) => setSwitchReason(e.target.value)}
              />
            </div>
          )}
        </Modal>

        {/* Confirm Modal: No-show */}
        <ConfirmModal
          open={Boolean(noShowTarget)}
          onClose={() => setNoShowTarget(null)}
          danger
          title={`Đánh dấu No-show cho ${noShowTarget?.code}?`}
          description="Áp dụng khi khách vắng mặt quá 30 phút kể từ giờ bắt đầu ca đặt sân mà không thông báo."
          consequenceNote="Sân sẽ được giải phóng cho khách Walk-in khác và khoản phí đã thanh toán không thuộc diện hoàn tiền theo quy định."
          confirmLabel="Xác nhận No-show"
          onConfirm={() => {
            if (!noShowTarget) return;
            setBookings((prev) =>
              prev.map((b) =>
                b.id === noShowTarget.id
                  ? {
                      ...b,
                      status: 'no-show',
                      timeline: [
                        ...b.timeline,
                        {
                          time: '07/12/2026 16:02',
                          label: 'Đánh dấu No-show tại quầy',
                          actor: 'Nhân viên lễ tân',
                        },
                      ],
                    }
                  : b
              )
            );
            addToast(`Đã ghi nhận No-show cho ${noShowTarget.code}`, 'warning');
          }}
        />
      </div>
    </PageStateBoundary>
  );
};
