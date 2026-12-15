import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Plus,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TODAY_STR } from '../data/mockData';
import {
  Booking,
  Branch,
  Court,
  CourtStatus,
  CourtType,
  DayGroup,
  MaintenanceBlock,
  PriceRule,
} from '../types/domain';
import {
  addMinutesToTime,
  calculateDetailedQuote,
  formatDateVN,
  formatVND,
  generateHalfHourSlots,
  timeToMinutes,
} from '../utils/format';
import {
  Button,
  InlineBanner,
  SelectInput,
  StatusBadge,
  SwitchToggle,
  Tabs,
  TextInput,
} from '../components/ui/Primitives';
import {
  Drawer,
  ErrorStateScreen,
  Modal,
  PageStateBoundary,
} from '../components/ui/Overlays';
import { CourtScheduleGrid, ScheduleCellInfo } from '../components/domain/CourtScheduleGrid';

/* =========================================================
   1. QUẢN TRỊ CHI NHÁNH & GIỜ HOẠT ĐỘNG (/admin/branches)
========================================================= */
export const AdminBranchesPage: React.FC = () => {
  const { role, branches, setBranches, bookings, simState, setSimState, addToast } = useApp();
  const [tab, setTab] = useState<'list' | 'hours'>('list');
  const [selectedBranchId, setSelectedBranchId] = useState('b-q1');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [formName, setFormName] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formActive, setFormActive] = useState(true);

  if (role !== 'Admin') return <ErrorStateScreen code="403" />;

  const activeBranch = branches.find((b) => b.id === selectedBranchId) || branches[0];

  // Detect affected bookings if branch hours on Monday (dayIndex 1) close earlier than existing bookings
  const mondayHours = activeBranch.weeklyHours[0];
  const mondayCloseMin = mondayHours.isOpen
    ? Math.max(...mondayHours.ranges.map((r) => timeToMinutes(r.close)))
    : 0;

  const affectedBookings = bookings.filter(
    (bk) =>
      bk.branchId === activeBranch.id &&
      ['held', 'confirmed'].includes(bk.status) &&
      (!mondayHours.isOpen || timeToMinutes(bk.endTime) > mondayCloseMin)
  );

  const openEditBranch = (b?: Branch) => {
    if (b) {
      setEditingBranch(b);
      setFormName(b.name);
      setFormAddress(b.address);
      setFormPhone(b.phone);
      setFormActive(b.isActive);
    } else {
      setEditingBranch(null);
      setFormName('');
      setFormAddress('');
      setFormPhone('');
      setFormActive(true);
    }
    setDrawerOpen(true);
  };

  const handleSaveBranch = () => {
    if (formName.trim().length < 3) {
      addToast('Vui lòng nhập tên chi nhánh', 'warning');
      return;
    }
    if (editingBranch) {
      setBranches((prev) =>
        prev.map((b) =>
          b.id === editingBranch.id
            ? { ...b, name: formName, address: formAddress, phone: formPhone, isActive: formActive }
            : b
        )
      );
      addToast('Đã cập nhật chi nhánh', 'success');
    } else {
      const code = `CN${branches.length + 1}`;
      const created: Branch = {
        id: `b-${Date.now()}`,
        code,
        name: formName,
        district: formName.replace('Chi nhánh ', ''),
        address: formAddress || 'TP. Hồ Chí Minh',
        phone: formPhone || '0909 000 111',
        isActive: formActive,
        openTime: '06:00',
        closeTime: '22:00',
        minPricePerHour: 90000,
        description: 'Chi nhánh mới trong hệ thống CourtLine.',
        weeklyHours: branches[0].weeklyHours,
      };
      setBranches((prev) => [...prev, created]);
      addToast(`Đã tạo ${created.name}`, 'success');
    }
    setDrawerOpen(false);
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Cấu hình Chi nhánh & Giờ hoạt động</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Quản lý thông tin cụm sân và khung giờ mở cửa từng ngày trong tuần (T2–CN), tự động cảnh báo nếu ảnh hưởng Booking đã đặt.
            </p>
          </div>
          <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => openEditBranch()}>
            Thêm chi nhánh mới
          </Button>
        </div>

        <Tabs
          tabs={[
            { id: 'list', label: 'Danh sách chi nhánh', count: branches.length },
            { id: 'hours', label: 'Giờ hoạt động trong tuần (T2–CN)' },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as 'list' | 'hours')}
        />

        {tab === 'list' ? (
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                  <th className="py-3.5 px-4">Mã & Tên chi nhánh</th>
                  <th className="py-3.5 px-4">Địa chỉ</th>
                  <th className="py-3.5 px-4">Hotline</th>
                  <th className="py-3.5 px-4">Khung mở cửa chuẩn</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {branches.map((b) => (
                  <tr key={b.id} className="hover:bg-surface-muted/40">
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-ink">{b.name}</span>
                      <span className="ml-2 text-xs px-2 py-0.5 rounded bg-brand-soft text-brand font-semibold num-tabular">
                        {b.code}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-ink-secondary">{b.address}</td>
                    <td className="py-3.5 px-4 num-tabular">{b.phone}</td>
                    <td className="py-3.5 px-4 num-tabular">
                      {b.openTime} – {b.closeTime}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={b.isActive ? 'active' : 'inactive'} />
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setSelectedBranchId(b.id);
                          setTab('hours');
                        }}
                      >
                        Giờ mở cửa
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => openEditBranch(b)}>
                        Chỉnh sửa
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="card-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="w-full sm:w-72">
                <SelectInput
                  label="Chọn chi nhánh cấu hình giờ"
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  options={branches.map((b) => ({ value: b.id, label: b.name }))}
                />
              </div>
              <p className="text-xs text-ink-secondary">
                Thử chỉnh giờ đóng cửa Thứ 2 xuống <strong>18:00</strong> để kiểm tra cảnh báo Booking bị ảnh hưởng.
              </p>
            </div>

            {affectedBookings.length > 0 && (
              <div className="p-4 rounded-control bg-state-warning-bg border border-state-warning-border space-y-2.5">
                <div className="flex items-center gap-2 text-state-warning font-bold text-sm">
                  <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>
                    Cảnh báo: Có {affectedBookings.length} Booking đã đặt nằm ngoài khung giờ hoạt động mới!
                  </span>
                </div>
                <ul className="text-xs text-ink space-y-1 pl-6 list-disc num-tabular">
                  {affectedBookings.map((bk) => (
                    <li key={bk.id}>
                      <strong>{bk.code}</strong> — Khách {bk.customerName} ({bk.startTime}–{bk.endTime}, ngày{' '}
                      {formatDateVN(bk.date)})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="card-surface divide-y divide-line">
              {activeBranch.weeklyHours.map((dh) => (
                <div
                  key={dh.dayIndex}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="w-48">
                    <SwitchToggle
                      checked={dh.isOpen}
                      label={dh.label}
                      description={dh.isOpen ? 'Mở cửa đón khách' : 'Đóng cửa nghỉ'}
                      onChange={(nextOpen) => {
                        setBranches((prev) =>
                          prev.map((b) =>
                            b.id === activeBranch.id
                              ? {
                                  ...b,
                                  weeklyHours: b.weeklyHours.map((d) =>
                                    d.dayIndex === dh.dayIndex ? { ...d, isOpen: nextOpen } : d
                                  ),
                                }
                              : b
                          )
                        );
                      }}
                    />
                  </div>

                  {dh.isOpen ? (
                    <div className="flex-1 flex flex-wrap items-center gap-3">
                      {dh.ranges.map((rg, idx) => (
                        <div key={idx} className="inline-flex items-center gap-2 bg-canvas p-2 rounded-control border border-line num-tabular text-xs">
                          <select
                            aria-label={`Giờ mở ${dh.label}`}
                            value={rg.open}
                            onChange={(e) => {
                              const val = e.target.value;
                              setBranches((prev) =>
                                prev.map((b) =>
                                  b.id === activeBranch.id
                                    ? {
                                        ...b,
                                        weeklyHours: b.weeklyHours.map((d) =>
                                          d.dayIndex === dh.dayIndex
                                            ? {
                                                ...d,
                                                ranges: d.ranges.map((r, ri) => (ri === idx ? { ...r, open: val } : r)),
                                              }
                                            : d
                                        ),
                                      }
                                    : b
                                )
                              );
                            }}
                            className="h-8 rounded border border-line px-2 bg-surface"
                          >
                            {['05:30', '06:00', '07:00', '13:00'].map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <span>đến</span>
                          <select
                            aria-label={`Giờ đóng ${dh.label}`}
                            value={rg.close}
                            onChange={(e) => {
                              const val = e.target.value;
                              setBranches((prev) =>
                                prev.map((b) =>
                                  b.id === activeBranch.id
                                    ? {
                                        ...b,
                                        weeklyHours: b.weeklyHours.map((d) =>
                                          d.dayIndex === dh.dayIndex
                                            ? {
                                                ...d,
                                                ranges: d.ranges.map((r, ri) => (ri === idx ? { ...r, close: val } : r)),
                                              }
                                            : d
                                        ),
                                      }
                                    : b
                                )
                              );
                            }}
                            className="h-8 rounded border border-line px-2 bg-surface"
                          >
                            {['12:00', '18:00', '21:00', '22:00', '23:00'].map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setBranches((prev) =>
                            prev.map((b) =>
                              b.id === activeBranch.id
                                ? {
                                    ...b,
                                    weeklyHours: b.weeklyHours.map((d) =>
                                      d.dayIndex === dh.dayIndex
                                        ? { ...d, ranges: [...d.ranges, { open: '17:00', close: '22:00' }] }
                                        : d
                                    ),
                                  }
                                : b
                            )
                          );
                        }}
                      >
                        Thêm khoảng giờ
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs text-ink-secondary italic">Chi nhánh nghỉ phục vụ trong ngày này</span>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Button
                variant="primary"
                onClick={() =>
                  addToast(
                    affectedBookings.length > 0
                      ? 'Đã lưu giờ mới (Lưu ý liên hệ khách của các Booking bị ảnh hưởng)'
                      : 'Đã lưu cấu hình giờ hoạt động tuần',
                    affectedBookings.length > 0 ? 'warning' : 'success'
                  )
                }
              >
                Lưu lịch giờ hoạt động
              </Button>
            </div>
          </div>
        )}

        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title={editingBranch ? `Sửa ${editingBranch.name}` : 'Thêm chi nhánh mới'}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={handleSaveBranch}>
                Lưu chi nhánh
              </Button>
            </>
          }
        >
          <TextInput label="Tên chi nhánh" required value={formName} onChange={(e) => setFormName(e.target.value)} />
          <TextInput label="Địa chỉ" required value={formAddress} onChange={(e) => setFormAddress(e.target.value)} />
          <TextInput label="Số điện thoại hotline" value={formPhone} onChange={(e) => setFormPhone(e.target.value)} />
          <SwitchToggle
            checked={formActive}
            onChange={setFormActive}
            label="Đang hoạt động đón khách"
            description="Tắt nếu chi nhánh đang tạm ngừng sửa chữa lớn."
          />
        </Drawer>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   2. LOẠI SÂN & SÂN THEO CHI NHÁNH (/admin/courts)
========================================================= */
export const AdminCourtsPage: React.FC = () => {
  const {
    role,
    branches,
    adminBranchFilter,
    courtTypes,
    setCourtTypes,
    courts,
    setCourts,
    bookings,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [tab, setTab] = useState<'courts' | 'types'>('courts');
  const [branchId, setBranchId] = useState(adminBranchFilter === 'all' ? 'b-q1' : adminBranchFilter);

  // Court Drawer
  const [courtDrawerOpen, setCourtDrawerOpen] = useState(false);
  const [editCourt, setEditCourt] = useState<Court | null>(null);
  const [cCode, setCCode] = useState('');
  const [cTypeId, setCTypeId] = useState('ct-std');
  const [cStatus, setCStatus] = useState<CourtStatus>('ready');
  const [cNote, setCNote] = useState('');

  // Court Type Modal
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editType, setEditType] = useState<CourtType | null>(null);
  const [tName, setTName] = useState('');
  const [tDesc, setTDesc] = useState('');

  if (role !== 'Admin') return <ErrorStateScreen code="403" />;

  const branchCourts = courts.filter((c) => c.branchId === branchId);
  const upcomingCountForEditCourt = editCourt
    ? bookings.filter((b) => b.courtId === editCourt.id && ['held', 'confirmed'].includes(b.status)).length
    : 0;

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Quản lý Loại sân & Danh sách sân</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Định nghĩa hạng sân tiêu chuẩn / VIP mái che và quản lý trạng thái vận hành từng mã sân theo chi nhánh.
            </p>
          </div>
          {tab === 'courts' ? (
            <Button
              variant="primary"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setEditCourt(null);
                const br = branches.find((b) => b.id === branchId);
                setCCode(`${br?.code || 'Q1'}-0${branchCourts.length + 1}`);
                setCTypeId('ct-std');
                setCStatus('ready');
                setCNote('');
                setCourtDrawerOpen(true);
              }}
            >
              Thêm mã sân mới
            </Button>
          ) : (
            <Button
              variant="primary"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setEditType(null);
                setTName('');
                setTDesc('');
                setTypeModalOpen(true);
              }}
            >
              Thêm loại sân
            </Button>
          )}
        </div>

        <Tabs
          tabs={[
            { id: 'courts', label: 'Sân theo chi nhánh', count: branchCourts.length },
            { id: 'types', label: 'Danh mục Loại sân', count: courtTypes.length },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as 'courts' | 'types')}
        />

        {tab === 'courts' ? (
          <div className="space-y-4">
            <div className="max-w-xs">
              <SelectInput
                label="Chọn chi nhánh"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                options={branches.map((b) => ({ value: b.id, label: b.name }))}
              />
            </div>

            <div className="card-surface overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                    <th className="py-3.5 px-4">Mã sân</th>
                    <th className="py-3.5 px-4">Loại sân</th>
                    <th className="py-3.5 px-4">Trạng thái</th>
                    <th className="py-3.5 px-4">Booking sắp tới</th>
                    <th className="py-3.5 px-4">Ghi chú kỹ thuật</th>
                    <th className="py-3.5 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {branchCourts.map((c) => {
                    const ct = courtTypes.find((t) => t.id === c.courtTypeId);
                    const upCount = bookings.filter(
                      (b) => b.courtId === c.id && ['held', 'confirmed'].includes(b.status)
                    ).length;
                    return (
                      <tr key={c.id} className="hover:bg-surface-muted/40">
                        <td className="py-3.5 px-4 font-bold text-ink num-tabular">{c.code}</td>
                        <td className="py-3.5 px-4">{ct?.name}</td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3.5 px-4 num-tabular text-xs font-semibold text-brand">
                          {upCount} ca sắp tới
                        </td>
                        <td className="py-3.5 px-4 text-xs text-ink-secondary">{c.note || '—'}</td>
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditCourt(c);
                              setCCode(c.code);
                              setCTypeId(c.courtTypeId);
                              setCStatus(c.status);
                              setCNote(c.note || '');
                              setCourtDrawerOpen(true);
                            }}
                          >
                            Sửa / Đổi trạng thái
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {courtTypes.map((ct) => (
              <div key={ct.id} className="card-surface p-6 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-ink">{ct.name}</h2>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-brand-soft text-brand font-semibold">
                      {courts.filter((c) => c.courtTypeId === ct.id).length} sân toàn chuỗi
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-ink-secondary">{ct.surfaceSpec}</p>
                  <p className="text-sm text-ink-secondary leading-relaxed">{ct.description}</p>
                </div>
                <div className="pt-3 border-t border-line flex justify-end">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditType(ct);
                      setTName(ct.name);
                      setTDesc(ct.description);
                      setTypeModalOpen(true);
                    }}
                  >
                    Chỉnh sửa loại sân
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Drawer: Thêm / Sửa Sân (Hiện cảnh báo số Booking sắp tới khi đổi trạng thái!) */}
        <Drawer
          open={courtDrawerOpen}
          onClose={() => setCourtDrawerOpen(false)}
          title={editCourt ? `Chỉnh sửa sân ${editCourt.code}` : 'Thêm sân mới'}
          footer={
            <>
              <Button variant="secondary" onClick={() => setCourtDrawerOpen(false)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (editCourt) {
                    setCourts((prev) =>
                      prev.map((c) =>
                        c.id === editCourt.id
                          ? { ...c, code: cCode, courtTypeId: cTypeId, status: cStatus, note: cNote }
                          : c
                      )
                    );
                    addToast(`Đã cập nhật sân ${cCode}`, 'success');
                  } else {
                    setCourts((prev) => [
                      ...prev,
                      {
                        id: `c-${Date.now()}`,
                        code: cCode,
                        branchId,
                        courtTypeId: cTypeId,
                        status: cStatus,
                        note: cNote,
                      },
                    ]);
                    addToast(`Đã thêm sân ${cCode}`, 'success');
                  }
                  setCourtDrawerOpen(false);
                }}
              >
                Lưu thông tin sân
              </Button>
            </>
          }
        >
          <TextInput label="Mã sân" required value={cCode} onChange={(e) => setCCode(e.target.value)} />
          <SelectInput
            label="Loại sân"
            value={cTypeId}
            onChange={(e) => setCTypeId(e.target.value)}
            options={courtTypes.map((t) => ({ value: t.id, label: t.name }))}
          />
          <SelectInput
            label="Trạng thái vận hành"
            value={cStatus}
            onChange={(e) => setCStatus(e.target.value as CourtStatus)}
            options={[
              { value: 'ready', label: 'Sẵn sàng đón khách' },
              { value: 'maintenance', label: 'Đang bảo trì kỹ thuật' },
              { value: 'inactive', label: 'Tạm ngừng khai thác' },
            ]}
          />
          {editCourt && cStatus !== 'ready' && upcomingCountForEditCourt > 0 && (
            <InlineBanner
              tone="warning"
              title={`Sân này đang có ${upcomingCountForEditCourt} Booking sắp tới`}
              description="Khi chuyển sang Bảo trì hoặc Tạm ngừng, lễ tân cần đổi sân cho các khách đã đặt trước trong mục Vận hành Booking."
            />
          )}
          <TextInput
            label="Ghi chú kỹ thuật"
            value={cNote}
            onChange={(e) => setCNote(e.target.value)}
            placeholder="Ví dụ: Bảo dưỡng đèn LED…"
          />
        </Drawer>

        {/* Modal: Thêm / Sửa Loại sân */}
        <Modal
          open={typeModalOpen}
          onClose={() => setTypeModalOpen(false)}
          title={editType ? 'Chỉnh sửa Loại sân' : 'Thêm Loại sân mới'}
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setTypeModalOpen(false)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  if (!tName.trim()) return;
                  if (editType) {
                    setCourtTypes((prev) =>
                      prev.map((t) => (t.id === editType.id ? { ...t, name: tName, description: tDesc } : t))
                    );
                  } else {
                    setCourtTypes((prev) => [
                      ...prev,
                      {
                        id: `ct-${Date.now()}`,
                        name: tName,
                        surfaceSpec: 'Mặt sân tiêu chuẩn Acrylic',
                        isCovered: true,
                        description: tDesc,
                      },
                    ]);
                  }
                  setTypeModalOpen(false);
                  addToast('Đã lưu danh mục loại sân', 'success');
                }}
              >
                Lưu loại sân
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <TextInput label="Tên loại sân" required value={tName} onChange={(e) => setTName(e.target.value)} />
            <TextInput label="Mô tả đặc điểm" value={tDesc} onChange={(e) => setTDesc(e.target.value)} />
          </div>
        </Modal>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   3. MA TRẬN BẢNG GIÁ & THỬ BÁO GIÁ (/admin/prices)
========================================================= */
export const AdminPricesPage: React.FC = () => {
  const {
    role,
    branches,
    courtTypes,
    priceRules,
    setPriceRules,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [branchId, setBranchId] = useState('b-q1');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<PriceRule | null>(null);

  const [ruleTypeId, setRuleTypeId] = useState('ct-std');
  const [ruleDayGroup, setRuleDayGroup] = useState<DayGroup>('weekday');
  const [ruleStart, setRuleStart] = useState('16:00');
  const [ruleEnd, setRuleEnd] = useState('18:00');
  const [rulePrice, setRulePrice] = useState('120000');
  const [ruleEffDate, setRuleEffDate] = useState('2026-12-07');
  const [overlapError, setOverlapError] = useState<string | undefined>();

  // Quick Quote Tester state
  const [testTypeId, setTestTypeId] = useState('ct-std');
  const [testStart, setTestStart] = useState('16:30');
  const [testDuration, setTestDuration] = useState(90);

  if (role !== 'Admin') return <ErrorStateScreen code="403" />;

  const branchRules = priceRules.filter((r) => r.branchId === branchId);

  const testQuote = useMemo(
    () =>
      calculateDetailedQuote({
        branchId,
        courtTypeId: testTypeId,
        date: TODAY_STR,
        startTime: testStart,
        durationMinutes: testDuration,
        courtCount: 1,
        priceRules,
      }),
    [branchId, testTypeId, testStart, testDuration, priceRules]
  );

  // Check missing time coverage between 06:00 and 22:00
  const hasCoverageGap = useMemo(() => {
    for (const ct of courtTypes) {
      for (const dg of ['weekday', 'weekend'] as DayGroup[]) {
        const rules = branchRules.filter((r) => r.courtTypeId === ct.id && r.dayGroup === dg);
        const coveredMinutes = rules.reduce(
          (sum, r) => sum + (timeToMinutes(r.endTime) - timeToMinutes(r.startTime)),
          0
        );
        if (coveredMinutes < (22 - 6) * 60) return `${ct.name} (${dg === 'weekday' ? 'Ngày thường' : 'Cuối tuần'})`;
      }
    }
    return null;
  }, [branchRules, courtTypes]);

  const handleSavePriceRule = () => {
    const sMin = timeToMinutes(ruleStart);
    const eMin = timeToMinutes(ruleEnd);
    if (eMin <= sMin) {
      setOverlapError('Giờ kết thúc phải lớn hơn giờ bắt đầu.');
      return;
    }

    const conflict = branchRules.find(
      (r) =>
        r.id !== editingRule?.id &&
        r.courtTypeId === ruleTypeId &&
        r.dayGroup === ruleDayGroup &&
        timeToMinutes(r.startTime) < eMin &&
        timeToMinutes(r.endTime) > sMin
    );

    if (conflict) {
      setOverlapError(
        `Chồng lấn khung giờ với quy tắc hiện có (${conflict.startTime}–${conflict.endTime}: ${formatVND(
          conflict.pricePerHour
        )}/giờ). Vui lòng chỉnh lại mốc giờ.`
      );
      return;
    }

    setOverlapError(undefined);
    if (editingRule) {
      setPriceRules((prev) =>
        prev.map((r) =>
          r.id === editingRule.id
            ? {
                ...r,
                courtTypeId: ruleTypeId,
                dayGroup: ruleDayGroup,
                startTime: ruleStart,
                endTime: ruleEnd,
                pricePerHour: Number(rulePrice) || 90000,
                effectiveFrom: ruleEffDate,
              }
            : r
        )
      );
      addToast('Đã cập nhật quy tắc giá', 'success');
    } else {
      setPriceRules((prev) => [
        ...prev,
        {
          id: `pr-${Date.now()}`,
          branchId,
          courtTypeId: ruleTypeId,
          dayGroup: ruleDayGroup,
          startTime: ruleStart,
          endTime: ruleEnd,
          pricePerHour: Number(rulePrice) || 90000,
          effectiveFrom: ruleEffDate,
        },
      ]);
      addToast('Đã thêm quy tắc giá mới', 'success');
    }
    setDrawerOpen(false);
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Ma trận Bảng giá theo Khung giờ</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Hàng là Loại sân, cột là Nhóm ngày (Thường / Cuối tuần). Bấm trực tiếp vào từng chip khung giờ để sửa giá.
            </p>
          </div>
          <Button
            variant="primary"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setEditingRule(null);
              setOverlapError(undefined);
              setRuleStart('16:00');
              setRuleEnd('18:00');
              setDrawerOpen(true);
            }}
          >
            Thêm quy tắc giá
          </Button>
        </div>

        <div className="max-w-xs">
          <SelectInput
            label="Chi nhánh áp dụng bảng giá"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            options={branches.map((b) => ({ value: b.id, label: b.name }))}
          />
        </div>

        {hasCoverageGap && (
          <InlineBanner
            tone="warning"
            title={`Cảnh báo thiếu khung giá trong giờ mở cửa (06:00–22:00): ${hasCoverageGap}`}
            description="Vui lòng bổ sung quy tắc giá để phủ kín toàn bộ các khung 30 phút trong giờ mở cửa."
          />
        )}

        {/* Matrix Table: Rows = Court Type, Cols = Weekday / Weekend */}
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                <th className="py-3.5 px-5 w-56">Loại sân</th>
                <th className="py-3.5 px-5">Ngày thường (Thứ 2 – Thứ 6)</th>
                <th className="py-3.5 px-5">Cuối tuần (Thứ 7 & Chủ nhật)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {courtTypes.map((ct) => (
                <tr key={ct.id}>
                  <td className="py-4 px-5 align-top">
                    <p className="font-bold text-ink">{ct.name}</p>
                    <p className="text-xs text-ink-secondary mt-0.5">{ct.isCovered ? 'Có mái che' : 'Ngoài trời'}</p>
                  </td>
                  {(['weekday', 'weekend'] as DayGroup[]).map((dg) => {
                    const cellRules = branchRules
                      .filter((r) => r.courtTypeId === ct.id && r.dayGroup === dg)
                      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
                    return (
                      <td key={dg} className="py-4 px-5 align-top">
                        <div className="flex flex-wrap gap-2">
                          {cellRules.map((rule) => (
                            <button
                              key={rule.id}
                              type="button"
                              onClick={() => {
                                setEditingRule(rule);
                                setRuleTypeId(rule.courtTypeId);
                                setRuleDayGroup(rule.dayGroup);
                                setRuleStart(rule.startTime);
                                setRuleEnd(rule.endTime);
                                setRulePrice(String(rule.pricePerHour));
                                setRuleEffDate(rule.effectiveFrom);
                                setOverlapError(undefined);
                                setDrawerOpen(true);
                              }}
                              className="inline-flex items-center gap-2 px-3 py-2 rounded-control border border-line bg-canvas hover:border-brand hover:bg-brand-soft/40 transition-colors duration-150 cursor-pointer num-tabular text-left"
                            >
                              <div>
                                <span className="block text-xs font-semibold text-ink">
                                  {rule.startTime} – {rule.endTime}
                                </span>
                                <span className="block text-xs font-bold text-brand">
                                  {formatVND(rule.pricePerHour)}/giờ
                                </span>
                              </div>
                              <Edit3 className="w-3.5 h-3.5 text-ink-secondary" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Interactive Quick Quote Preview Bar */}
        <section className="card-surface p-5 space-y-4 bg-brand-soft/35 border-[#B8DFCE]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-ink">Thanh xem trước — Thử tính báo giá tự động</h2>
              <p className="text-xs text-ink-secondary">
                Kiểm tra ngay công thức cộng dồn từng block 30 phút khi vắt qua mốc đổi giá 17:00.
              </p>
            </div>
            <div className="text-right num-tabular">
              <span className="text-xs text-ink-secondary block">Tổng tiền báo khách</span>
              <span className="text-2xl font-bold text-brand">{formatVND(testQuote.totalCourtFee)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <SelectInput
              label="Loại sân thử"
              value={testTypeId}
              onChange={(e) => setTestTypeId(e.target.value)}
              options={courtTypes.map((ct) => ({ value: ct.id, label: ct.name }))}
            />
            <SelectInput
              label="Giờ bắt đầu"
              value={testStart}
              onChange={(e) => setTestStart(e.target.value)}
              options={generateHalfHourSlots('06:00', '20:30').map((s) => ({ value: s, label: s }))}
            />
            <SelectInput
              label="Thời lượng"
              value={String(testDuration)}
              onChange={(e) => setTestDuration(Number(e.target.value))}
              options={[
                { value: '60', label: '60 phút' },
                { value: '90', label: '90 phút (Vắt qua 2 mức giá nếu đặt 16:30)' },
                { value: '120', label: '120 phút' },
              ]}
            />
          </div>
        </section>

        {/* Drawer: Thêm / Sửa Quy tắc giá (Có kiểm tra chồng khung giờ báo lỗi đỏ dưới ô!) */}
        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title={editingRule ? 'Chỉnh sửa Quy tắc giá' : 'Thêm Quy tắc giá mới'}
          subtitle="Hệ thống kiểm tra tự động không cho phép 2 quy tắc chồng khung giờ."
          footer={
            <>
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={handleSavePriceRule}>
                Lưu quy tắc giá
              </Button>
            </>
          }
        >
          <SelectInput
            label="Loại sân"
            value={ruleTypeId}
            onChange={(e) => setRuleTypeId(e.target.value)}
            options={courtTypes.map((ct) => ({ value: ct.id, label: ct.name }))}
          />
          <SelectInput
            label="Nhóm ngày"
            value={ruleDayGroup}
            onChange={(e) => setRuleDayGroup(e.target.value as DayGroup)}
            options={[
              { value: 'weekday', label: 'Ngày thường (Thứ 2 – Thứ 6)' },
              { value: 'weekend', label: 'Cuối tuần (Thứ 7 – Chủ nhật)' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3.5">
            <SelectInput
              label="Giờ bắt đầu"
              value={ruleStart}
              onChange={(e) => setRuleStart(e.target.value)}
              options={generateHalfHourSlots('06:00', '21:30').map((s) => ({ value: s, label: s }))}
              error={overlapError}
            />
            <SelectInput
              label="Giờ kết thúc"
              value={ruleEnd}
              onChange={(e) => setRuleEnd(e.target.value)}
              options={[...generateHalfHourSlots('06:30', '22:00'), '22:00'].map((s) => ({ value: s, label: s }))}
            />
          </div>
          <TextInput
            label="Đơn giá mỗi giờ (VND)"
            type="number"
            value={rulePrice}
            onChange={(e) => setRulePrice(e.target.value)}
          />
          <div>
            <label htmlFor="eff-date" className="block text-sm font-medium text-ink mb-1.5">
              Ngày bắt đầu hiệu lực
            </label>
            <input
              id="eff-date"
              type="date"
              value={ruleEffDate}
              onChange={(e) => setRuleEffDate(e.target.value)}
              className="w-full h-10 rounded-control border border-line px-3 text-sm num-tabular bg-surface"
            />
          </div>
        </Drawer>
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   4. DANH MỤC DỊCH VỤ & CẤU HÌNH THEO CHI NHÁNH (/admin/services)
========================================================= */
export const AdminServicesPage: React.FC = () => {
  const { role, branches, services, setServices, simState, setSimState, addToast } = useApp();
  const [tab, setTab] = useState<'catalog' | 'by_branch'>('catalog');
  const [branchId, setBranchId] = useState('b-q1');

  if (role !== 'Admin') return <ErrorStateScreen code="403" />;

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">Danh mục Dịch vụ Phụ trợ</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Quản lý dịch vụ cho thuê (vợt, bóng) và bán đứt (nước uống) kèm cấu hình bật/tắt & giá riêng từng chi nhánh.
          </p>
        </div>

        <InlineBanner
          tone="info"
          title="Chính sách vận hành dịch vụ"
          description="Hệ thống không quản lý định lượng tồn kho tự động; chi nhánh chỉ bật/tắt trạng thái sẵn sàng phục vụ và nhân viên lễ tân xác nhận khả dụng thực tế trước khi thu tiền."
        />

        <Tabs
          tabs={[
            { id: 'catalog', label: 'Danh mục gốc toàn chuỗi', count: services.length },
            { id: 'by_branch', label: 'Cấu hình Bật/Tắt & Giá theo chi nhánh' },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as 'catalog' | 'by_branch')}
        />

        {tab === 'catalog' ? (
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
                  <th className="py-3.5 px-4">Tên dịch vụ</th>
                  <th className="py-3.5 px-4">Nhóm hình thức</th>
                  <th className="py-3.5 px-4">Đơn vị tính</th>
                  <th className="py-3.5 px-4 text-right">Giá tham chiếu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {services.map((sv) => (
                  <tr key={sv.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-ink">{sv.name}</p>
                      <p className="text-xs text-ink-secondary">{sv.description}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-muted border border-line">
                        {sv.category === 'rent' ? 'Cho thuê (Có kiểm trả)' : 'Bán đứt'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-ink-secondary">{sv.unit}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-brand num-tabular">
                      {formatVND(sv.defaultPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="max-w-xs">
              <SelectInput
                label="Chọn chi nhánh cấu hình"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                options={branches.map((b) => ({ value: b.id, label: b.name }))}
              />
            </div>

            <div className="card-surface divide-y divide-line">
              {services.map((sv) => {
                const cfg = sv.branchConfigs[branchId] || { enabled: true, price: sv.defaultPrice };
                return (
                  <div
                    key={sv.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <SwitchToggle
                      checked={cfg.enabled}
                      label={sv.name}
                      description={`${sv.category === 'rent' ? 'Cho thuê' : 'Bán tại quầy'} · Đơn vị: ${sv.unit}`}
                      onChange={(nextEnabled) => {
                        setServices((prev) =>
                          prev.map((item) =>
                            item.id === sv.id
                              ? {
                                  ...item,
                                  branchConfigs: {
                                    ...item.branchConfigs,
                                    [branchId]: { ...cfg, enabled: nextEnabled },
                                  },
                                }
                              : item
                          )
                        );
                        addToast(`Đã ${nextEnabled ? 'bật' : 'tắt'} "${sv.name}"`, 'info');
                      }}
                    />

                    <div className="flex items-center gap-3">
                      <label className="text-xs text-ink-secondary" htmlFor={`price-${sv.id}`}>
                        Giá tại chi nhánh (VND):
                      </label>
                      <input
                        id={`price-${sv.id}`}
                        type="number"
                        disabled={!cfg.enabled}
                        value={cfg.price}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setServices((prev) =>
                            prev.map((item) =>
                              item.id === sv.id
                                ? {
                                    ...item,
                                    branchConfigs: {
                                      ...item.branchConfigs,
                                      [branchId]: { ...cfg, price: val },
                                    },
                                  }
                                : item
                            )
                          );
                        }}
                        className="w-32 h-9 rounded-control border border-line px-3 text-sm font-semibold num-tabular bg-surface disabled:bg-surface-muted"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   5. LỊCH SÂN VẬN HÀNH 30 PHÚT (Staff, Admin — /ops/schedule)
========================================================= */
export const OpsSchedulePage: React.FC = () => {
  const {
    role,
    effectiveBranchId,
    branches,
    courts,
    courtTypes,
    bookings,
    maintenanceBlocks,
    tournaments,
    simState,
    setSimState,
  } = useApp();
  const navigate = useNavigate();

  const [date, setDate] = useState(TODAY_STR);
  const [selectedCell, setSelectedCell] = useState<ScheduleCellInfo | null>(null);

  if (role === 'Guest' || role === 'Customer') {
    return <ErrorStateScreen code="403" onRetryOrBack={() => navigate('/availability')} />;
  }

  const branch = branches.find((b) => b.id === effectiveBranchId) || branches[0];
  const branchCourts = courts.filter((c) => c.branchId === effectiveBranchId);

  const shiftDay = (delta: number) => {
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(y, m - 1, d + delta);
    const next = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
    setDate(next);
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">
              Lịch sân 30 phút — {branch.name}
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Bấm vào ô đã đặt để mở nhanh chi tiết Booking; bấm vào ô trống để Đặt Walk-in hoặc Lập bảo trì.
            </p>
          </div>

          {/* Date Switcher */}
          <div className="inline-flex items-center gap-2 bg-surface p-1.5 rounded-control border border-line">
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              aria-label="Ngày trước"
              className="p-1.5 rounded hover:bg-surface-muted cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              aria-label="Chọn ngày xem lịch sân"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-8 px-2 text-xs font-semibold num-tabular bg-transparent"
            />
            <button
              type="button"
              onClick={() => shiftDay(1)}
              aria-label="Ngày kế tiếp"
              className="p-1.5 rounded hover:bg-surface-muted cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <Button size="sm" variant="ghost" onClick={() => setDate(TODAY_STR)}>
              Hôm nay
            </Button>
          </div>
        </div>

        <CourtScheduleGrid
          date={date}
          courts={branchCourts}
          courtTypes={courtTypes}
          bookings={bookings}
          maintenanceBlocks={maintenanceBlocks}
          tournaments={tournaments}
          onSelectCell={setSelectedCell}
        />

        {/* Drawer / Modal when clicking a cell */}
        {selectedCell && selectedCell.booking ? (
          <Drawer
            open
            onClose={() => setSelectedCell(null)}
            title={`Booking ${selectedCell.booking.code}`}
            subtitle={`Sân ${selectedCell.court.code} · ${selectedCell.booking.startTime}–${selectedCell.booking.endTime}`}
            footer={
              <>
                <Button variant="secondary" onClick={() => setSelectedCell(null)}>
                  Đóng
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    setSelectedCell(null);
                    navigate('/ops/bookings');
                  }}
                >
                  Xử lý Check-in / Check-out
                </Button>
              </>
            }
          >
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Trạng thái</span>
                <StatusBadge status={selectedCell.booking.status} />
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Khách hàng</span>
                <span className="font-semibold">{selectedCell.booking.customerName}</span>
              </div>
              <div className="flex justify-between num-tabular">
                <span className="text-ink-secondary">Số điện thoại</span>
                <span className="font-semibold">{selectedCell.booking.customerPhone}</span>
              </div>
              <div className="flex justify-between num-tabular">
                <span className="text-ink-secondary">Tổng giá trị</span>
                <span className="font-bold text-brand">{formatVND(selectedCell.booking.totalEstimate)}</span>
              </div>
            </div>
          </Drawer>
        ) : selectedCell && selectedCell.kind === 'empty' ? (
          <Modal
            open
            onClose={() => setSelectedCell(null)}
            title={`Khung trống: Sân ${selectedCell.court.code} lúc ${selectedCell.slotTime}`}
            description={`Ngày ${formatDateVN(date)} · ${branch.name}`}
            size="sm"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                variant="primary"
                onClick={() => {
                  setSelectedCell(null);
                  navigate('/ops/bookings');
                }}
              >
                Đặt khách Walk-in
              </Button>
              <Button
                variant="secondary"
                leftIcon={<Wrench className="w-4 h-4" />}
                onClick={() => {
                  setSelectedCell(null);
                  navigate('/ops/maintenance');
                }}
              >
                Lập lịch bảo trì
              </Button>
            </div>
          </Modal>
        ) : selectedCell ? (
          <Modal
            open
            onClose={() => setSelectedCell(null)}
            title={`Sân ${selectedCell.court.code} — ${selectedCell.slotTime}`}
            size="sm"
          >
            <p className="text-sm text-ink-secondary">
              {selectedCell.kind === 'tournament'
                ? `Khung giờ này đang khóa cho trận giải đấu: ${selectedCell.tournamentName}.`
                : `Sân đang trong khung bảo trì: ${selectedCell.maintenance?.reason || selectedCell.court.note || 'Bảo dưỡng định kỳ'}.`}
            </p>
          </Modal>
        ) : null}
      </div>
    </PageStateBoundary>
  );
};

/* =========================================================
   6. BẢO TRÌ SÂN (Staff, Admin — /ops/maintenance) — Kèm kiểm tra lỗi 409 trùng Booking!
========================================================= */
export const OpsMaintenancePage: React.FC = () => {
  const {
    role,
    effectiveBranchId,
    branches,
    courts,
    bookings,
    maintenanceBlocks,
    setMaintenanceBlocks,
    simState,
    setSimState,
    addToast,
  } = useApp();

  const [pickedCourts, setPickedCourts] = useState<string[]>(['c-q1-04']);
  const [mntDate, setMntDate] = useState(TODAY_STR);
  const [mntStart, setMntStart] = useState('18:00');
  const [mntEnd, setMntEnd] = useState('19:30');
  const [reason, setReason] = useState('Kiểm tra định kỳ hệ thống đèn chiếu sáng & sơn vạch');
  const [conflict409Bookings, setConflict409Bookings] = useState<Booking[]>([]);

  if (role === 'Guest' || role === 'Customer') return <ErrorStateScreen code="403" />;

  const branch = branches.find((b) => b.id === effectiveBranchId) || branches[0];
  const branchCourts = courts.filter((c) => c.branchId === effectiveBranchId);
  const branchMnts = maintenanceBlocks.filter((m) => m.branchId === effectiveBranchId);

  const toggleCourt = (cid: string) => {
    setConflict409Bookings([]);
    setPickedCourts((prev) => (prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid]));
  };

  const handleScheduleMaintenance = (e: React.FormEvent) => {
    e.preventDefault();
    if (pickedCourts.length === 0) {
      addToast('Vui lòng chọn ít nhất 1 sân cần bảo trì', 'warning');
      return;
    }
    const sMin = timeToMinutes(mntStart);
    const eMin = timeToMinutes(mntEnd);
    if (eMin <= sMin) {
      addToast('Giờ kết thúc bảo trì phải sau giờ bắt đầu', 'warning');
      return;
    }

    // 409 CONFLICT CHECK AGAINST EXISTING BOOKINGS
    const conflicts = bookings.filter(
      (bk) =>
        bk.date === mntDate &&
        pickedCourts.includes(bk.courtId) &&
        ['held', 'confirmed', 'checked-in'].includes(bk.status) &&
        timeToMinutes(bk.startTime) < eMin &&
        timeToMinutes(bk.endTime) > sMin
    );

    if (conflicts.length > 0) {
      setConflict409Bookings(conflicts);
      addToast('Lỗi 409: Khung bảo trì trùng với Booking đã xác nhận', 'error');
      return;
    }

    setConflict409Bookings([]);
    const newBlock: MaintenanceBlock = {
      id: `mnt-${Date.now()}`,
      branchId: effectiveBranchId,
      courtIds: pickedCourts,
      date: mntDate,
      startTime: mntStart,
      endTime: mntEnd,
      reason,
      createdBy: role === 'Admin' ? 'Trương Hải Đăng (Admin)' : 'Phan Thanh Tùng (Staff)',
    };
    setMaintenanceBlocks((prev) => [newBlock, ...prev]);
    addToast('Đã lập lịch khóa sân bảo trì thành công', 'success');
  };

  return (
    <PageStateBoundary simState={simState} onResetSim={() => setSimState('normal')}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">
            Lịch Bảo trì Sân — {branch.name}
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Khóa một hoặc nhiều sân theo khung giờ bảo dưỡng. Hệ thống tự động chặn lưu (lỗi 409) nếu trùng Booking của khách.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Lập lịch bảo trì */}
          <form onSubmit={handleScheduleMaintenance} className="lg:col-span-5 card-surface p-6 space-y-4">
            <h2 className="text-base font-semibold text-ink">Lập lịch bảo trì mới</h2>

            <div className="space-y-2">
              <p className="text-sm font-medium text-ink">Chọn một hoặc nhiều sân</p>
              <div className="flex flex-wrap gap-2">
                {branchCourts.map((c) => {
                  const active = pickedCourts.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCourt(c.id)}
                      className={`px-3 py-1.5 rounded-control text-xs font-bold num-tabular border cursor-pointer ${
                        active
                          ? 'bg-brand text-white border-brand'
                          : 'bg-surface text-ink border-line hover:border-line-strong'
                      }`}
                    >
                      {c.code}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-ink-secondary">
                Gợi ý test 409: Chọn sân <strong>Q1-04</strong> khung <strong>18:00–19:30</strong> ngày hôm nay (đang có BK-2612-001) rồi bấm Lưu.
              </p>
            </div>

            <div>
              <label htmlFor="mnt-date" className="block text-sm font-medium text-ink mb-1.5">
                Ngày thực hiện
              </label>
              <input
                id="mnt-date"
                type="date"
                value={mntDate}
                onChange={(e) => {
                  setMntDate(e.target.value);
                  setConflict409Bookings([]);
                }}
                className="w-full h-10 rounded-control border border-line px-3 text-sm num-tabular bg-surface"
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <SelectInput
                label="Từ giờ"
                value={mntStart}
                onChange={(e) => {
                  setMntStart(e.target.value);
                  setConflict409Bookings([]);
                }}
                options={generateHalfHourSlots('06:00', '21:30').map((s) => ({ value: s, label: s }))}
              />
              <SelectInput
                label="Đến giờ"
                value={mntEnd}
                onChange={(e) => {
                  setMntEnd(e.target.value);
                  setConflict409Bookings([]);
                }}
                options={[...generateHalfHourSlots('06:30', '22:00'), '22:00'].map((s) => ({ value: s, label: s }))}
              />
            </div>

            <TextInput
              label="Lý do bảo trì"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />

            {/* 409 CONFLICT PANEL */}
            {conflict409Bookings.length > 0 && (
              <div
                role="alert"
                className="p-4 rounded-control bg-state-danger-bg border border-state-danger-border text-xs space-y-2"
              >
                <p className="font-bold text-state-danger">
                  409 Conflict — Không thể lưu do trùng {conflict409Bookings.length} Booking đã có:
                </p>
                <ul className="space-y-1 text-ink list-disc pl-4 num-tabular">
                  {conflict409Bookings.map((bk) => (
                    <li key={bk.id}>
                      <strong>{bk.code}</strong> ({courts.find((c) => c.id === bk.courtId)?.code}) ·{' '}
                      {bk.startTime}–{bk.endTime} · Khách: {bk.customerName}
                    </li>
                  ))}
                </ul>
                <p className="text-ink-secondary">
                  Vui lòng đổi sân cho các Booking trên trước, hoặc chọn khung giờ bảo trì khác (ví dụ 12:00–13:30).
                </p>
              </div>
            )}

            <Button type="submit" variant="primary" fullWidth>
              Lưu lịch bảo trì sân
            </Button>
          </form>

          {/* Danh sách đợt bảo trì */}
          <div className="lg:col-span-7 card-surface overflow-hidden">
            <div className="px-5 py-4 border-b border-line">
              <h2 className="text-base font-semibold text-ink">Các đợt bảo trì đã lập ({branchMnts.length})</h2>
            </div>
            <div className="divide-y divide-line">
              {branchMnts.map((m) => (
                <div key={m.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap num-tabular">
                      {m.courtIds.map((cid) => (
                        <span
                          key={cid}
                          className="px-2 py-0.5 rounded bg-state-orange-bg text-state-orange border border-state-orange-border text-xs font-bold"
                        >
                          {courts.find((c) => c.id === cid)?.code || cid}
                        </span>
                      ))}
                      <span className="text-sm font-bold text-ink">
                        {formatDateVN(m.date)} · {m.startTime} – {m.endTime}
                      </span>
                    </div>
                    <p className="text-sm text-ink">{m.reason}</p>
                    <p className="text-xs text-ink-secondary">Người lập: {m.createdBy}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setMaintenanceBlocks((prev) => prev.filter((x) => x.id !== m.id));
                      addToast('Đã mở khóa đợt bảo trì', 'info');
                    }}
                  >
                    Mở lại sân
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PageStateBoundary>
  );
};
