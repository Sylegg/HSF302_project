import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  FileCheck2,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  Ticket,
  Upload,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ReconciliationRecord,
  RefundRequest,
  RefundStatus,
  VoucherOffer,
} from '../types/domain';
import { formatNumber, formatVND } from '../utils/format';
import {
  Button,
  HoldCountdown,
  InlineBanner,
  RadioCardGroup,
  SelectInput,
  StatCard,
  StatusBadge,
  Stepper,
  SwitchToggle,
  Tabs,
  TextInput,
  Timeline,
} from '../components/ui/Primitives';
import {
  ConfirmModal,
  EmptyStateBox,
  ErrorStateScreen,
  Modal,
  PageStateBoundary,
} from '../components/ui/Overlays';
import { VoucherPickerModal } from '../components/domain/VoucherPickerModal';

/* =========================================================
   1. THANH TOÁN ONLINE & SANDBOX GATEWAY (/orders/:id/payment)
========================================================= */
export const OnlinePaymentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    orders,
    setOrders,
    bookings,
    setBookings,
    customerVouchers,
    applyVoucherToOrder,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [method, setMethod] = useState('vietqr');
  const [stage, setStage] = useState<'checkout' | 'sandbox' | 'result'>('checkout');
  const [sandboxOutcome, setSandboxOutcome] = useState<'success' | 'failed' | 'processing' | 'expired'>('success');
  const [voucherOpen, setVoucherOpen] = useState(false);

  const [attempts, setAttempts] = useState<
    { id: string; time: string; method: string; amount: number; status: 'succeeded' | 'failed' | 'pending' }[]
  >([
    {
      id: 'TXN-TRY-1001',
      time: '07/12/2026 15:29',
      method: 'Thẻ nội địa NAPAS',
      amount: 180000,
      status: 'failed',
    },
  ]);

  const order = orders.find((o) => o.id === id) || orders[1] || orders[0];
  if (!order) return <ErrorStateScreen code="404" />;

  const remaining = Math.max(0, order.totalDue - order.paidAmount);

  const handleTriggerSandboxResult = (res: 'success' | 'failed' | 'processing' | 'expired') => {
    setSandboxOutcome(res);
    const txId = `TXN-SBX-${Math.floor(100000 + Math.random() * 899999)}`;
    const methodLabel = method === 'vietqr' ? 'Ví / VietQR Sandbox' : 'Thẻ ngân hàng Sandbox';

    if (res === 'success') {
      setAttempts((prev) => [
        { id: txId, time: '07/12/2026 15:46', method: methodLabel, amount: remaining, status: 'succeeded' },
        ...prev,
      ]);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                paidAmount: o.totalDue,
                paymentStatus: 'paid',
                events: [
                  ...o.events,
                  {
                    id: `ev-${Date.now()}`,
                    time: '07/12/2026 15:46',
                    kind: 'online_payment',
                    method: methodLabel,
                    amount: remaining,
                    referenceCode: txId,
                    actor: order.customerName,
                    status: 'succeeded',
                  },
                ],
              }
            : o
        )
      );
      if (order.bookingId) {
        setBookings((prev) =>
          prev.map((b) => (b.id === order.bookingId ? { ...b, status: 'confirmed' } : b))
        );
      }
      addToast('Thanh toán thành công — Booking đã xác nhận', 'success');
    } else if (res === 'failed') {
      setAttempts((prev) => [
        { id: txId, time: '07/12/2026 15:46', method: methodLabel, amount: remaining, status: 'failed' },
        ...prev,
      ]);
      addToast('Giao dịch thất bại từ cổng Sandbox', 'error');
    } else if (res === 'processing') {
      setAttempts((prev) => [
        { id: txId, time: '07/12/2026 15:46', method: methodLabel, amount: remaining, status: 'pending' },
        ...prev,
      ]);
      addToast('Giao dịch đang chờ đối soát tự động', 'warning');
    }
    setStage('result');
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <Link to={`/orders/${order.id}`} className="text-xs font-semibold text-brand inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại chi tiết {order.code}
          </Link>
          <h1 className="text-2xl sm:text-[28px] font-bold text-ink mt-1">
            Thanh toán trực tuyến cho {order.code}
          </h1>
        </div>

        {stage === 'checkout' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Order Summary + 15-min Hold Countdown + Voucher */}
            <div className="lg:col-span-6 space-y-4">
              <HoldCountdown
                initialSeconds={860}
                onExpire={() => {
                  setSandboxOutcome('expired');
                  setStage('result');
                }}
              />

              <section className="card-surface p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h2 className="text-base font-semibold text-ink">Tóm tắt các khoản thanh toán</h2>
                  <span className="text-xs text-ink-secondary num-tabular">{order.code}</span>
                </div>

                <div className="divide-y divide-line text-sm">
                  {order.items.map((it) => (
                    <div key={it.id} className="py-2.5 flex justify-between gap-3 num-tabular">
                      <span className="text-ink">
                        {it.name} × {it.quantity}
                      </span>
                      <span className="font-semibold">{formatVND(it.subtotal)}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-line space-y-2 text-sm num-tabular">
                  <div className="flex justify-between text-ink-secondary">
                    <span>Tạm tính</span>
                    <span>{formatVND(order.subtotal)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-ink-secondary">Voucher ưu đãi</span>
                    <div className="flex items-center gap-2">
                      {order.voucherDiscount > 0 && (
                        <span className="text-state-success font-semibold">
                          −{formatVND(order.voucherDiscount)}
                        </span>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<Ticket className="w-3.5 h-3.5" />}
                        onClick={() => setVoucherOpen(true)}
                      >
                        {order.voucherCode ? 'Đổi mã' : 'Áp voucher'}
                      </Button>
                    </div>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span>Đã thu trước đó</span>
                    <span className="text-state-success font-semibold">{formatVND(order.paidAmount)}</span>
                  </div>
                  <div className="pt-2 border-t border-line flex justify-between items-baseline">
                    <span className="font-bold text-ink">Số tiền cần thanh toán ngay</span>
                    <span className="text-2xl font-bold text-brand">{formatVND(remaining)}</span>
                  </div>
                </div>
              </section>
            </div>

            {/* Right: Payment Method */}
            <div className="lg:col-span-6 card-surface p-6 space-y-5">
              <h2 className="text-base font-semibold text-ink">Chọn phương thức thanh toán</h2>
              <RadioCardGroup
                name="online_gateway_method"
                columns={1}
                value={method}
                onChange={setMethod}
                options={[
                  {
                    value: 'vietqr',
                    title: 'Quét mã VietQR / Ví điện tử (Sandbox)',
                    badge: 'Tức thì',
                    description: 'Tự động điền sẵn số tiền và nội dung mã Order, xác nhận ngay sau 3 giây.',
                  },
                  {
                    value: 'card',
                    title: 'Thẻ ngân hàng Nội địa NAPAS / Quốc tế',
                    badge: '3D-Secure',
                    description: 'Hỗ trợ thẻ ATM nội địa và Visa/Mastercard trên cổng thử nghiệm.',
                  },
                ]}
              />

              <Button
                variant="primary"
                size="lg"
                fullWidth
                disabled={remaining <= 0}
                leftIcon={<ShieldCheck className="w-5 h-5" />}
                onClick={() => setStage('sandbox')}
              >
                Chuyển tới Cổng thanh toán ({formatVND(remaining)})
              </Button>
            </div>
          </div>
        )}

        {/* SANDBOX PROVIDER SIMULATION PAGE */}
        {stage === 'sandbox' && (
          <section className="card-surface max-w-2xl mx-auto overflow-hidden">
            <div className="bg-[#073B2A] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-lime-ball text-ink text-xs font-bold">
                  MÔI TRƯỜNG THỬ NGHIỆM (SANDBOX)
                </span>
                <span className="text-sm font-semibold">CourtPay Gateway Simulator</span>
              </div>
              <span className="text-sm font-bold num-tabular">{formatVND(remaining)}</span>
            </div>

            <div className="p-6 space-y-6">
              <InlineBanner
                tone="info"
                title="Mô phỏng phản hồi từ nhà cung cấp thanh toán"
                description="Chọn một trong các kịch bản phản hồi dưới đây để kiểm thử cách giao diện xử lý biên lai, thử lại hoặc chống thanh toán trùng khi đang đối soát."
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Button
                  variant="primary"
                  onClick={() => handleTriggerSandboxResult('success')}
                >
                  1. Giả lập Thành công
                </Button>
                <Button
                  variant="danger"
                  onClick={() => handleTriggerSandboxResult('failed')}
                >
                  2. Giả lập Thất bại
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleTriggerSandboxResult('processing')}
                >
                  3. Đang xử lý đối soát
                </Button>
              </div>

              <div className="pt-3 border-t border-line flex items-center justify-between">
                <Button variant="ghost" size="sm" onClick={() => setStage('checkout')}>
                  Quay lại chọn phương thức
                </Button>
                <button
                  type="button"
                  onClick={() => handleTriggerSandboxResult('expired')}
                  className="text-xs font-semibold text-state-orange hover:underline cursor-pointer"
                >
                  Giả lập kịch bản: Hết hạn 15 phút giữ sân
                </button>
              </div>
            </div>
          </section>
        )}

        {/* PAYMENT RETURN RESULT */}
        {stage === 'result' && (
          <section className="card-surface p-8 max-w-2xl mx-auto space-y-5">
            {sandboxOutcome === 'success' && (
              <div className="text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-state-success-bg text-state-success mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-bold text-ink">Thanh toán thành công — Booking đã xác nhận</h2>
                <p className="text-sm text-ink-secondary num-tabular">
                  Mã giao dịch: <strong className="text-ink">{attempts[0]?.id}</strong> · Đã thu đủ{' '}
                  <strong className="text-state-success">{formatVND(order.totalDue)}</strong>
                </p>
                <div className="flex justify-center gap-3 pt-2">
                  <Button variant="secondary" onClick={() => navigate(`/orders/${order.id}`)}>
                    Xem biên lai Order
                  </Button>
                  {order.bookingId && (
                    <Button variant="primary" onClick={() => navigate(`/bookings/${order.bookingId}`)}>
                      Xem mã sân Booking
                    </Button>
                  )}
                </div>
              </div>
            )}

            {sandboxOutcome === 'failed' && (
              <div className="text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-state-danger-bg text-state-danger mx-auto flex items-center justify-center">
                  <XCircle className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-bold text-ink">Giao dịch không thành công</h2>
                <p className="text-sm text-ink-secondary">
                  Ngân hàng từ chối giao dịch hoặc người dùng hủy ngang. Phiên giữ sân 15 phút của bạn vẫn còn hiệu lực, bạn có thể thử lại ngay.
                </p>
                <div className="flex justify-center gap-3 pt-2">
                  <Button variant="primary" onClick={() => setStage('checkout')}>
                    Thử thanh toán lại
                  </Button>
                </div>
              </div>
            )}

            {sandboxOutcome === 'processing' && (
              <div className="space-y-4">
                <InlineBanner
                  tone="warning"
                  title="Đang chờ đối soát tự động — Vui lòng KHÔNG thanh toán lại!"
                  description="Cổng thanh toán đang đồng bộ kết quả từ ngân hàng (thường mất 1–3 phút). Để tránh bị trừ tiền hai lần, vui lòng chờ hệ thống cập nhật trạng thái Order."
                />
                <div className="flex justify-end">
                  <Button variant="secondary" onClick={() => navigate(`/orders/${order.id}`)}>
                    Theo dõi trạng thái Order
                  </Button>
                </div>
              </div>
            )}

            {sandboxOutcome === 'expired' && (
              <div className="text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-state-orange-bg text-state-orange mx-auto flex items-center justify-center">
                  <Clock className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-bold text-ink">Hết hạn thời gian giữ sân 15 phút</h2>
                <p className="text-sm text-ink-secondary">
                  Phiên giữ sân đã đóng trước khi thanh toán hoàn tất. Vui lòng kiểm tra lại sân trống và đặt lại ca mới.
                </p>
                <Button variant="primary" onClick={() => navigate('/availability')}>
                  Đặt lại sân mới
                </Button>
              </div>
            )}
          </section>
        )}

        {/* BẢNG LỊCH SỬ CÁC LẦN THANH TOÁN */}
        <section className="card-surface overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="text-base font-semibold text-ink">Lịch sử tất cả các lần thử thanh toán</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                  <th className="py-3 px-4">Mã giao dịch</th>
                  <th className="py-3 px-4">Thời điểm</th>
                  <th className="py-3 px-4">Phương thức</th>
                  <th className="py-3 px-4 text-right">Số tiền</th>
                  <th className="py-3 px-4">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line num-tabular">
                {attempts.map((at) => (
                  <tr key={at.id}>
                    <td className="py-3 px-4 font-semibold">{at.id}</td>
                    <td className="py-3 px-4 text-ink-secondary">{at.time}</td>
                    <td className="py-3 px-4">{at.method}</td>
                    <td className="py-3 px-4 text-right font-semibold">{formatVND(at.amount)}</td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        status={
                          at.status === 'succeeded'
                            ? 'paid'
                            : at.status === 'failed'
                            ? 'cancelled'
                            : 'pending'
                        }
                        customLabel={
                          at.status === 'succeeded'
                            ? 'Thành công'
                            : at.status === 'failed'
                            ? 'Thất bại'
                            : 'Đang đối soát'
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <VoucherPickerModal
          open={voucherOpen}
          onClose={() => setVoucherOpen(false)}
          vouchers={customerVouchers}
          orderSubtotal={order.subtotal}
          currentOrderCode={order.code}
          selectedCode={order.voucherCode}
          onApply={(code) => applyVoucherToOrder(order.id, code)}
        />
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   2. GHI THU TẠI SÂN (Staff, Admin — /ops/orders/:id/collections)
========================================================= */
export const OnsiteCollectionPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    role,
    currentUser,
    orders,
    setOrders,
    branches,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const order = orders.find((o) => o.id === id) || orders[3] || orders[0];
  const remaining = order ? Math.max(0, order.totalDue - order.paidAmount) : 0;

  const [method, setMethod] = useState('Tiền mặt tại quầy');
  const [refCode, setRefCode] = useState(`POS-Q1-${Math.floor(1000 + Math.random() * 8999)}`);
  const [fileName, setFileName] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [recordedReceipt, setRecordedReceipt] = useState<{
    ref: string;
    amount: number;
    method: string;
    duplicate?: boolean;
  } | null>(null);

  if (role === 'Guest' || role === 'Customer') return <ErrorStateScreen code="403" />;
  if (!order) return <ErrorStateScreen code="404" />;

  const branch = branches.find((b) => b.id === order.branchId);

  const handleConfirmRecord = () => {
    // Idempotency check: prevent duplicate recording if same referenceCode already exists
    const existed = order.events.find((ev) => ev.referenceCode.toUpperCase() === refCode.trim().toUpperCase());
    if (existed || remaining <= 0) {
      setRecordedReceipt({
        ref: existed?.referenceCode || refCode,
        amount: existed?.amount || order.paidAmount,
        method: existed?.method || method,
        duplicate: true,
      });
      addToast('Giao dịch đã được ghi nhận trước đó — Không thu trùng', 'info');
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              paidAmount: o.totalDue,
              paymentStatus: 'paid',
              events: [
                ...o.events,
                {
                  id: `ev-col-${Date.now()}`,
                  time: '07/12/2026 16:05',
                  kind: 'collection',
                  method,
                  amount: remaining,
                  referenceCode: refCode.trim(),
                  actor: currentUser?.name || 'Nhân viên lễ tân',
                  status: 'succeeded',
                },
              ],
            }
          : o
      )
    );
    setRecordedReceipt({ ref: refCode.trim(), amount: remaining, method, duplicate: false });
    addToast(`Đã ghi thu ${formatVND(remaining)} cho ${order.code}`, 'success');
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <Link to={`/orders/${order.id}`} className="text-xs font-semibold text-brand inline-flex items-center gap-1 hover:underline no-print">
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Order {order.code}
          </Link>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-ink mt-1">
            Ghi thu tại sân — {order.code}
          </h1>
          <p className="text-sm text-ink-secondary">
            {branch?.name} · Khách hàng: <strong className="text-ink">{order.customerName}</strong>
          </p>
        </div>

        {recordedReceipt ? (
          <section className="card-surface p-8 space-y-5">
            {recordedReceipt.duplicate ? (
              <InlineBanner
                tone="info"
                title="Đã ghi nhận trước đó (Chống thu trùng Idempotent)"
                description={`Mã biên lai/tham chiếu ${recordedReceipt.ref} đã tồn tại trên hệ thống. Hệ thống hiển thị lại biên lai gốc mà không cộng trùng dòng tiền.`}
              />
            ) : (
              <InlineBanner
                tone="success"
                title="Đã ghi thu thành công tại quầy"
                description="Order đã chuyển sang trạng thái Đã thu đủ — nhân viên có thể mở sân Check-in ngay."
              />
            )}

            <div className="p-5 rounded-control border border-dashed border-line-strong bg-canvas space-y-2.5 text-sm num-tabular">
              <p className="font-bold text-ink text-base">BIÊN LAI THU TIỀN TẠI QUẦY COURTLINE</p>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Mã Order</span>
                <strong>{order.code}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Mã tham chiếu / POS</span>
                <strong>{recordedReceipt.ref}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Hình thức thu</span>
                <strong>{recordedReceipt.method}</strong>
              </div>
              <div className="flex justify-between text-base pt-2 border-t border-line">
                <span className="font-semibold">Số tiền thực thu</span>
                <strong className="text-brand">{formatVND(recordedReceipt.amount)}</strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 no-print">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleConfirmRecord()}
              >
                Thử gửi lại cùng mã (Kiểm thử chống ghi trùng)
              </Button>
              <div className="flex items-center gap-2.5">
                <Button variant="secondary" leftIcon={<Printer className="w-4 h-4" />} onClick={() => window.print()}>
                  In biên lai
                </Button>
                <Button variant="primary" onClick={() => navigate('/ops/bookings')}>
                  Quay lại Check-in sân
                </Button>
              </div>
            </div>
          </section>
        ) : (
          <section className="card-surface p-6 space-y-5">
            <div className="grid grid-cols-3 gap-3 text-xs num-tabular">
              <div className="p-3.5 rounded-control bg-canvas border border-line">
                <span className="text-ink-secondary block">Tổng Order</span>
                <strong className="text-base text-ink">{formatVND(order.totalDue)}</strong>
              </div>
              <div className="p-3.5 rounded-control bg-state-success-bg/50 border border-state-success-border">
                <span className="text-state-success block">Đã thu</span>
                <strong className="text-base text-state-success">{formatVND(order.paidAmount)}</strong>
              </div>
              <div className="p-3.5 rounded-control bg-state-warning-bg/60 border border-state-warning-border">
                <span className="text-state-warning block">Còn phải thu</span>
                <strong className="text-base text-state-warning">{formatVND(remaining)}</strong>
              </div>
            </div>

            <SelectInput
              label="Phương thức thanh toán tại quầy"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              options={[
                { value: 'Tiền mặt tại quầy', label: 'Tiền mặt (VND)' },
                { value: 'Chuyển khoản QR chi nhánh', label: 'Chuyển khoản ngân hàng / VietQR tĩnh' },
                { value: 'Thẻ / Máy POS quầy', label: 'Quẹt thẻ qua máy POS' },
              ]}
            />

            <TextInput
              label="Số tiền thu đợt này (Mặc định thu đủ 100%)"
              value={formatVND(remaining)}
              disabled
              hint="Quy định tài chính: Thu đủ 100% số tiền còn phải thu trên Order, không thu lẻ một phần."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                label="Mã tham chiếu / Số biên lai POS"
                required
                value={refCode}
                onChange={(e) => setRefCode(e.target.value)}
              />
              <TextInput
                label="Nhân viên thực hiện thu"
                value={currentUser?.name || 'Phan Thanh Tùng'}
                disabled
              />
            </div>

            {/* Proof Upload UI */}
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-ink">Ảnh chụp chứng từ / Bill chuyển khoản (Tùy chọn)</span>
              <label className="flex items-center justify-center gap-2.5 p-4 rounded-control border border-dashed border-line-strong bg-canvas hover:bg-surface-muted cursor-pointer text-xs text-ink-secondary">
                <Upload className="w-4 h-4 text-brand" />
                <span>{fileName || 'Bấm để chọn ảnh biên lai POS / màn hình chuyển khoản (.jpg, .png)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => setFileName(e.target.files?.[0]?.name || 'chung-tu-pos.jpg')}
                />
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="primary"
                size="lg"
                onClick={() => setConfirmOpen(true)}
              >
                Ghi nhận thu {formatVND(remaining)}
              </Button>
            </div>
          </section>
        )}

        <ConfirmModal
          open={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          title="Xác nhận số tiền thực thu tại quầy"
          description={`Bạn xác nhận đã nhận đủ ${formatVND(remaining)} bằng hình thức "${method}" cho Order ${
            order.code
          }?`}
          consequenceNote="Sau khi xác nhận, biên lai thu tiền sẽ được khóa sổ vào báo cáo thực thu ca làm việc hôm nay."
          confirmLabel={`Xác nhận đã thu ${formatVND(remaining)}`}
          onConfirm={handleConfirmRecord}
        />
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   3. ĐỐI SOÁT GIAO DỊCH (Admin — /admin/reconciliation)
========================================================= */
export const AdminReconciliationPage: React.FC = () => {
  const {
    role,
    reconciliations,
    setReconciliations,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedRec, setSelectedRec] = useState<ReconciliationRecord | null>(null);
  const [rechecking, setRechecking] = useState(false);

  if (role !== 'Admin') return <ErrorStateScreen code="403" />;

  const filtered = reconciliations.filter((r) => statusFilter === 'all' || r.status === statusFilter);

  const handleRecheckProvider = () => {
    if (!selectedRec) return;
    setRechecking(true);
    window.setTimeout(() => {
      setRechecking(false);
      const updated: ReconciliationRecord = {
        ...selectedRec,
        providerAmount: selectedRec.systemAmount || selectedRec.providerAmount,
        status: 'matched',
        evidenceNote: 'Đã đồng bộ lại API nhà cung cấp: Xác nhận khớp số tiền thực nhận.',
        timeline: [
          ...selectedRec.timeline,
          { time: '16:10:05', text: 'Admin chủ động truy vấn lại API cổng thanh toán — Khớp đối soát' },
        ],
      };
      setReconciliations((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setSelectedRec(updated);
      addToast(`Đã đồng bộ khớp giao dịch ${updated.transactionCode}`, 'success');
    }, 650);
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Đối soát Giao dịch Cổng thanh toán</h1>
          <p className="text-sm text-ink-secondary mt-1">
            So khớp số tiền ghi nhận trên Order với báo cáo thực nhận từ VietQR, NAPAS và Ví điện tử.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Tổng giao dịch kỳ này"
            value={`${reconciliations.length} giao dịch`}
            tone="brand"
          />
          <StatCard
            label="Đã khớp 100%"
            value={`${reconciliations.filter((r) => r.status === 'matched').length}`}
            subtext="Tự động qua Webhook"
          />
          <StatCard
            label="Tiền đến muộn / Thu dư"
            value={`${reconciliations.filter((r) => ['late_arrival', 'overpaid'].includes(r.status)).length}`}
            subtext="Cần xử lý hoàn hoặc cấp sân"
            tone="warning"
          />
          <StatCard
            label="Không khớp / Chờ"
            value={`${reconciliations.filter((r) => ['mismatch', 'pending'].includes(r.status)).length}`}
            tone="danger"
          />
        </div>

        <div className="card-surface p-4 max-w-sm">
          <SelectInput
            label="Lọc theo trạng thái đối soát"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'matched', label: 'Khớp đối soát' },
              { value: 'pending', label: 'Đang chờ xác nhận' },
              { value: 'late_arrival', label: 'Tiền đến muộn (Sau hết hạn giữ)' },
              { value: 'overpaid', label: 'Thu dư' },
              { value: 'mismatch', label: 'Không khớp số tiền' },
            ]}
          />
        </div>

        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                <th className="py-3.5 px-4">Mã giao dịch</th>
                <th className="py-3.5 px-4">Mã Order</th>
                <th className="py-3.5 px-4 text-right">Hệ thống ghi nhận</th>
                <th className="py-3.5 px-4 text-right">Nhà cung cấp báo</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4">Thời gian</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line num-tabular">
              {filtered.map((rec) => (
                <tr key={rec.id} className="hover:bg-surface-muted/40">
                  <td className="py-3.5 px-4 font-bold text-ink">{rec.transactionCode}</td>
                  <td className="py-3.5 px-4">
                    <Link to={`/orders/${rec.orderId}`} className="text-brand font-semibold hover:underline">
                      {rec.orderCode}
                    </Link>
                  </td>
                  <td className="py-3.5 px-4 text-right">{formatVND(rec.systemAmount)}</td>
                  <td className="py-3.5 px-4 text-right font-semibold">{formatVND(rec.providerAmount)}</td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={rec.status} />
                  </td>
                  <td className="py-3.5 px-4 text-xs text-ink-secondary">{rec.timestamp}</td>
                  <td className="py-3.5 px-4 text-right">
                    <Button size="sm" variant="secondary" onClick={() => setSelectedRec(rec)}>
                      Chi tiết & Kiểm tra
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Modal
          open={Boolean(selectedRec)}
          onClose={() => setSelectedRec(null)}
          title={selectedRec ? `Đối soát ${selectedRec.transactionCode}` : 'Chi tiết đối soát'}
          description={selectedRec ? `${selectedRec.provider} · Order ${selectedRec.orderCode}` : ''}
          size="lg"
          footer={
            <>
              <Button variant="secondary" onClick={() => setSelectedRec(null)}>
                Đóng
              </Button>
              <Button
                variant="primary"
                loading={rechecking}
                leftIcon={<RefreshCw className="w-4 h-4" />}
                onClick={handleRecheckProvider}
              >
                Kiểm tra lại với nhà cung cấp
              </Button>
            </>
          }
        >
          {selectedRec && (
            <div className="space-y-5">
              <div className="p-4 rounded-control bg-canvas border border-line space-y-2 text-xs num-tabular">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Trạng thái hiện tại</span>
                  <StatusBadge status={selectedRec.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Số tiền hệ thống CourtLine</span>
                  <strong className="text-ink">{formatVND(selectedRec.systemAmount)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Số tiền cổng thanh toán báo</span>
                  <strong className="text-brand">{formatVND(selectedRec.providerAmount)}</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-control bg-surface-muted border border-line text-xs leading-relaxed">
                <strong className="block text-ink mb-1">Chứng cứ & Ghi chú đối soát:</strong>
                <span className="text-ink-secondary">{selectedRec.evidenceNote}</span>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-ink">Dòng thời gian sự kiện Webhook</h3>
                <Timeline
                  items={selectedRec.timeline.map((t) => ({
                    time: t.time,
                    title: t.text,
                  }))}
                />
              </div>
            </div>
          )}
        </Modal>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   4. HOÀN TIỀN (Admin — /admin/refunds) — Có trần hoàn tối đa & Stepper 4 bước!
========================================================= */
export const AdminRefundsPage: React.FC = () => {
  const { role, refunds, setRefunds, orders, simState, setSimState, addToast } = useApp();

  const [tab, setTab] = useState<'all' | RefundStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [pickedOrderId, setPickedOrderId] = useState('ord-1');
  const [reqAmount, setReqAmount] = useState('150000');
  const [reqReason, setReqReason] = useState('Khách hủy một phần dịch vụ trước giờ chơi');

  const [detailRefund, setDetailRefund] = useState<RefundRequest | null>(null);
  const [providerTxCode, setProviderTxCode] = useState('RFD-BANK-99201');
  const [resultSuccess, setResultSuccess] = useState<'succeeded' | 'failed'>('succeeded');

  if (role !== 'Admin') return <ErrorStateScreen code="403" />;

  const filtered = refunds.filter((r) => tab === 'all' || r.status === tab);

  const paidOrders = orders.filter((o) => o.paidAmount - o.refundedAmount > 0);
  const targetOrder = paidOrders.find((o) => o.id === pickedOrderId) || paidOrders[0];
  const ceiling = targetOrder ? targetOrder.paidAmount - targetOrder.refundedAmount : 0;
  const numericAmount = Number(reqAmount) || 0;
  const exceedsCeiling = numericAmount > ceiling;
  const pointsToDeduct = Math.floor(numericAmount / 10000);

  const handleCreateRefund = () => {
    if (!targetOrder || numericAmount <= 0 || exceedsCeiling) return;
    const created: RefundRequest = {
      id: `rfd-${Date.now()}`,
      code: `RFD-2612-0${refunds.length + 1}`,
      orderId: targetOrder.id,
      orderCode: targetOrder.code,
      branchId: targetOrder.branchId,
      customerName: targetOrder.customerName,
      requestedAmount: numericAmount,
      refundedAmount: 0,
      maxRefundableCeiling: ceiling,
      reason: reqReason,
      pointsDeducted: pointsToDeduct,
      status: 'pending_approval',
      step: 1,
      createdAt: '07/12/2026 16:12',
      updatedAt: '07/12/2026 16:12',
    };
    setRefunds((prev) => [created, ...prev]);
    setCreateOpen(false);
    addToast(`Đã tạo yêu cầu hoàn tiền ${created.code}`, 'success');
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Quản lý Yêu cầu Hoàn tiền</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Kiểm soát trần hoàn tối đa theo từng Order, tự động khấu trừ điểm thưởng đã cộng và ghi nhận mã hoàn ngân hàng.
            </p>
          </div>
          <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>
            Tạo yêu cầu hoàn tiền
          </Button>
        </div>

        <Tabs
          tabs={[
            { id: 'all', label: 'Tất cả', count: refunds.length },
            {
              id: 'pending_approval',
              label: 'Chờ duyệt',
              count: refunds.filter((r) => r.status === 'pending_approval').length,
            },
            {
              id: 'processing',
              label: 'Đang xử lý',
              count: refunds.filter((r) => r.status === 'processing').length,
            },
            {
              id: 'completed',
              label: 'Hoàn tất',
              count: refunds.filter((r) => r.status === 'completed').length,
            },
            {
              id: 'rejected',
              label: 'Từ chối',
              count: refunds.filter((r) => r.status === 'rejected').length,
            },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as 'all' | RefundStatus)}
        />

        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                <th className="py-3.5 px-4">Mã hoàn</th>
                <th className="py-3.5 px-4">Order & Khách hàng</th>
                <th className="py-3.5 px-4 text-right">Số tiền đề nghị</th>
                <th className="py-3.5 px-4 text-right">Đã thực hoàn</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line num-tabular">
              {filtered.map((rf) => (
                <tr key={rf.id} className="hover:bg-surface-muted/40">
                  <td className="py-3.5 px-4 font-bold text-ink">{rf.code}</td>
                  <td className="py-3.5 px-4">
                    <Link to={`/orders/${rf.orderId}`} className="text-brand font-semibold hover:underline">
                      {rf.orderCode}
                    </Link>
                    <p className="text-xs text-ink-secondary">{rf.customerName}</p>
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold">{formatVND(rf.requestedAmount)}</td>
                  <td className="py-3.5 px-4 text-right font-bold text-state-success">
                    {formatVND(rf.refundedAmount)}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={rf.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <Button size="sm" variant="secondary" onClick={() => setDetailRefund(rf)}>
                      Xử lý quy trình
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Modal: Tạo yêu cầu hoàn từ Order (Có thanh hiển thị trần tối đa còn hoàn được!) */}
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Tạo yêu cầu hoàn tiền từ Order"
          size="md"
          footer={
            <>
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                disabled={exceedsCeiling || numericAmount <= 0}
                onClick={handleCreateRefund}
              >
                Gửi yêu cầu duyệt hoàn
              </Button>
            </>
          }
        >
          <SelectInput
            label="Chọn Order đã thu tiền"
            value={pickedOrderId}
            onChange={(e) => setPickedOrderId(e.target.value)}
            options={paidOrders.map((o) => ({
              value: o.id,
              label: `${o.code} — ${o.customerName} (Còn hoàn tối đa ${formatVND(
                o.paidAmount - o.refundedAmount
              )})`,
            }))}
          />

          {/* Visual Max Refundable Ceiling Bar */}
          <div className="p-4 rounded-control bg-canvas border border-line space-y-2">
            <div className="flex justify-between text-xs num-tabular">
              <span className="text-ink-secondary">Trần tối đa còn hoàn được</span>
              <strong className="text-ink">{formatVND(ceiling)}</strong>
            </div>
            <div className="w-full h-2.5 rounded-full bg-surface-muted overflow-hidden">
              <div
                className={`h-full rounded-full transition-[width] duration-150 ${
                  exceedsCeiling ? 'bg-state-danger' : 'bg-brand'
                }`}
                style={{ width: `${ceiling > 0 ? Math.min(100, (numericAmount / ceiling) * 100) : 0}%` }}
              />
            </div>
          </div>

          <TextInput
            label="Số tiền đề nghị hoàn (VND)"
            type="number"
            value={reqAmount}
            onChange={(e) => setReqAmount(e.target.value)}
            error={
              exceedsCeiling
                ? `Số tiền vượt quá trần tối đa còn có thể hoàn (${formatVND(ceiling)}).`
                : undefined
            }
          />

          <TextInput
            label="Lý do hoàn tiền"
            required
            value={reqReason}
            onChange={(e) => setReqReason(e.target.value)}
          />

          <InlineBanner
            tone="warning"
            title={`Ảnh hưởng điểm thưởng: Sẽ khấu trừ −${pointsToDeduct} điểm`}
            description="Khi lệnh hoàn tiền hoàn tất, số điểm tích lũy tương ứng với giá trị hoàn sẽ tự động trừ khỏi ví điểm của khách hàng."
          />
        </Modal>

        {/* Modal: Chi tiết quy trình hoàn tiền 4 bước */}
        <Modal
          open={Boolean(detailRefund)}
          onClose={() => setDetailRefund(null)}
          title={detailRefund ? `Quy trình hoàn ${detailRefund.code}` : 'Chi tiết hoàn tiền'}
          size="lg"
          footer={
            <Button variant="secondary" onClick={() => setDetailRefund(null)}>
              Đóng
            </Button>
          }
        >
          {detailRefund && (
            <div className="space-y-6">
              <Stepper
                steps={['1. Yêu cầu', '2. Duyệt', '3. Gửi lệnh hoàn', '4. Ghi kết quả']}
                currentStep={detailRefund.step}
              />

              <div className="p-4 rounded-control bg-canvas border border-line space-y-2 text-sm num-tabular">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Trạng thái</span>
                  <StatusBadge status={detailRefund.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Số tiền đề nghị hoàn</span>
                  <strong className="text-brand">{formatVND(detailRefund.requestedAmount)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Khấu trừ điểm hội viên</span>
                  <strong className="text-state-warning">−{detailRefund.pointsDeducted} điểm</strong>
                </div>
                <p className="text-xs text-ink-secondary pt-2 border-t border-line">
                  Lý do: {detailRefund.reason}
                </p>
              </div>

              {detailRefund.status === 'pending_approval' && (
                <div className="flex items-center gap-3">
                  <Button
                    variant="primary"
                    onClick={() => {
                      const next: RefundRequest = {
                        ...detailRefund,
                        status: 'processing',
                        step: 3,
                      };
                      setRefunds((prev) => prev.map((r) => (r.id === next.id ? next : r)));
                      setDetailRefund(next);
                      addToast('Đã duyệt yêu cầu & gửi lệnh hoàn sang cổng thanh toán', 'success');
                    }}
                  >
                    Duyệt & Gửi lệnh hoàn
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => {
                      const next: RefundRequest = {
                        ...detailRefund,
                        status: 'rejected',
                        step: 2,
                      };
                      setRefunds((prev) => prev.map((r) => (r.id === next.id ? next : r)));
                      setDetailRefund(next);
                      addToast('Đã từ chối yêu cầu hoàn tiền', 'warning');
                    }}
                  >
                    Từ chối hoàn
                  </Button>
                </div>
              )}

              {detailRefund.status === 'processing' && (
                <div className="card-surface p-4 space-y-4">
                  <h3 className="text-sm font-bold text-ink">Ghi nhận kết quả hoàn từ Ngân hàng / Cổng</h3>
                  <SelectInput
                    label="Kết quả thực thi lệnh hoàn"
                    value={resultSuccess}
                    onChange={(e) => setResultSuccess(e.target.value as 'succeeded' | 'failed')}
                    options={[
                      { value: 'succeeded', label: 'Hoàn tiền thành công (Đã chuyển khoản trả khách)' },
                      { value: 'failed', label: 'Thất bại (Sai thông tin tài khoản thụ hưởng)' },
                    ]}
                  />
                  <TextInput
                    label="Mã giao dịch hoàn của nhà cung cấp"
                    value={providerTxCode}
                    onChange={(e) => setProviderTxCode(e.target.value)}
                  />
                  <Button
                    variant="primary"
                    fullWidth
                    onClick={() => {
                      if (resultSuccess === 'succeeded') {
                        const next: RefundRequest = {
                          ...detailRefund,
                          status: 'completed',
                          step: 4,
                          refundedAmount: detailRefund.requestedAmount,
                          providerRefundTx: providerTxCode,
                        };
                        setRefunds((prev) => prev.map((r) => (r.id === next.id ? next : r)));
                        setDetailRefund(next);
                        addToast('Đã hoàn tất ghi nhận hoàn tiền', 'success');
                      } else {
                        addToast('Đã ghi nhận lỗi lệnh hoàn — vui lòng kiểm tra lại STK khách', 'error');
                      }
                    }}
                  >
                    Lưu kết quả hoàn tiền
                  </Button>
                </div>
              )}
            </div>
          )}
        </Modal>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   5. ĐIỂM THƯỞNG & VOUCHER CỦA CUSTOMER (/loyalty)
========================================================= */
export const CustomerLoyaltyPage: React.FC = () => {
  const {
    currentUser,
    loyaltyHistory,
    voucherOffers,
    customerVouchers,
    redeemVoucherOffer,
    simState,
    setSimState,
  } = useApp();

  const [tab, setTab] = useState<'offers' | 'my_vouchers' | 'history'>('offers');
  const [confirmOffer, setConfirmOffer] = useState<VoucherOffer | null>(null);

  const balance = currentUser?.loyaltyPoints ?? 1450;
  const activeOffers = voucherOffers.filter((o) => o.isActive);

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Large Points Balance Hero Card */}
        <section className="rounded-card bg-[#073B2A] text-white p-6 sm:p-8 border border-[#125841] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-lime-ball text-xs font-semibold">
              <Award className="w-4 h-4" /> Hội viên CourtLine Rewards
            </span>
            <p className="text-3xl sm:text-4xl font-bold num-tabular">
              {formatNumber(balance)} <span className="text-lg font-medium text-white/80">điểm khả dụng</span>
            </p>
            <p className="text-xs sm:text-sm text-white/80">
              Quy tắc tích lũy minh bạch: <strong>1 điểm cho mỗi 10.000 đ chi tiêu đủ điều kiện</strong> (Tự động điều chỉnh khi hoàn tiền).
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs num-tabular shrink-0">
            <div className="p-3.5 rounded-control bg-white/10 border border-white/15">
              <span className="text-white/75 block">Voucher dùng được</span>
              <strong className="text-xl text-lime-ball">
                {customerVouchers.filter((v) => v.status === 'available').length} mã
              </strong>
            </div>
            <div className="p-3.5 rounded-control bg-white/10 border border-white/15">
              <span className="text-white/75 block">Đang giữ cho đơn</span>
              <strong className="text-xl text-white">
                {customerVouchers.filter((v) => v.status === 'held_for_order').length} mã
              </strong>
            </div>
          </div>
        </section>

        <Tabs
          tabs={[
            { id: 'offers', label: 'Ưu đãi có thể đổi điểm', count: activeOffers.length },
            { id: 'my_vouchers', label: 'Kho Voucher của tôi', count: customerVouchers.length },
            { id: 'history', label: 'Lịch sử biến động điểm', count: loyaltyHistory.length },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as 'offers' | 'my_vouchers' | 'history')}
        />

        {tab === 'offers' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {activeOffers.map((of) => {
              const enough = balance >= of.pointsRequired;
              const missing = of.pointsRequired - balance;
              return (
                <article key={of.id} className="card-surface p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-full bg-brand-soft text-brand text-xs font-bold num-tabular">
                        {formatNumber(of.pointsRequired)} điểm
                      </span>
                      <span className="text-xs text-ink-secondary num-tabular">HSD: {of.validUntil}</span>
                    </div>
                    <h2 className="text-lg font-bold text-ink">{of.name}</h2>
                    <p className="text-xs text-ink-secondary leading-relaxed">{of.description}</p>
                    <p className="text-xs font-medium text-ink num-tabular">
                      Đơn tối thiểu: {formatVND(of.minOrderAmount)}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-line space-y-2">
                    <Button
                      variant="primary"
                      fullWidth
                      disabled={!enough}
                      title={!enough ? `Bạn còn thiếu ${formatNumber(missing)} điểm để đổi ưu đãi này` : undefined}
                      onClick={() => setConfirmOffer(of)}
                    >
                      {enough ? `Đổi ngay (−${formatNumber(of.pointsRequired)} điểm)` : `Thiếu ${formatNumber(missing)} điểm`}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {tab === 'my_vouchers' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customerVouchers.map((cv) => (
              <div key={cv.id} className="card-surface p-5 flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded bg-canvas border border-line text-xs font-bold num-tabular">
                      {cv.code}
                    </span>
                    <StatusBadge status={cv.status} size="sm" />
                  </div>
                  <h3 className="text-base font-bold text-ink">{cv.name}</h3>
                  <p className="text-xs text-ink-secondary num-tabular">
                    Đơn tối thiểu {formatVND(cv.minOrderAmount)} · Hạn dùng: {cv.validUntil}
                  </p>
                  {cv.heldOrderCode && (
                    <p className="text-xs text-state-warning font-medium num-tabular">
                      Đang tạm giữ cho Order: {cv.heldOrderCode}
                    </p>
                  )}
                </div>
                <span className="text-lg font-bold text-brand num-tabular shrink-0">
                  −{formatVND(cv.discountAmount)}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'history' && (
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                  <th className="py-3.5 px-4">Thời điểm</th>
                  <th className="py-3.5 px-4">Nội dung giao dịch</th>
                  <th className="py-3.5 px-4">Chứng từ gốc</th>
                  <th className="py-3.5 px-4 text-right">Biến động</th>
                  <th className="py-3.5 px-4 text-right">Số dư sau GD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line num-tabular">
                {loyaltyHistory.map((lt) => (
                  <tr key={lt.id}>
                    <td className="py-3.5 px-4 text-xs text-ink-secondary">{lt.time}</td>
                    <td className="py-3.5 px-4 font-sans font-medium text-ink">{lt.description}</td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-brand">{lt.sourceCode}</td>
                    <td
                      className={`py-3.5 px-4 text-right font-bold ${
                        lt.pointsDelta > 0 ? 'text-state-success' : 'text-state-danger'
                      }`}
                    >
                      {lt.pointsDelta > 0 ? `+${lt.pointsDelta}` : lt.pointsDelta} điểm
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold">{formatNumber(lt.balanceAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Modal xác nhận đổi điểm hiện rõ điểm Trước / Sau */}
        <Modal
          open={Boolean(confirmOffer)}
          onClose={() => setConfirmOffer(null)}
          title="Xác nhận đổi điểm nhận Voucher"
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmOffer(null)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!confirmOffer) return;
                  redeemVoucherOffer(confirmOffer.id);
                  setConfirmOffer(null);
                  setTab('my_vouchers');
                }}
              >
                Xác nhận đổi ngay
              </Button>
            </>
          }
        >
          {confirmOffer && (
            <div className="space-y-4">
              <p className="text-sm text-ink">
                Bạn đang đổi ưu đãi <strong>{confirmOffer.name}</strong> (Đơn tối thiểu{' '}
                {formatVND(confirmOffer.minOrderAmount)}).
              </p>
              <div className="p-4 rounded-control bg-canvas border border-line space-y-2 text-xs num-tabular">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Số dư điểm hiện tại</span>
                  <strong className="text-ink">{formatNumber(balance)} điểm</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Điểm sử dụng</span>
                  <strong className="text-state-danger">−{formatNumber(confirmOffer.pointsRequired)} điểm</strong>
                </div>
                <div className="pt-2 border-t border-line flex justify-between text-sm">
                  <span className="font-semibold text-ink">Số dư điểm còn lại sau đổi</span>
                  <strong className="text-brand">
                    {formatNumber(balance - confirmOffer.pointsRequired)} điểm
                  </strong>
                </div>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   6. ADMIN QUẢN LÝ ƯU ĐÃI ĐỔI ĐIỂM (/admin/voucher-offers) — Có Live Preview!
========================================================= */
export const AdminVoucherOffersPage: React.FC = () => {
  const { role, voucherOffers, setVoucherOffers, simState, setSimState, addToast } = useApp();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<VoucherOffer | null>(null);
  const [vName, setVName] = useState('Giảm 80.000 đ đặt sân cuối tuần');
  const [vDiscount, setVDiscount] = useState('80000');
  const [vPoints, setVPoints] = useState('750');
  const [vMinOrder, setVMinOrder] = useState('350000');
  const [vValidUntil, setVValidUntil] = useState('31/03/2027');
  const [vActive, setVActive] = useState(true);

  if (role !== 'Admin') return <ErrorStateScreen code="403" />;

  const handleSaveOffer = () => {
    if (!vName.trim()) return;
    if (editing) {
      setVoucherOffers((prev) =>
        prev.map((o) =>
          o.id === editing.id
            ? {
                ...o,
                name: vName,
                discountAmount: Number(vDiscount) || 50000,
                pointsRequired: Number(vPoints) || 500,
                minOrderAmount: Number(vMinOrder) || 200000,
                validUntil: vValidUntil,
                isActive: vActive,
              }
            : o
        )
      );
      addToast('Đã cập nhật chương trình ưu đãi', 'success');
    } else {
      setVoucherOffers((prev) => [
        {
          id: `vo-${Date.now()}`,
          codePrefix: `CL${Math.round((Number(vDiscount) || 50000) / 1000)}K`,
          name: vName,
          discountAmount: Number(vDiscount) || 50000,
          pointsRequired: Number(vPoints) || 500,
          minOrderAmount: Number(vMinOrder) || 200000,
          expiryDays: 30,
          validUntil: vValidUntil,
          isActive: vActive,
          description: `Giảm cố định ${formatVND(Number(vDiscount) || 50000)} cho đơn từ ${formatVND(
            Number(vMinOrder) || 200000
          )}.`,
        },
        ...prev,
      ]);
      addToast('Đã tạo chương trình ưu đãi mới', 'success');
    }
    setDrawerOpen(false);
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Quản lý Danh mục Ưu đãi Đổi điểm</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Thiết lập mệnh giá giảm cố định, định mức điểm quy đổi và xem trước thẻ Voucher hiển thị với hội viên.
            </p>
          </div>
          <Button
            variant="primary"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setEditing(null);
              setDrawerOpen(true);
            }}
          >
            Tạo ưu đãi mới
          </Button>
        </div>

        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                <th className="py-3.5 px-4">Tên chương trình ưu đãi</th>
                <th className="py-3.5 px-4 text-right">Mức giảm cố định</th>
                <th className="py-3.5 px-4 text-right">Điểm cần đổi</th>
                <th className="py-3.5 px-4 text-right">Đơn tối thiểu</th>
                <th className="py-3.5 px-4">Hạn dùng</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line num-tabular">
              {voucherOffers.map((vo) => (
                <tr key={vo.id} className="hover:bg-surface-muted/40">
                  <td className="py-3.5 px-4 font-sans font-semibold text-ink">{vo.name}</td>
                  <td className="py-3.5 px-4 text-right font-bold text-brand">{formatVND(vo.discountAmount)}</td>
                  <td className="py-3.5 px-4 text-right font-semibold">{formatNumber(vo.pointsRequired)} điểm</td>
                  <td className="py-3.5 px-4 text-right">{formatVND(vo.minOrderAmount)}</td>
                  <td className="py-3.5 px-4 text-ink-secondary">{vo.validUntil}</td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={vo.isActive ? 'active' : 'inactive'} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditing(vo);
                        setVName(vo.name);
                        setVDiscount(String(vo.discountAmount));
                        setVPoints(String(vo.pointsRequired));
                        setVMinOrder(String(vo.minOrderAmount));
                        setVValidUntil(vo.validUntil);
                        setVActive(vo.isActive);
                        setDrawerOpen(true);
                      }}
                    >
                      Chỉnh sửa
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Modal
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title={editing ? 'Chỉnh sửa Ưu đãi Voucher' : 'Tạo Ưu đãi Voucher mới'}
          size="lg"
          footer={
            <>
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={handleSaveOffer}>
                Lưu ưu đãi
              </Button>
            </>
          }
        >
          <TextInput label="Tên ưu đãi hiển thị" required value={vName} onChange={(e) => setVName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3.5">
            <TextInput
              label="Giá trị giảm cố định (VND)"
              type="number"
              value={vDiscount}
              onChange={(e) => setVDiscount(e.target.value)}
            />
            <TextInput
              label="Số điểm cần để đổi"
              type="number"
              value={vPoints}
              onChange={(e) => setVPoints(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            <TextInput
              label="Giá trị đơn tối thiểu (VND)"
              type="number"
              value={vMinOrder}
              onChange={(e) => setVMinOrder(e.target.value)}
            />
            <TextInput
              label="Hạn sử dụng (dd/mm/yyyy)"
              value={vValidUntil}
              onChange={(e) => setVValidUntil(e.target.value)}
            />
          </div>
          <SwitchToggle
            checked={vActive}
            onChange={setVActive}
            label="Cho phép khách hàng đổi ngay"
          />

          {/* LIVE CUSTOMER CARD PREVIEW */}
          <div className="pt-3 border-t border-line space-y-2">
            <p className="text-xs font-bold text-ink-secondary flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" /> Xem trước thẻ Voucher như Khách hàng sẽ thấy:
            </p>
            <div className="p-5 rounded-card border border-[#B8DFCE] bg-brand-soft/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full bg-brand text-white text-xs font-bold num-tabular">
                  {formatNumber(Number(vPoints) || 0)} điểm
                </span>
                <span className="text-xs text-ink-secondary num-tabular">HSD: {vValidUntil}</span>
              </div>
              <p className="text-base font-bold text-ink">{vName || 'Tên voucher ưu đãi'}</p>
              <div className="flex items-center justify-between text-xs num-tabular pt-1">
                <span className="text-ink-secondary">
                  Đơn tối thiểu: {formatVND(Number(vMinOrder) || 0)}
                </span>
                <span className="text-sm font-bold text-brand">
                  Giảm {formatVND(Number(vDiscount) || 0)}
                </span>
              </div>
            </div>
          </div>
        </Modal>
      </div>
    </PageStateBoundary>
  );
};
