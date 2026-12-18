import React, { useState } from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  CreditCard,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TODAY_STR } from '../data/mockData';
import { formatVND } from '../utils/format';
import {
  Button,
  HoldCountdown,
  InlineBanner,
  OtpInput6,
  PasswordInput,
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
} from '../components/ui/Overlays';
import { CourtScheduleGrid } from '../components/domain/CourtScheduleGrid';

export const StyleGuidePage: React.FC = () => {
  const { courts, courtTypes, bookings, maintenanceBlocks, tournaments, addToast } = useApp();

  const [activeTab, setActiveTab] = useState('tokens');
  const [otpVal, setOtpVal] = useState('261207');
  const [payChoice, setPayChoice] = useState('online');
  const [switchOn, setSwitchOn] = useState(true);
  const [dangerModalOpen, setDangerModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [previewErrCode, setPreviewErrCode] = useState<'403' | '404' | '409'>('409');

  const colorSwatches = [
    { name: 'Primary Emerald', hex: '#0B6E4F', usage: 'CTA chính, trạng thái active, vạch sân (Tương phản 6.27:1 trên trắng)' },
    { name: 'Primary Hover', hex: '#095A41', usage: 'Hover nút chính và liên kết nhấn' },
    { name: 'Primary Soft', hex: '#E6F4EE', usage: 'Nền chip đang chọn, ô sân đã đặt' },
    { name: 'Deep Court', hex: '#073B2A', usage: 'Nền khối sơ đồ sân và huy hiệu điểm thưởng' },
    { name: 'Pickleball Lime', hex: '#C6F432', usage: 'Chỉ làm điểm nhấn nhỏ trên nền tối (#0F1F1A chữ trên nền này đạt 13.5:1)' },
    { name: 'Canvas Ground', hex: '#F6F8F7', usage: 'Nền tổng thể toàn ứng dụng' },
    { name: 'Card Surface', hex: '#FFFFFF', usage: 'Bề mặt thẻ, bảng dữ liệu, popup modal' },
    { name: 'Border Line', hex: '#E3E8E6', usage: 'Viền thẻ mảnh 1px, đường chia hàng' },
    { name: 'Primary Ink', hex: '#0F1F1A', usage: 'Chữ tiêu đề và nội dung chính (16.4:1)' },
    { name: 'Secondary Ink', hex: '#5B6B65', usage: 'Chữ mô tả phụ, nhãn cột (5.37:1 — đạt chuẩn WCAG AA)' },
  ];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold text-ink leading-tight">
            CourtLine Design System & Style Guide
          </h1>
          <p className="text-sm text-ink-secondary mt-1.5 max-w-2xl">
            Hệ thống token màu sắc, thang chữ Be Vietnam Pro, bộ component dùng chung và các trạng thái đặc thù cho toàn bộ 5 phân hệ quản lý cụm sân Pickleball.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setDrawerOpen(true)}
          >
            Mở thử Popup thao tác
          </Button>
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="w-4 h-4" />}
            onClick={() => setDangerModalOpen(true)}
          >
            Thử Modal nguy hiểm
          </Button>
        </div>
      </div>

      <Tabs
        tabs={[
          { id: 'tokens', label: '1. Màu sắc & Chữ (Tokens)' },
          { id: 'controls', label: '2. Nút, Ô nhập & OTP' },
          { id: 'badges', label: '3. Badge, Thẻ số & Tiến trình' },
          { id: 'schedule', label: '4. Lưới lịch sân 30 phút' },
          { id: 'states', label: '5. Trạng thái trống và lỗi' },
        ]}
        activeId={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === 'tokens' && (
        <div className="space-y-8">
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-ink">Bảng màu chuẩn hóa (WCAG AA Verified)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {colorSwatches.map((sw) => (
                <div key={sw.name} className="card-surface overflow-hidden flex flex-col">
                  <div
                    className="h-20 w-full border-b border-line flex items-end justify-between p-2.5"
                    style={{ backgroundColor: sw.hex }}
                  >
                    <span
                      className={`text-[11px] font-bold num-tabular px-2 py-0.5 rounded ${
                        ['#0B6E4F', '#095A41', '#073B2A', '#0F1F1A', '#5B6B65'].includes(sw.hex)
                          ? 'bg-black/25 text-white'
                          : 'bg-white/85 text-ink'
                      }`}
                    >
                      {sw.hex}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1 flex-1">
                    <p className="text-sm font-semibold text-ink">{sw.name}</p>
                    <p className="text-xs text-ink-secondary leading-relaxed">{sw.usage}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card-surface p-6 space-y-5">
            <h2 className="text-lg font-semibold text-ink">Thang Typography — Be Vietnam Pro & Tabular Numerals</h2>
            <div className="divide-y divide-line">
              <div className="py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <span className="text-xs text-ink-secondary w-48 shrink-0 num-tabular">Page Title · 28–32px / Semibold</span>
                <p className="text-[28px] sm:text-[32px] font-semibold text-ink">Đặt sân Pickleball theo khung 30 phút</p>
              </div>
              <div className="py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <span className="text-xs text-ink-secondary w-48 shrink-0 num-tabular">Card Heading · 18px / Semibold</span>
                <p className="text-lg font-semibold text-ink">Chi nhánh Quận 1 — Sân VIP có mái che</p>
              </div>
              <div className="py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <span className="text-xs text-ink-secondary w-48 shrink-0 num-tabular">Body Copy · 14–16px / Regular</span>
                <p className="text-base text-ink max-w-xl">
                  Hệ thống tự động phân bổ mã sân tối ưu ngay sau khi xác nhận, đảm bảo không rỗng khung 30 phút lẻ giữa các ca cao điểm.
                </p>
              </div>
              <div className="py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <span className="text-xs text-ink-secondary w-48 shrink-0 num-tabular">Tabular Money & Time</span>
                <p className="text-xl font-bold text-brand num-tabular">
                  {formatVND(1250000)} · 17:00 – 19:30 · Giữ sân 14:59
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'controls' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="card-surface p-6 space-y-5">
            <h2 className="text-lg font-semibold text-ink">Hệ thống Nút bấm (Buttons)</h2>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => addToast('Đã bấm nút Primary', 'success')}>
                Đặt sân ngay
              </Button>
              <Button variant="secondary" onClick={() => addToast('Đã bấm nút Secondary', 'info')}>
                Xem báo giá
              </Button>
              <Button variant="ghost">Hủy thao tác</Button>
              <Button variant="danger" onClick={() => setDangerModalOpen(true)}>
                Khóa tài khoản
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-line">
              <Button size="sm" variant="primary">Cỡ nhỏ (sm)</Button>
              <Button size="md" variant="primary">Cỡ chuẩn (md)</Button>
              <Button size="lg" variant="primary">Cỡ lớn (lg)</Button>
              <Button loading variant="primary">Đang xử lý…</Button>
              <Button disabled title="Bạn cần quyền Admin để thực hiện thao tác này">
                Disabled (Kèm lý do)
              </Button>
            </div>
          </section>

          <section className="card-surface p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Ô nhập liệu, Mật khẩu & OTP 6 số</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                label="Số điện thoại khách hàng" type="tel"
                placeholder="0908112233…"
                defaultValue="0908112233"
                hint="Định dạng 10 số di động Việt Nam"
              />
              <TextInput
                label="Ô nhập có lỗi Validate"
                defaultValue="17:45"
                error="Khung giờ phải là bội số chẵn của 30 phút (00 hoặc 30)."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PasswordInput label="Mật khẩu (Có nút hiện/ẩn)" defaultValue="CourtLine@2026" />
              <SelectInput
                label="Chọn loại sân"
                options={[
                  { value: 'std', label: 'Sân tiêu chuẩn (90.000 đ/h)' },
                  { value: 'vip', label: 'Sân VIP có mái che (140.000 đ/h)' },
                ]}
              />
            </div>
            <div className="pt-2 space-y-2">
              <span className="block text-sm font-medium text-ink">Ô nhập mã xác thực OTP 6 số (Tự nhảy ô & hỗ trợ dán)</span>
              <OtpInput6 value={otpVal} onChange={setOtpVal} />
            </div>
            <div className="pt-2">
              <SwitchToggle
                checked={switchOn}
                onChange={setSwitchOn}
                label="Cho phép đặt sân trực tuyến tại chi nhánh"
                description="Tắt công tắc này sẽ tạm ẩn chi nhánh trên trang tìm sân công khai."
              />
            </div>
          </section>

          <section className="card-surface p-6 space-y-4 lg:col-span-2">
            <h2 className="text-lg font-semibold text-ink">Radio Card & Bộ đếm ngược giữ sân 15 phút</h2>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <div className="lg:col-span-2">
                <RadioCardGroup
                  name="sg_payment"
                  value={payChoice}
                  onChange={setPayChoice}
                  options={[
                    {
                      value: 'online',
                      title: 'Thanh toán online ngay',
                      badge: 'Giữ sân 15 phút',
                      description: 'Hệ thống giữ chỗ tạm thời 15 phút và cấp mã sân tự động ngay sau khi thanh toán.',
                    },
                    {
                      value: 'at_court',
                      title: 'Thanh toán tại quầy lễ tân',
                      badge: 'Thu trước check-in',
                      description: 'Nhân viên chi nhánh sẽ thu đủ 100% giá trị Order trước khi mở sân check-in.',
                    },
                  ]}
                />
              </div>
              <HoldCountdown initialSeconds={885} />
            </div>
          </section>
        </div>
      )}

      {activeTab === 'badges' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Booking hôm nay (Quận 1)"
              value="24 ca"
              subtext="18 hoàn tất · 6 sắp tới"
              tone="brand"
              icon={<Calendar className="w-5 h-5" />}
            />
            <StatCard
              label="Thực thu sau hoàn hôm nay"
              value={formatVND(4570000)}
              subtext="Đã tách khỏi Booking chưa thu"
              tone="brand"
              icon={<CreditCard className="w-5 h-5" />}
            />
            <StatCard
              label="Công suất sân khung cao điểm"
              value="88%"
              subtext="4/5 sân đang hoạt động"
              icon={<Activity className="w-5 h-5" />}
            />
            <StatCard
              label="Order chờ thu tại quầy"
              value="2 đơn"
              subtext="Cần thu trước khi check-in"
              tone="warning"
              icon={<Users className="w-5 h-5" />}
            />
          </div>

          <section className="card-surface p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Hệ thống Huy hiệu Trạng thái (Status Badges — Kèm Icon & Nhãn)</h2>
            <div className="flex flex-wrap gap-2.5">
              <StatusBadge status="held" />
              <StatusBadge status="confirmed" />
              <StatusBadge status="checked-in" />
              <StatusBadge status="completed" />
              <StatusBadge status="cancelled" />
              <StatusBadge status="no-show" />
              <StatusBadge status="expired" />
              <StatusBadge status="paid" />
              <StatusBadge status="unpaid" />
              <StatusBadge status="partially_returned" />
              <StatusBadge status="maintenance" />
              <StatusBadge status="late_arrival" />
              <StatusBadge status="overpaid" />
              <StatusBadge status="mismatch" />
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="card-surface p-6 space-y-4">
              <h2 className="text-lg font-semibold text-ink">Stepper đa bước</h2>
              <Stepper
                steps={['Chọn khung giờ', 'HLV & Dịch vụ', 'Thanh toán', 'Nhận mã sân']}
                currentStep={3}
              />
              <div className="pt-3">
                <InlineBanner
                  tone="warning"
                  title="Cảnh báo vắt qua 2 khung giá"
                  description="Ca đặt 16:30–18:00 gồm 1 block giờ thường (45.000 đ) và 2 block giờ cao điểm (140.000 đ)."
                />
              </div>
            </section>

            <section className="card-surface p-6 space-y-4">
              <h2 className="text-lg font-semibold text-ink">Timeline Lịch sử thao tác</h2>
              <Timeline
                items={[
                  { time: '06/12/2026 20:10', title: 'Khởi tạo yêu cầu đặt sân VIP (18:00–19:30)', subtitle: 'Nguyễn Minh Quân' },
                  { time: '06/12/2026 20:13', title: 'Thanh toán VietQR thành công 580.000 đ', subtitle: 'Mã giao dịch TXN-VQR-982341' },
                  { time: '06/12/2026 20:13', title: 'Tự động cấp mã sân Q1-04 & cộng 58 điểm thưởng', subtitle: 'Hệ thống CourtLine', tone: 'brand' },
                ]}
              />
            </section>
          </div>
        </div>
      )}

      {activeTab === 'schedule' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-ink">Thành phần Lưới lịch sân 30 phút (Chi nhánh Quận 1)</h2>
              <p className="text-xs text-ink-secondary">
                Hàng là mã sân cố định bên trái, cột là các khung 30 phút từ 06:00 đến 22:00. Bấm vào từng ô để tương tác.
              </p>
            </div>
          </div>
          <CourtScheduleGrid
            date={TODAY_STR}
            courts={courts.filter((c) => c.branchId === 'b-q1')}
            courtTypes={courtTypes}
            bookings={bookings}
            maintenanceBlocks={maintenanceBlocks}
            tournaments={tournaments}
            onSelectCell={(info) =>
              addToast(
                `Đã chọn ô ${info.court.code} lúc ${info.slotTime}`,
                'info',
                `Trạng thái ô: ${info.kind.toUpperCase()}`
              )
            }
          />
        </section>
      )}

      {activeTab === 'states' && (
        <div className="space-y-6">
          <EmptyStateBox
            title="Chưa có yêu cầu hoàn tiền nào trong kỳ lọc"
            description="Mọi yêu cầu hoàn tiền phát sinh khi khách hủy sân đúng hạn hoặc thu dư đối soát sẽ xuất hiện tại đây."
            actionLabel="Tạo yêu cầu mẫu"
            onAction={() => addToast('Đã kích hoạt hành động từ Empty State', 'success')}
          />

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-ink-secondary">Xem mẫu màn hình lỗi chuẩn hóa:</span>
              {(['409', '403', '404'] as const).map((code) => (
                <Button
                  key={code}
                  size="sm"
                  variant={previewErrCode === code ? 'primary' : 'secondary'}
                  onClick={() => setPreviewErrCode(code)}
                >
                  {code === '403' ? 'Hạn chế truy cập' : code === '404' ? 'Không tìm thấy' : 'Trùng lịch'}
                </Button>
              ))}
            </div>
            <ErrorStateScreen
              code={previewErrCode}
              onRetryOrBack={() => addToast('Đã thực hiện thao tác khôi phục', 'info')}
            />
          </div>
        </div>
      )}

      {/* Demo Danger Modal */}
      <ConfirmModal
        open={dangerModalOpen}
        onClose={() => setDangerModalOpen(false)}
        onConfirm={() => addToast('Đã thực thi thao tác sau khi xác nhận an toàn', 'success')}
        danger
        title="Xác nhận khóa tài khoản khách hàng?"
        description="Bạn sắp khóa tài khoản của khách hàng Hoàng Gia Huy (0977 889 900)."
        consequenceNote="Tài khoản bị khóa sẽ bị đăng xuất tức thì và không thể tạo Booking mới. Các Booking đã thanh toán trước đó vẫn cần nhân viên xử lý hoàn hoặc giữ lịch."
        confirmLabel="Khóa tài khoản"
      />

      {/* Demo Form & Detail Popup Modal */}
      <Modal
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Hộp thoại thao tác & chi tiết (Popup Modal)"
        description="Giữ nguyên ngữ cảnh bảng dữ liệu bên dưới khi thêm, chỉnh sửa cấu hình hoặc xem chi tiết nhanh."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Đóng
            </Button>
            <Button
              variant="primary"
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
              onClick={() => {
                setDrawerOpen(false);
                addToast('Đã lưu thay đổi từ Popup', 'success');
              }}
            >
              Lưu cấu hình
            </Button>
          </>
        }
      >
        <TextInput label="Tên cấu hình mẫu" defaultValue="Khung giờ cao điểm chiều tối" />
        <SelectInput
          label="Chi nhánh áp dụng"
          options={[
            { value: 'q1', label: 'Chi nhánh Quận 1' },
            { value: 'td', label: 'Chi nhánh Thủ Đức' },
            { value: 'bt', label: 'Chi nhánh Bình Thạnh' },
          ]}
        />
        <InlineBanner
          tone="info"
          title="Nguyên tắc UX"
          description="Popup Modal căn giữa được dùng thống nhất cho các biểu mẫu tạo/chỉnh sửa cấu hình và xem chi tiết nhanh để giảm chuyển trang không cần thiết."
        />
      </Modal>
    </div>
  );
};
