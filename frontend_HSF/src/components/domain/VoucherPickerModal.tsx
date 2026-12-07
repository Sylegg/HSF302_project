import React, { useState } from 'react';
import { Check, Tag, Ticket } from 'lucide-react';
import { CustomerVoucher } from '../../types/domain';
import { formatVND } from '../../utils/format';
import { Modal } from '../ui/Overlays';
import { Button } from '../ui/Primitives';

export const VoucherPickerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  vouchers: CustomerVoucher[];
  orderSubtotal: number;
  currentOrderCode?: string;
  selectedCode?: string;
  onApply: (code: string | null) => void;
}> = ({
  open,
  onClose,
  vouchers,
  orderSubtotal,
  currentOrderCode,
  selectedCode,
  onApply,
}) => {
  const [picked, setPicked] = useState<string | null>(selectedCode || null);

  const evaluated = vouchers.map((v) => {
    if (v.status === 'expired') {
      return { voucher: v, eligible: false, reason: `Đã hết hạn sử dụng (${v.validUntil})` };
    }
    if (v.status === 'used') {
      return { voucher: v, eligible: false, reason: 'Voucher đã được sử dụng cho đơn trước' };
    }
    if (v.status === 'held_for_order' && v.heldOrderCode !== currentOrderCode) {
      return { voucher: v, eligible: false, reason: `Đang tạm giữ cho đơn ${v.heldOrderCode}` };
    }
    if (orderSubtotal < v.minOrderAmount) {
      return {
        voucher: v,
        eligible: false,
        reason: `Chưa đạt đơn tối thiểu ${formatVND(v.minOrderAmount)} (thiếu ${formatVND(
          v.minOrderAmount - orderSubtotal
        )})`,
      };
    }
    return { voucher: v, eligible: true, reason: '' };
  });

  const activeVoucher = vouchers.find((v) => v.code === picked);
  const previewDiscount = activeVoucher ? Math.min(activeVoucher.discountAmount, orderSubtotal) : 0;
  const previewNewTotal = Math.max(0, orderSubtotal - previewDiscount);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chọn Voucher ưu đãi cho Order"
      description="Mỗi Order chỉ áp dụng tối đa 01 mã voucher hợp lệ."
      size="md"
      footer={
        <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs">
            <span className="text-ink-secondary">Tạm tính sau giảm: </span>
            <span className="text-sm font-bold text-brand num-tabular">{formatVND(previewNewTotal)}</span>
            {previewDiscount > 0 && (
              <span className="text-state-success font-medium ml-1.5 num-tabular">
                (−{formatVND(previewDiscount)})
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 justify-end">
            {selectedCode && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onApply(null);
                  onClose();
                }}
              >
                Gỡ voucher
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={onClose}>
              Đóng
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onApply(picked);
                onClose();
              }}
            >
              Áp dụng mã đã chọn
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        {evaluated.map(({ voucher, eligible, reason }) => {
          const isSelected = picked === voucher.code;
          return (
            <button
              key={voucher.id}
              type="button"
              disabled={!eligible}
              onClick={() => eligible && setPicked(isSelected ? null : voucher.code)}
              className={`w-full text-left p-4 rounded-control border transition-colors duration-150 flex items-start justify-between gap-3 ${
                !eligible
                  ? 'opacity-55 bg-surface-muted border-line cursor-not-allowed'
                  : isSelected
                  ? 'border-brand bg-brand-soft/60 cursor-pointer'
                  : 'border-line bg-surface hover:border-line-strong cursor-pointer'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-control flex items-center justify-center shrink-0 ${
                    eligible ? 'bg-brand-soft text-brand' : 'bg-line/70 text-ink-secondary'
                  }`}
                >
                  <Ticket className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-surface border border-line num-tabular">
                      {voucher.code}
                    </span>
                    <span className="text-sm font-semibold text-ink">{voucher.name}</span>
                  </div>
                  <p className="text-xs text-ink-secondary mt-1 num-tabular">
                    Đơn tối thiểu {formatVND(voucher.minOrderAmount)} · HSD: {voucher.validUntil}
                  </p>
                  {!eligible && (
                    <p className="text-xs font-medium text-state-danger mt-1 flex items-center gap-1">
                      <Tag className="w-3 h-3" aria-hidden="true" />
                      <span>{reason}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="shrink-0 flex flex-col items-end gap-1">
                <span className="text-sm font-bold text-brand num-tabular">
                  −{formatVND(voucher.discountAmount)}
                </span>
                {isSelected && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand">
                    <Check className="w-3.5 h-3.5" /> Đang chọn
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
