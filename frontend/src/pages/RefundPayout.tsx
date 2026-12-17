import type { Payout, Pickup, RefundView } from '../api/finance';
import { useJson, Notice } from './tv2/Shared';
import { SelectInput, TextInput } from '../components/ui/Primitives';

export const REFUND_BANKS = ['Vietcombank', 'BIDV', 'VietinBank', 'Agribank', 'MB Bank', 'Techcombank', 'ACB',
  'VPBank', 'TPBank', 'Sacombank', 'VIB', 'HDBank', 'SHB', 'OCB', 'NCB', 'LPBank', 'MSB', 'SeABank'];

export function validPayout(p: Payout) {
  if (p.method === 'cash') return true;
  return p.method === 'transfer' && REFUND_BANKS.includes(p.bank ?? '')
    && Boolean(p.holder?.trim()) && /^[0-9]{6,24}$/.test(p.account ?? '');
}

export function PayoutFields({ orderId, value, onChange }: {
  orderId: string; value: Payout; onChange: (p: Payout) => void;
}) {
  const pickup = useJson<Pickup>(value.method === 'cash' ? `/orders/${encodeURIComponent(orderId)}/refund-pickup` : null);
  return <div className="space-y-3 rounded-lg border border-line p-3 bg-white">
    <SelectInput label="Cách nhận tiền" value={value.method}
      options={[{ value: 'cash', label: 'Tiền mặt tại chi nhánh' }, { value: 'transfer', label: 'Chuyển khoản ngân hàng' }]}
      onChange={event => onChange(event.target.value === 'cash' ? { method: 'cash' } : { method: 'transfer' })} />
    {value.method === 'cash' ? <>
      <Notice error={pickup.error} retry={pickup.refresh} />
      {pickup.data && <div className="text-sm"><strong>Quầy {pickup.data.branch}</strong>
        <p className="text-ink-secondary">{pickup.data.address || 'Chi nhánh chưa cập nhật địa chỉ. Vui lòng liên hệ quầy trước khi đến.'}</p>
      </div>}
      <p className="text-xs text-ink-secondary">Nhân viên chi nhánh trả tiền mặt và xác nhận trên trang quản lý.</p>
    </> : <>
      {pickup.data && !pickup.data.transferAvailable && <p role="alert">Chưa cấu hình khóa bảo vệ thông tin chuyển khoản.</p>}
      <SelectInput label="Ngân hàng" required value={value.bank ?? ''}
        options={[{ value: '', label: 'Chọn ngân hàng' }, ...REFUND_BANKS.map(bank => ({ value: bank, label: bank }))]}
        onChange={event => onChange({ ...value, method: 'transfer', bank: event.target.value })} />
      <TextInput label="Số tài khoản" required inputMode="numeric" maxLength={24} autoComplete="off"
        value={value.account ?? ''} onChange={e => onChange({ ...value, method: 'transfer', account: e.target.value.replace(/[^0-9]/g, '') })}
        error={value.account && value.account.length < 6 ? 'Nhập từ 6 đến 24 chữ số.' : undefined} />
      <TextInput label="Tên chủ tài khoản" required maxLength={120} autoComplete="off" value={value.holder ?? ''}
        onChange={e => onChange({ ...value, method: 'transfer', holder: e.target.value })} />
      <p className="text-xs text-ink-secondary">Admin chuyển khoản thủ công sau khi duyệt. Không nhập số thẻ, mã OTP hoặc mật khẩu.</p>
    </>}
  </div>;
}

export function payoutLabel(row: RefundView) {
  const p = row.payout;
  if (p?.method === 'cash') return 'Tiền mặt tại chi nhánh';
  if (p?.method === 'transfer') return 'Chuyển khoản · •••• ' + (p.suffix ?? '');
  return 'Chưa có tài khoản nhận';
}
