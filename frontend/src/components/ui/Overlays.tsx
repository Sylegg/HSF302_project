import React, { useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileQuestion,
  Inbox,
  Info,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { Button } from './Primitives';
import { SimPageState } from '../../types/domain';
import { ToastMessage } from '../../context/AppContext';

/* =========================================================
   1. MODAL & DANGER CONFIRMATION MODAL
========================================================= */
export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
  footer?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ open, onClose, title, description, size = 'md', footer, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const maxWidth = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
  }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1F1A]/50 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className={`relative z-10 w-full ${maxWidth} bg-surface rounded-card border border-line shadow-modal overflow-hidden`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-line">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-ink">
              {title}
            </h2>
            {description && <p className="text-xs text-ink-secondary mt-1">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="p-1.5 rounded-control text-ink-secondary hover:text-ink hover:bg-surface-muted cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        {children && <div className="px-6 py-5 max-h-[72vh] overflow-y-auto overscroll-contain">{children}</div>}
        {footer && (
          <div className="px-6 py-4 bg-surface-muted/60 border-t border-line flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  consequenceNote?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  children?: React.ReactNode;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  consequenceNote,
  confirmLabel = 'Xác nhận thực hiện',
  cancelLabel = 'Hủy bỏ',
  danger = false,
  children,
}) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <p className="text-sm text-ink-secondary leading-relaxed">{description}</p>
        {consequenceNote && (
          <div
            className={`p-3 rounded-control border text-xs leading-relaxed flex items-start gap-2.5 ${
              danger
                ? 'bg-state-danger-bg border-state-danger-border text-state-danger'
                : 'bg-state-warning-bg border-state-warning-border text-state-warning'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{consequenceNote}</span>
          </div>
        )}
        {children}
      </div>
    </Modal>
  );
};

/* =========================================================
   2. RIGHT DRAWER
========================================================= */
export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, widthClass = 'max-w-lg', footer, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F1F1A]/45 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <div className={`relative z-10 w-full ${widthClass} h-full bg-surface border-l border-line shadow-modal flex flex-col`}>
        <div className="px-6 py-4 border-b border-line flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 id="drawer-title" className="text-lg font-semibold text-ink">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-ink-secondary mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn chi tiết"
            className="p-1.5 rounded-control text-ink-secondary hover:text-ink hover:bg-surface-muted cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-6 space-y-5">{children}</div>
        {footer && (
          <div className="px-6 py-4 border-t border-line bg-surface-muted/60 flex items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================
   3. TOAST CONTAINER (aria-live="polite")
========================================================= */
export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-4 right-4 z-[60] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0 no-print"
    >
      {toasts.map((t) => {
        const Icon = {
          success: CheckCircle2,
          error: AlertCircle,
          warning: AlertTriangle,
          info: Info,
        }[t.type];

        const iconColor = {
          success: 'text-state-success',
          error: 'text-state-danger',
          warning: 'text-state-warning',
          info: 'text-state-info',
        }[t.type];

        return (
          <div
            key={t.id}
            className="pointer-events-auto bg-surface border border-line rounded-control shadow-elevated p-3.5 flex items-start gap-3"
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-ink">{t.title}</p>
              {t.description && <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Đóng thông báo"
              className="p-1 text-ink-secondary hover:text-ink rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

/* =========================================================
   4. SPECIAL PAGE STATES (Loading Skeleton, Empty, 403, 404, 409)
========================================================= */
export const EmptyStateBox: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="card-surface p-10 text-center flex flex-col items-center justify-center max-w-xl mx-auto my-4">
    <div className="w-12 h-12 rounded-full bg-brand-soft text-brand flex items-center justify-center mb-3.5">
      <Inbox className="w-6 h-6" aria-hidden="true" />
    </div>
    <h3 className="text-base font-semibold text-ink">{title}</h3>
    <p className="text-sm text-ink-secondary mt-1.5 max-w-md leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <div className="mt-5">
        <Button variant="primary" onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    )}
  </div>
);

export const SkeletonPageBlock: React.FC = () => (
  <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Đang tải dữ liệu…">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex-1 min-w-0 space-y-2">
        <div className="h-7 w-64 max-w-full bg-line rounded-control" />
        <div className="h-4 w-96 max-w-full bg-surface-muted rounded" />
      </div>
      <div className="h-10 w-36 max-w-full bg-line rounded-control" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="card-surface p-5 space-y-3">
          <div className="h-3.5 w-28 bg-surface-muted rounded" />
          <div className="h-7 w-32 bg-line rounded" />
          <div className="h-3 w-24 bg-surface-muted rounded" />
        </div>
      ))}
    </div>
    <div className="card-surface p-6 space-y-4">
      <div className="h-10 w-full bg-surface-muted rounded-control" />
      {[1, 2, 3, 4, 5].map((r) => (
        <div key={r} className="h-12 w-full bg-surface-muted/70 rounded" />
      ))}
    </div>
  </div>
);

export const ErrorStateScreen: React.FC<{
  code: '403' | '404' | '409';
  title?: string;
  description?: string;
  onRetryOrBack?: () => void;
  actionText?: string;
}> = ({ code, title, description, onRetryOrBack, actionText }) => {
  const defaults = {
    '403': {
      icon: ShieldAlert,
      tone: 'bg-state-danger-bg text-state-danger border-state-danger-border',
      title: '403 — Không có quyền truy cập khu vực này',
      desc: 'Vai trò hiện tại hoặc phạm vi chi nhánh được phân công của bạn không có quyền thực hiện thao tác này. Nhân viên (Staff) chỉ được thao tác trong chi nhánh được giao.',
      btn: 'Quay về trang phù hợp với vai trò',
    },
    '404': {
      icon: FileQuestion,
      tone: 'bg-surface-muted text-ink-secondary border-line',
      title: '404 — Không tìm thấy trang hoặc bản ghi',
      desc: 'Mã Booking, Order hoặc đường dẫn bạn yêu cầu không tồn tại hoặc đã được lưu trữ.',
      btn: 'Quay về trang chính',
    },
    '409': {
      icon: RefreshCw,
      tone: 'bg-state-warning-bg text-state-warning border-state-warning-border',
      title: '409 — Xung đột lịch sân hoặc trạng thái dữ liệu',
      desc: 'Khung giờ sân hoặc trạng thái Order vừa được người dùng khác cập nhật trước đó vài giây. Vui lòng tải lại dữ liệu mới nhất trước khi tiếp tục.',
      btn: 'Tải lại dữ liệu mới nhất',
    },
  }[code];

  const Icon = defaults.icon;

  return (
    <div className="card-surface p-10 max-w-xl mx-auto my-8 text-center">
      <div className={`w-12 h-12 rounded-full border mx-auto flex items-center justify-center mb-4 ${defaults.tone}`}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-ink">{title || defaults.title}</h2>
      <p className="text-sm text-ink-secondary mt-2 leading-relaxed">{description || defaults.desc}</p>
      {onRetryOrBack && (
        <div className="mt-6">
          <Button
            variant={code === '409' ? 'primary' : 'secondary'}
            leftIcon={code === '409' ? <RefreshCw className="w-4 h-4" /> : undefined}
            onClick={onRetryOrBack}
          >
            {actionText || defaults.btn}
          </Button>
        </div>
      )}
    </div>
  );
};

export const PageStateBoundary: React.FC<{
  simState: SimPageState;
  onResetSim: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  children: React.ReactNode;
}> = ({
  simState,
  onResetSim,
  emptyTitle = 'Chưa có dữ liệu trong danh sách này',
  emptyDescription = 'Khi có Booking, giao dịch hoặc cấu hình mới phát sinh, dữ liệu sẽ hiển thị đầy đủ tại đây.',
  children,
}) => {
  if (simState === 'loading') return <SkeletonPageBlock />;
  if (simState === 'empty') {
    return (
      <EmptyStateBox
        title={emptyTitle}
        description={emptyDescription}
        actionLabel="Khôi phục dữ liệu mẫu"
        onAction={onResetSim}
      />
    );
  }
  if (simState === '403' || simState === '404' || simState === '409') {
    return <ErrorStateScreen code={simState} onRetryOrBack={onResetSim} />;
  }
  return <>{children}</>;
};
