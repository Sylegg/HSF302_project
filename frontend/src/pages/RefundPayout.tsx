import type { Payout, Pickup, RefundView } from '../api/finance';
import { useJson, Notice } from './tv2/Shared';
import { TextInput, SelectInput } from '../components/ui/Primitives';

const banks = ['Vietcombank', 'BIDV', 'VietinBank', 'Agribank', 'MB Bank', 'Techcombank', 'ACB',
  'VPBank', 'TPBank', 'Sacombank', 'VIB', 'HDBank', 'SHB', 'OCB', 'NCB', 'LPBank', 'MSB', 'SeABank'];

export function validPayout(p: Payout) {
  return p.method === 'cash' || Boolean(p.bank?.trim() && p.holder?.trim() && /^[0-9]{6,24}$/.test(p.account ?? ''));
}

export function PickupPlace({ pickup }: { pickup?: Pickup }) {
  return pickup ? <div className="text-sm"><strong>Quầy {pickup.branch}</strong>
    <p className="text-ink-secondary">{pickup.address || 'Chi nhánh chưa cập nhật địa chỉ. Vui lòng liên hệ quầy trước khi đến.'}</p>
  </div> : null;
}

export function PayoutFields({ orderId, value, onChange }: {
  orderId: string; value: Payout; onChange: (p: Payout) => void;
}) {
  const pickup = useJson<Pickup>(`/orders/${encodeURIComponent(orderId)}/refund-pickup`);
  return <div className="space-y-3 rounded-lg border border-line p-3 bg-white">
    <SelectInput label="Cách nhận tiền" value={value.method}
      options={[{value:'cash', label:'Tiền mặt tại quầy'}, {value:'transfer', label:'Chuyển khoản ngân hàng'}]}
      onChange={event => onChange({method: event.target.value === 'cash' ? 'cash' : 'transfer'})} />
    <Notice error={pickup.error} retry={pickup.refresh} />
    {value.method === 'cash' ? <PickupPlace pickup={pickup.data}/> : <>
      {pickup.data && !pickup.data.transferAvailable && <p role="alert">Chưa cấu hình chuyển khoản. Vui lòng liên hệ quầy.</p>}
      <label className="block font-medium text-sm">Ngân hàng
        <input className="mt-1 block w-full rounded-md border border-line p-2" list="refund-banks" maxLength={120}
          value={value.bank ?? ''} onChange={e=>onChange({...value,bank:e.target.value})} placeholder="Chọn hoặc nhập tên ngân hàng"/>
      </label>
      <datalist id="refund-banks">{banks.map(b=><option key={b} value={b}/>)}</datalist>
      <TextInput label="Số tài khoản" required inputMode="numeric" maxLength={24} autoComplete="off"
        value={value.account ?? ''} onChange={e=>onChange({...value,account:e.target.value.replace(/[^0-9]/g,'')})}
        error={value.account && value.account.length < 6 ? 'Nhập từ 6 đến 24 chữ số.' : undefined}/>
      <TextInput label="Tên chủ tài khoản" required maxLength={120} autoComplete="off" value={value.holder ?? ''}
        onChange={e=>onChange({...value,holder:e.target.value})}/>
      <p className="text-xs text-ink-secondary">Kiểm tra kỹ số tài khoản. Không nhập số thẻ, mã OTP hoặc mật khẩu.</p>
    </>}
  </div>;
}

export function payoutLabel(row: RefundView) {
  const p = row.payout;
  if (p?.method === 'transfer') return 'Chuyển khoản · •••• ' + p.suffix;
  if (p?.method === 'cash') return 'Tiền mặt tại quầy';
  return 'VNPay';
}
