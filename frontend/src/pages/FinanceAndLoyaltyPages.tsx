import { bookingCode } from '../utils/format';
import { useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { branchOrdersPath, type OrderRecord } from '../api/tv1';
import { api, vnd } from '../api/tv2';
import { newRequestId } from '../api/tv3';
import { Button } from '../components/ui/Primitives';
import { useBranchScope } from '../context/BranchScope';
import { Cell, DataPanel, Heading, Notice, Table, useJson, useList, useWrite } from './tv2/Shared';

const field = 'rounded-lg border px-3 py-2 bg-white text-sm';
const panel = 'card-surface p-5 space-y-4 my-4';
const link = 'text-brand font-semibold hover:underline';

export function OnlinePaymentPage() { return <OrderPayment staff={false}/>; }
export function OnsiteCollectionPage() { return <OrderPayment staff/>; }

function OrderPayment({staff}: {staff:boolean}) {
  const {id = ''} = useParams();
  const [params] = useSearchParams();
  const {branchId} = useBranchScope();
  const branch = params.get('branchId') || branchId;
  const path = (staff ? branchOrdersPath(branch) : '/orders/me') + '/' + encodeURIComponent(id);
  const order = useJson<OrderRecord>(staff && !branch ? null : path);
  const o = order.data;
  const save = useWrite();
  const [channel,setChannel] = useState('cash');
  return <>
    <Heading title={staff ? 'Thu tiền tại sân' : 'Thanh toán trực tuyến'}/>
    {staff && !branch && <p>Chọn chi nhánh để xem đơn.</p>}
    <DataPanel {...order}>{o && <section className={panel}>
      <h2>Đơn #{o.id} · Chi nhánh #{o.branchId}</h2>
      <strong>{vnd(String(o.amountDue))}</strong>
      {o.collection ? <p>Đã ghi nhận khoản thu.</p> : o.orderStatus !== 'awaiting_collection'
        ? <p>Đơn chưa sẵn sàng hoặc đã đóng.</p>
        : o.orderKind === 'principal' && o.bookingId
          ? <p><Link className={link} to={staff ? '/ops/bookings?detailBookingId='+o.bookingId+'&branchId='+o.branchId : '/bookings/'+o.bookingId}>
              Mở lịch {bookingCode(o.bookingId)} để kiểm tra và thanh toán
            </Link></p>
          : !staff ? <p>Vui lòng thanh toán đơn dịch vụ tại quầy.</p>
          : <form key={path} className="flex gap-3 flex-wrap" onSubmit={event=>{
              event.preventDefault();
              const evidenceRef = new FormData(event.currentTarget).get('proof');
              if (window.confirm('Xác nhận đã nhận đủ '+vnd(String(o.amountDue))+' cho đơn #'+o.id+'?'))
                save.write(()=>api(path+'/collections','POST',{channel,evidenceRef,observedAmount:o.amountDue}),order.refresh);
            }}>
            <select className={field} aria-label="Phương thức thu" value={channel} onChange={e=>setChannel(e.target.value)}>
              <option value="cash">Tiền mặt</option><option value="bank_transfer">Chuyển khoản</option>
            </select>
            {channel==='bank_transfer' && <input name="proof" className={field} placeholder="Mã giao dịch đã xác minh" required maxLength={200}/>}
            <Button type="submit" disabled={save.pending}>Ghi nhận đã thu</Button>
          </form>}
      <Notice error={save.error}/>
    </section>}</DataPanel>
  </>;
}

type Entry = {transactionId:string; orderId?:string; observedAmount?:string; currency:string; reconciliationStatus:string};
export function AdminReconciliationPage() {
  const rows = useList<Entry>('/admin/reconciliation');
  return <>
    <Heading title="Đối soát giao dịch"><Button onClick={rows.refresh}>Tải lại</Button></Heading>
    <DataPanel {...rows} empty={!rows.data?.length}>
      <Table headings={['Giao dịch','Đơn','Số tiền ghi nhận','Đối soát']}>
        {rows.data?.map(r=><tr key={r.transactionId}>
          <Cell>#{r.transactionId}</Cell><Cell>{r.orderId || 'Chưa xác định'}</Cell>
          <Cell>{r.observedAmount ? r.observedAmount+' '+r.currency : 'Chưa ghi nhận'}</Cell>
          <Cell>{r.reconciliationStatus==='pending' ? 'Cần đối soát' : r.reconciliationStatus}</Cell>
        </tr>)}
      </Table>
    </DataPanel>
  </>;
}

type Refund = {id:string; orderId:string; amount:number; status:string; reason:string};
export function AdminRefundsPage() {
  const rows = useJson<Refund[]>('/admin/refunds');
  const save = useWrite();
  return <>
    <Heading title="Yêu cầu hoàn tiền"><Link className={link} to="/admin/reconciliation">Đối soát</Link></Heading>
    <Notice error={save.error}/>
    <DataPanel {...rows} empty={!rows.data?.length}>
      <Table headings={['Mã hoàn','Đơn','Số tiền','Lý do / chứng từ','Trạng thái','Xử lý']}>
        {rows.data?.map(r=><tr key={r.id}>
          <Cell>#{r.id}</Cell><Cell>#{r.orderId}</Cell><Cell>{vnd(String(r.amount))}</Cell>
          <Cell>{r.reason}</Cell><Cell>{r.status}</Cell>
          <Cell>{r.status==='Chờ duyệt' ? <><Button disabled={save.pending} onClick={()=>{
            if(window.confirm('Duyệt yêu cầu hoàn '+vnd(String(r.amount))+' cho đơn #'+r.orderId+'?'))
              save.write(()=>api('/admin/refunds/'+r.id+'/approve','POST'),rows.refresh);
          }}>Duyệt</Button>
          <form className="mt-2" onSubmit={event=>{
            event.preventDefault();
            const amount=new FormData(event.currentTarget).get('amount');
            if(window.confirm('Chuyển yêu cầu hoàn một phần sang đối soát riêng?'))
              save.write(()=>api('/admin/refunds/'+r.id+'/partial','POST',{amount}),rows.refresh);
          }}>
            <input type="number" className={field} required name="amount" min="1" max={r.amount-1} placeholder="Hoàn một phần (đ)"/>
            <Button type="submit" disabled={save.pending}>Chuyển đối soát</Button>
          </form></> : r.status==='Đã duyệt, chờ chứng từ' ?
            <form onSubmit={e=>{
              e.preventDefault();
              const evidenceRef=new FormData(e.currentTarget).get('proof');
              save.write(()=>api('/admin/refunds/'+r.id+'/record-result','POST',{evidenceRef}),rows.refresh);
            }}>
              <input className={field} name="proof" required placeholder="Chứng từ đã xác minh"/>
              <Button type="submit" disabled={save.pending}>Ghi nhận kết quả</Button>
            </form> : '—'}</Cell>
        </tr>)}
      </Table>
    </DataPanel>
  </>;
}

type Offer = {voucherOfferId:string; title:string; pointsCost:number; discountAmount:string; minOrderAmount:string; active:boolean};
type Wallet = {pointsBalance:number;
  ledger:{pointTransactionId:string;kind:string;points:number;recordedAt:string}[];
  vouchers:{voucherId:string;discountAmount:string;expiresAt:string;status:string}[]};
const statuses:Record<string,string> = {available:'Có thể dùng',held:'Đang giữ',used:'Đã dùng',expired:'Hết hạn',
  award:'Tích điểm',redemption:'Đổi voucher',refund_adjustment:'Điều chỉnh hoàn tiền'};

export function CustomerLoyaltyPage(){
  const wallet=useJson<Wallet>('/loyalty');
  const offers=useList<Offer>('/loyalty/voucher-offers');
  const save=useWrite();
  const requests=useRef(new Map<string,string>());
  function redeem(o:Offer){
    if(!window.confirm('Dùng '+o.pointsCost+' điểm để đổi '+o.title+'?')) return;
    const voucherOfferId=o.voucherOfferId;
    const redemptionRequestId=requests.current.get(voucherOfferId) || newRequestId();
    requests.current.set(voucherOfferId,redemptionRequestId);
    save.write(()=>api('/loyalty/redemptions','POST',{voucherOfferId,redemptionRequestId}),()=>{
      requests.current.delete(voucherOfferId);
      wallet.refresh();
      offers.refresh();
    });
  }
  return <>
    <Heading title="Điểm và voucher"><Link to="/bookings/new" className={link}>Đặt sân</Link></Heading>
    <Notice error={save.error}/>
    <DataPanel {...wallet}>{wallet.data && <>
      <section className={panel}><h2 className="text-xl font-bold">{wallet.data.pointsBalance} điểm</h2>
        <h3>Voucher của tôi</h3>
        {!wallet.data.vouchers.length && <p>Chưa có voucher.</p>}
        {wallet.data.vouchers.map(v=><p key={v.voucherId}>#{v.voucherId} · Giảm {vnd(v.discountAmount)} · {statuses[v.status] || v.status} · Hạn {new Date(v.expiresAt).toLocaleString('vi-VN')}</p>)}
      </section>
      <section className={panel}><h2 className="font-semibold">Đổi điểm</h2>
        <DataPanel {...offers} empty={!offers.data?.length}>
          {offers.data?.map(o=><div key={o.voucherOfferId} className="flex justify-between items-center gap-4 flex-wrap">
            <span>{o.title} · Giảm {vnd(o.discountAmount)} cho đơn từ {vnd(o.minOrderAmount)}</span>
            <Button disabled={save.pending || !o.active || o.pointsCost>(wallet.data?.pointsBalance ?? 0)} onClick={()=>redeem(o)}>Đổi {o.pointsCost} điểm</Button>
          </div>)}
        </DataPanel>
      </section>
      <Table headings={['Thời gian','Lịch sử điểm','Điểm']}>
        {wallet.data.ledger.map(r=><tr key={r.pointTransactionId}><Cell>{new Date(r.recordedAt).toLocaleString('vi-VN')}</Cell>
          <Cell>{statuses[r.kind] || r.kind}</Cell><Cell>{r.points}</Cell></tr>)}
      </Table>
    </>}</DataPanel>
  </>;
}

export function AdminVoucherOffersPage(){
  const path='/admin/voucher-offers';
  const rows=useList<Offer>(path);
  const save=useWrite();
  const [selected,select]=useState<Offer>();
  return <>
    <Heading title="Quản lý ưu đãi"/>
    <form key={selected?.voucherOfferId || 'new'} className={panel} onSubmit={e=>{
      e.preventDefault();
      const form=e.currentTarget;
      const data=new FormData(form);
      const body={title:data.get('title'),pointsCost:Number(data.get('pointsCost')),discountAmount:data.get('discountAmount'),
        minOrderAmount:data.get('minOrderAmount'),active:data.has('active')};
      save.write(()=>api(selected ? path+'/'+selected.voucherOfferId : path,selected?'PUT':'POST',body),()=>{
        select(undefined); form.reset(); rows.refresh();
      });
    }}>
      <div className="flex gap-4 flex-wrap items-end">
        <label>Tên ưu đãi<input className={'block '+field} name="title" required defaultValue={selected?.title}/></label>
        <label>Điểm đổi<input className={'block '+field} name="pointsCost" type="number" min="1" required defaultValue={selected?.pointsCost}/></label>
        <label>Giảm (đ)<input className={'block '+field} name="discountAmount" type="number" min="1" required defaultValue={selected?.discountAmount}/></label>
        <label>Đơn tối thiểu (đ)<input className={'block '+field} name="minOrderAmount" type="number" min="0" required defaultValue={selected?.minOrderAmount}/></label>
        <label><input name="active" type="checkbox" defaultChecked={selected?.active ?? true}/> Đang mở</label>
        <Button type="submit" disabled={save.pending}>{selected?'Lưu':'Tạo ưu đãi'}</Button>
        {selected && <Button type="button" onClick={()=>select(undefined)}>Hủy sửa</Button>}
      </div>
      <Notice error={save.error}/>
    </form>
    <DataPanel {...rows} empty={!rows.data?.length}>
      <Table headings={['Ưu đãi','Điểm đổi','Giảm','Đơn tối thiểu','Trạng thái','']}>
        {rows.data?.map(o=><tr key={o.voucherOfferId}><Cell>{o.title}</Cell><Cell>{o.pointsCost}</Cell>
          <Cell>{vnd(o.discountAmount)}</Cell><Cell>{vnd(o.minOrderAmount)}</Cell><Cell>{o.active?'Đang mở':'Đã tắt'}</Cell>
          <Cell><Button disabled={save.pending} onClick={()=>select(o)}>Sửa</Button></Cell></tr>)}
      </Table>
    </DataPanel>
  </>;
}
