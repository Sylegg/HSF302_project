import { useState, useEffect, useRef, useId, type ReactNode, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, RefreshCw, ChevronRight, X, CalendarDays, SlidersHorizontal, ArrowLeft, ChartColumn } from 'lucide-react';
import { api } from '../api/tv2';
import { Notice, useJson, useWrite } from './tv2/Shared';
import { addDays, isoDateInZone } from './CoachPortalShared';
import './CoachIncome.css';
import { bookingCode, orderCode } from '../utils/format';

type Rate = {price:number; pct:number};
type Coach = Rate & {id:string; name:string; branch:string; requests:number; minutes:number; gross:number; earned:number; paid:number; unresolved:number};
import { recorded, canReview, dailyClose, type Drafts, due, earnings, estimate, inHistory, status, type Session } from './coachEarnings';
import { CalendarNav, CoachTimetable } from './CoachTimetable';
import { period, type View } from './coachCalendar';
import type { Hour } from '../api/tv2';
import { useCoachSync } from './useCoachSync';
type Batch = {id:string; workDay:string|null; blocked:number; period:string; amount:number; method:string; reference:string; note:string; paid:string; closed:string; voided:string; items:string};
type Ticket = {id:string; reservation:string; price:number; reason:string; created:string; decision:'approved'|'rejected'|'resolved'|null; reply:string};
type Statement = {sessions:Session[]; rate:Rate; batches:Batch[]; requests:Ticket[]};
type Mode = 'schedule'|'admin'|'profile'|'income';
const labels = {confirmed:'Sắp dạy',completed:'Hoàn tất',no_show:'Vắng mặt',cancelled:'Đã hủy'};
const decisions = {approved:'Đã duyệt',rejected:'Từ chối',resolved:'Đã phản hồi'};
const money = (n:number|null) => n == null ? '—' : n.toLocaleString('vi-VN')+' ₫';
const date = (s:string) => s.slice(0,10).split('-').reverse().join('/');
const time = (s:string) => s.slice(11,16);
const monthEnd = (m:string) => m ? m+'-'+new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate() : '';
const adminPath='/admin/coach-payroll';
function EarningsCards({rows}:{rows:Session[]}) {
  const s=earnings(rows);
  const held=rows.reduce((sum,row)=>sum+(row.earned==null?row.locked:0),0);
  const cards=[
    ['Dự kiến',money(s.forecast),'Lịch đã xác nhận'],
    ['Chờ đối soát',s.reviewCount && s.reviewCount===s.missing?'—':money(s.review),
      s.reviewCount+' buổi'+(s.missing?' · '+s.missing+' chưa rõ số tiền':' · tạm tính')],
    ['Đã ghi nhận',money(s.earned),s.completed+' buổi hoàn tất · '+s.minutes+' phút'],
    [s.outstanding<0?'Cần bù trừ':'Chờ thanh toán',money(Math.abs(s.outstanding)),held?'Tạm giữ '+money(held):'Gồm cả khoản đã chốt'],
    ['Đã nhận',money(s.paid),'Đã xác nhận chi trả'],
  ];
  return <div className="pay-totals">
    {cards.map(([label,value,hint],i)=><div key={label} title={hint}>
      <span>{label}</span><strong>{value}</strong>
      {(i===1 && !!s.reviewCount || i===2 || i===3 && !!held) && <small>{hint}</small>}
    </div>)}
  </div>;
}

function PayDialog({title,close,children}:{title:string;close:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null);
  const heading=useId();
  useEffect(()=>{
    const dialog=ref.current!;
    const overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    dialog.showModal();
    return ()=>{dialog.close();document.body.style.overflow=overflow};
  },[]);
  return <dialog ref={ref} className="pay pay-dialog" aria-labelledby={heading}
    onCancel={e=>{e.preventDefault();close()}}>
    <header className="pay-row"><h2 id={heading}>{title}</h2>
      <button type="button" aria-label="Đóng" onClick={close}><X size={18}/></button>
    </header>
    <div className="pay-content">{children}</div>
  </dialog>;
}

export function CoachEarningsSummary({from,to}:{from:string;to:string}) {
  const result=useJson<Statement>(from && to && from<=to ? '/coach/me/income?from='+from+'&to='+to : null,0,true);
  useCoachSync(result.refresh);
  return <section className="pay space-y-3 mb-5">
    <div className="pay-row"><h2>Thu nhập · {date(from)} – {date(to)}</h2>
      <Link to={'/coach/income?from='+from+'&to='+to}>Chi tiết thu nhập →</Link></div>
    <Notice error={result.error} retry={result.refresh}/>
    {result.data && <EarningsCards rows={result.data.sessions}/>}
  </section>;
}

// Excel XML uses typed cells, so labels and user-entered text never become formulas.
function excel(name:string, rows:(string|number|null)[][]) {
  const xml=rows.map(row=>'<Row>'+row.map(v=>'<Cell><Data ss:Type="'+(typeof v==='number'?'Number':'String')+'">'+
    String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+'</Data></Cell>').join('')+'</Row>').join('');
  const file=new Blob(['<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="CourtLine"><Table><Column ss:Width="120" ss:Span="15"/>',
    xml,'</Table></Worksheet></Workbook>'],{type:'application/vnd.ms-excel'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);
  a.download=name+'.xml';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

export function AdminPayroll() {
  const [month,setMonth]=useState(isoDateInZone(new Date()).slice(0,7));
  const [search,setSearch]=useState('');
  const [id,setId]=useState('');
  const result=useJson<Coach[]>(month ? adminPath+'?month='+month : null,0,true);
  useCoachSync(result.refresh);
  const rows=(result.data??[]).filter(c=>(c.name+' '+c.branch).toLowerCase().includes(search.trim().toLowerCase()));
  const selected=result.data?.find(c=>c.id===id);
  return <main className="pay space-y-5">
    <header className="pay-row"><div>{selected?<button className="link" onClick={()=>setId('')}><ArrowLeft size={16}/> Bảng lương HLV</button>:<><h1>Bảng lương HLV</h1><Link to="/admin/coaches">Giá thuê và tỷ lệ hưởng</Link></>}</div>
      <label>Kỳ lương<input type="month" required value={month} onChange={e=>setMonth(e.target.value)}/></label></header>
    <Notice error={result.error}/>
    {!selected && <section className="pay-box">
      <div className="pay-row"><input type="search" aria-label="Tìm HLV hoặc chi nhánh" placeholder="Tìm HLV hoặc chi nhánh" value={search} onChange={e=>setSearch(e.target.value)}/>
        <button disabled={!rows.length} onClick={()=>excel('Bang-luong-'+month,[['HLV','Chi nhánh','Phút','Phí thuê','Thù lao','Đã trả','Còn lại','Cần kiểm tra'],...rows.map(c=>[c.name,c.branch,c.minutes,c.gross,c.earned,c.paid,c.earned-c.paid,c.unresolved])])}><Download size={15}/> Xuất Excel</button></div>
      <div className="overflow-x-auto"><table><thead><tr>{['Huấn luyện viên','Giờ dạy','Phí thuê','Thù lao','Đã trả','Còn lại','Yêu cầu'].map(x=><th key={x}>{x}</th>)}</tr></thead>
      <tbody>{rows.map(c=><tr key={c.id}>
        <td><button className="link" onClick={()=>setId(c.id)}>{c.name} →</button><small>{c.branch} · {c.pct}%</small></td>
        <td>{c.minutes/60}</td><td>{money(c.gross)}</td><td>{money(c.earned)}</td><td>{money(c.paid)}</td>
        <td><strong>{money(c.earned-c.paid)}</strong>{!!c.unresolved && <small>{c.unresolved} cần kiểm tra</small>}</td><td>{c.requests}</td>
      </tr>)}</tbody></table></div>
      {!rows.length && <p>{result.loading?'Đang tải…':'Chưa có HLV trong danh sách.'}</p>}
    </section>}
    {selected ? <CoachIncome key={month+':'+id} mode="admin" coach={selected} month={month} changed={result.refresh}/> :
      null}
  </main>;
}

function Chart({rows}:{rows:Session[]}) {
  const [group,setGroup]=useState('7');
  const series=new Map<string,number>();
  for(const r of rows) if(recorded(r)!=null) {
    const key=r.starts.slice(0,+group);
    series.set(key,(series.get(key)??0)+(recorded(r)??0));
  }
  const max=Math.max(1,...series.values());
  return <section className="pay-box"><div className="pay-row"><h2>Thu nhập đã ghi nhận</h2>
    <select aria-label="Nhóm thu nhập" value={group} onChange={e=>setGroup(e.target.value)}><option value="10">Theo ngày</option><option value="7">Theo tháng</option><option value="4">Theo năm</option></select></div>
    <div className="max-h-64 overflow-auto">{[...series].map(([k,v])=><div key={k} className="flex gap-3 items-center py-2 text-sm">
      <span className="w-20">{k.split('-').reverse().join('/')}</span><div className="flex-1 h-2 rounded bg-emerald-50"><div className="h-full bg-emerald-700 rounded" style={{width:v/max*100+'%'}}/></div><strong>{money(v)}</strong>
    </div>)}</div>{!series.size && <p>Chưa ghi nhận thù lao.</p>}</section>;
}
function SessionRequest({ticket,admin,pending,onReply}:{
  ticket:Ticket;admin:boolean;pending:boolean;onReply:(event:FormEvent<HTMLFormElement>)=>void;
}) {
  const [open,setOpen]=useState(false);
  const [reply,setReply]=useState('');
  const active=admin && !ticket.decision;
  return <section className="rounded-lg border border-line p-3">
    <div className="pay-row">
      <small>{date(ticket.created)} · {time(ticket.created)}</small>
      <button type="button" className={active?'primary':'link'} aria-expanded={open}
        onClick={()=>setOpen(!open)}>{open?'Thu gọn':active?'Xử lý yêu cầu':ticket.decision?'Xem phản hồi':'Xem yêu cầu'}</button>
    </div>
    {open && <div className="mt-2 space-y-2">
      <p className="whitespace-pre-wrap"><strong>{admin?'HLV':'Bạn'}</strong> · {ticket.reason}</p>
      {ticket.reply && <p className="whitespace-pre-wrap"><strong>Admin</strong> · {ticket.reply}</p>}
      {active && <form onSubmit={onReply}>
        <input type="hidden" name="decision" value="resolved"/>
        <label>Phản hồi cho HLV<textarea className="w-full rounded border border-line p-2 font-normal"
          name="reply" rows={3} maxLength={500} required disabled={pending}
          value={reply} onChange={e=>setReply(e.target.value)}/></label>
        <button className="primary" disabled={pending||!reply.trim()}>Gửi phản hồi</button>
      </form>}
    </div>}
  </section>;
}

function DayClose({sessions,initialDay,focus,name,pending,commit}:{
  sessions:Session[];initialDay:string;focus?:string;name:string;pending:boolean;
  commit:(payload:ReturnType<typeof dailyClose>['payload'],onlyReview:boolean)=>void;
}) {
  const [day,setDay]=useState(initialDay);
  const [drafts,setDrafts]=useState<Drafts>({});
  const days=[...new Set(sessions.map(s=>s.starts.slice(0,10)))].sort();
  const {sessions:rows,payload,invalid}=dailyClose(sessions,day,drafts);
  const {lines,expected,reviews}=payload;
  const included=Object.keys(lines).length;
  function change(next:string) {
    if(Object.values(drafts).some(d=>d.amount||d.reason) && !window.confirm('Bỏ các thay đổi chưa lưu để chuyển ngày?')) return;
    setDrafts({});
    setDay(next);
  }
  if(focus && !rows.some(item=>canReview(item) && !item.disputed)) return null;
  return <section className="pay-day">
    {focus ? <strong>{rows.length>1?'Chốt ngày · '+date(day):'Đối soát & chốt ngày'}</strong> : <div className="pay-row">
      <strong>{name}</strong>
      <label>Ngày dạy
        <select value={day} disabled={pending} onChange={e=>change(e.target.value)}>
          {days.map(d=><option key={d} value={d}>{date(d)}</option>)}
        </select>
      </label>
    </div>}
    {rows.map(item=>{
      const single=focus && rows.length===1;
      const draft=drafts[item.id]??{amount:'',reason:''};
      const editable=canReview(item) && !item.disputed;
      const label=lines[item.id]!=null?money(lines[item.id]):'Bỏ qua · '+(item.locked?'Đã chốt':status(item));
      return <div key={item.id} className="pay-day-item">
        {!single && <div className="pay-row">
          <b>{time(item.starts)} – {time(item.ends)} · {bookingCode(item.booking)}</b>
          <span className={lines[item.id]!=null?'pay-ok':'pay-muted'}>{label}</span>
        </div>}
        {editable && <details open={item.id===focus && item.earned==null}>
          <summary>{single?'Điều chỉnh thù lao':'Đối soát'}</summary>
          {!single && <small>Phí {money(item.fee)} · {item.minutes} phút · Đã trả {money(item.paid)}</small>}
          <div className="pay-adjust">
            <label>Thù lao mới (₫)<input type="number" name="amount" disabled={pending} min="0" step="1"
              max={Math.round(item.fee??0)} value={draft.amount} placeholder={String(item.earned??item.suggested??'')}
              onChange={e=>setDrafts({...drafts,[item.id]:{...draft,amount:e.target.value}})}/></label>
            <label>Lý do<input maxLength={500} name="reason" disabled={pending} value={draft.reason}
              onChange={e=>setDrafts({...drafts,[item.id]:{...draft,reason:e.target.value}})}/></label>
          </div>
        </details>}
      </div>;
    })}
    {invalid && <p role="alert">Nhập lý do và mức mới từ 0 đến phí thuê.</p>}
    {(!focus || rows.length>1 || reviews.length>0) && <div className="pay-row"><b>Chốt {included}/{rows.length} buổi</b><strong>{money(expected)}</strong></div>}
    {expected<0 && <small>Cần bù trừ trước khi chốt.</small>}
    <div className="pay-actions">
      {(reviews.length>0 || invalid) && <button disabled={pending||invalid||!reviews.length} onClick={()=>commit(payload,true)}>Lưu đối soát</button>}
      <button className="primary" disabled={pending||invalid||!included||expected<0} onClick={()=>commit(payload,false)}>
        {reviews.length?'Lưu đối soát & chốt ngày':'Chốt ngày'} {date(day)}
      </button>
    </div>
  </section>;
}

export function CoachIncome({mode,coach,month,changed,slots}:{mode:Mode;slots?:Hour[];coach?:Coach;month?:string;changed?:()=>void}) {
  const admin=mode==='admin';
  const today=isoDateInZone(new Date());
  const [params,setParams]=useSearchParams();
  const historical=mode==='income' && params.get('history')==='1';
  function toggleHistory() {
    const next=new URLSearchParams(params);
    if(historical) next.delete('history'); else next.set('history','1');
    setParams(next,{replace:true});
    setState('');setPayment('');setLimit(20);
  }
  const initial=(key:string,fallback:string)=>mode==='income' && /^\d{4}-\d{2}-\d{2}$/.test(params.get(key)??'') ? params.get(key)! : fallback;
  const [from,setFrom]=useState(initial('from',(month??today.slice(0,7))+'-01'));
  const [to,setTo]=useState(initial('to',monthEnd(month??today.slice(0,7))));
  const [view,setView]=useState<View>(()=>mode==='income' && params.has('from')?'list':
    window.matchMedia('(max-width:640px)').matches?'day':'week');
  const [day,setDay]=useState(month && !today.startsWith(month)?month+'-01':initial('from',today));
  const [hideCancelled,setHideCancelled]=useState(false);
  const [periodStart,periodEnd]=view==='list' || mode==='profile'?[from,to]:period(view,day);
  // Load the month for navigation. Daily closing uses all sessions on the selected date, independent of filters.
  const queryStart=admin?from:periodStart;
  const queryEnd=admin?to:periodEnd;
  const [limit,setLimit]=useState(20);
  const [state,setState]=useState('');
  const [payment,setPayment]=useState('');
  const [message,setMessage]=useState('');
  const base=coach ? adminPath+'/'+coach.id : '/coach/me/income';
  const result=useJson<Statement>(queryStart && queryEnd && queryStart<=queryEnd ? base+'?from='+queryStart+'&to='+queryEnd : null,0,true);
  const save=useWrite();
  const [panel,setPanel]=useState<''|'daily'|'session'|'requests'|'batches'|'dates'|'chart'|'price'|'filters'>('');
  const [sessionId,setSessionId]=useState('');
  function close(){if(!save.pending){save.reset();setPanel('')}}
  useCoachSync(result.refresh,!save.pending && !panel);
  const data=result.data;
  function submit(path:string,confirm?:string) {
    return (event:FormEvent<HTMLFormElement>)=>{
      event.preventDefault();
      if(confirm && !window.confirm(confirm)) return;
      const payload=Object.fromEntries(new FormData(event.currentTarget));
      setMessage('');
      void save.write(()=>api(path,'POST',payload),()=>{
        setMessage(panel==='session' && payload.decision==='resolved'?'Đã gửi phản hồi cho HLV.':'Đã lưu.');
        setPanel('');
        result.refresh();
        changed?.();
      });
    };
  }
  const all=data?.sessions.filter(r=>!historical||inHistory(r))??[];
  const scoped=all.filter(r=>r.starts.slice(0,10)>=periodStart && r.starts.slice(0,10)<=periodEnd &&
    (!hideCancelled || r.sessionState!=='cancelled'));
  const rows=scoped.filter(r=>(!state || (state==='overdue'?!!r.overdue:r.sessionState===state)) && (!payment||status(r)===payment));
  function commitDay(payload:ReturnType<typeof dailyClose>['payload'],onlyReview:boolean) {
    const action=onlyReview?'Lưu đối soát '+payload.reviews.length+' buổi':
      'Chốt '+Object.keys(payload.lines).length+' buổi với tổng '+money(payload.expected);
    if(!window.confirm(action+' cho '+coach?.name+' ngày '+date(payload.day)+'?')) return;
    setMessage('');
    void save.write(()=>api(base+(onlyReview?'/reviews':'/close'),'POST',onlyReview?{day:payload.day,reviews:payload.reviews}:payload),()=>{
      setPanel('');
      setMessage((onlyReview?'Đã lưu đối soát':'Đã chốt '+money(payload.expected))+' · '+date(payload.day));
      result.refresh();
      changed?.();
    });
  }
  const tickets=data?.requests.filter(t=>mode!=='profile'||!t.reservation)??[];
  const title=coach?.name??(mode==='schedule'?'Lịch dạy':mode==='profile'?'Giá thuê của tôi':'Thu nhập');
  const rate=data?.rate;
  const [start,setStart]=useState(from);
  const [end,setEnd]=useState(to);
  const range=(a:string,b:string)=>{
    setView('list');setDay(a);setLimit(20);setFrom(a);setTo(b);setState('');setPayment('');close();
  };
  const r=all.find(row=>row.id===sessionId);
  function change(next:View,focus:string) {
    if(next==='list' && view!=='list' && !admin) {
      const [a,b]=period('month',focus);
      setFrom(a);setTo(b);
    }
    setView(next);setDay(focus);setLimit(20);setMessage('');
  }
  const calendar={view,day,month,change,hideCancelled,toggle:()=>setHideCancelled(v=>!v)};
  const overdue=scoped.filter(row=>row.overdue).length;
  const waiting=tickets.filter(t=>!t.decision).length;
  const unsettled=data?.batches.filter(b=>!b.paid&&!b.voided).length;
  const headings={daily:'Đối soát & chốt ngày',session:'Buổi dạy #'+sessionId,requests:'Yêu cầu',price:'Đề xuất giá thuê',chart:'Biểu đồ',
    batches:admin?'Thanh toán theo ngày':'Lịch sử nhận lương',dates:'Khoảng thời gian',filters:'Lọc buổi dạy'};
  return <div className="pay space-y-3">
    <header className="pay-row">
      <div><h1>{title}</h1>
        {coach && <p>{coach.branch}</p>}
      </div>
      <div className="pay-actions">
        {mode==='schedule' && <Link to="/coach/availability">Lịch rảnh</Link>}
        {!admin && mode!=='profile' && <button onClick={()=>{setStart(from);setEnd(to);setPanel('dates')}}>
          <CalendarDays size={16}/>{view==='list'?date(from)+' – '+date(to):'Tùy chọn ngày'}</button>}
        {!!tickets.length && <button onClick={()=>setPanel('requests')}>Yêu cầu {waiting||''}</button>}
        {mode==='income' && <button className={historical?'primary':''} aria-pressed={historical} onClick={toggleHistory}>Lịch sử</button>}
        {mode==='income' && <button onClick={()=>setPanel('chart')}><ChartColumn size={16}/>Biểu đồ</button>}
        {admin && <button className="primary" disabled={!all.length} onClick={()=>setPanel('daily')}>Chốt lương ngày</button>}
        {(admin || mode==='income') && data && <button onClick={()=>setPanel('batches')}>
          {admin ? (unsettled?'Thanh toán ('+unsettled+')':'Bảng đã chốt') : 'Lịch sử nhận lương'}</button>}
        <button title="Làm mới" aria-label="Làm mới" onClick={()=>{result.refresh();changed?.()}}><RefreshCw size={16}/></button>
      </div>
    </header>
    <Notice error={result.error}/>
    {message && <p role="status">{message}</p>}
    {result.loading && <p>Đang tải bảng kê…</p>}
    {data && rate && <>
      {mode!=='schedule' && <div className="pay-row pay-rate">
        <span>Giá thuê {money(rate.price)}/giờ × {rate.pct}% = <strong>{money(Math.round(rate.price*rate.pct/100))}/giờ</strong></span>
        {mode==='profile'?<button onClick={()=>setPanel('price')}>Đề xuất giá</button>:
          mode==='income' && <Link to="/coach/profile">Đề xuất giá</Link>}
      </div>}
      {mode!=='profile' && <>
        <CalendarNav {...calendar}/>
        {mode!=='schedule' && <EarningsCards rows={rows}/>}
        {rows.some(row=>row.earned==null && row.paid>0) && <p>Đã ghi nhận gồm cả tiền đã trả đang đối soát.</p>}
        <section className="pay-box pay-ledger">
          <div className="pay-row">
            <h2>Buổi dạy ({rows.length})</h2>
            <div className="pay-actions">
              {!!overdue && <button className="link" onClick={()=>{setState(state==='overdue'?'':'overdue');setPayment('');setLimit(20)}}>{overdue} quá giờ</button>}
              {(state||payment) && <button className="link" onClick={()=>{setState('');setPayment('')}}>Xóa lọc</button>}
              <button onClick={()=>setPanel('filters')}><SlidersHorizontal size={15}/>Bộ lọc</button>
              <button disabled={!rows.length} onClick={()=>excel('Thu-nhap-'+periodStart,[['Buổi','Đặt sân','Đơn','Phút thực dạy','Ước tính','Chi nhánh','Ngày','Từ','Đến','Sân','Trạng thái','Phí thuê','Tỷ lệ (%)','Thù lao','Đã trả','Thanh toán'],...rows.map(r=>[r.id,bookingCode(r.booking),r.orderId?orderCode(r.orderId):null,r.done?r.minutes:null,estimate(r),r.branchName,date(r.starts),time(r.starts),time(r.ends),r.courts,r.overdue?'Quá giờ':labels[r.sessionState],r.fee,r.pct,recorded(r),r.paid,status(r)])])}><Download size={15}/> Xuất Excel</button>
            </div>
          </div>
          {view!=='list'?<CoachTimetable {...calendar} rows={rows} slots={slots} open={row=>{setSessionId(row.id);setPanel('session')}}/>:<>
          <div className="pay-columns" aria-hidden="true"><span>Ngày và giờ</span><span>Sân</span><span>Thù lao</span><span>Trạng thái</span></div>
          {!rows.length && <p>Không có buổi dạy phù hợp.</p>}
          {rows.slice(0,limit).map(row=><button type="button" className="pay-line" key={row.id}
            aria-haspopup="dialog" onClick={()=>{setSessionId(row.id);setPanel('session')}}>
            <span>{date(row.starts)}<small>{time(row.starts)} – {time(row.ends)}</small></span>
            <span>{row.courts||bookingCode(row.booking)}<small>{row.branchName}</small></span>
            <span>{money(recorded(row)??estimate(row))}{row.earned==null && estimate(row)!=null && <small>Tạm tính</small>}</span>
            <span className={row.sessionState==='cancelled'?'pay-muted':row.earned!=null&&!due(row)&&!row.locked?'pay-ok':'pay-wait'}>{status(row)}</span>
            <ChevronRight size={16} aria-hidden="true"/>
          </button>)}
          {rows.length>limit && <button onClick={()=>setLimit(limit+20)}>Xem thêm ({rows.length-limit})</button>}
          </>}
        </section>
      </>}
    </>}
    {panel && <PayDialog title={headings[panel]} close={close}>
      <Notice error={save.error}/>
      {panel==='dates' && <>
        <div className="pay-actions">
          <button onClick={()=>range(today,today)}>Hôm nay</button>
      <button onClick={()=>range(addDays(today,-6),today)}>7 ngày qua</button>
      <button onClick={()=>range(addDays(today,-29),today)}>30 ngày qua</button>
      <button onClick={()=>{const end=addDays(today.slice(0,7)+'-01',-1);range(end.slice(0,7)+'-01',end)}}>Tháng trước</button>
      <button onClick={()=>range(today.slice(0,7)+'-01',monthEnd(today.slice(0,7)))}>Tháng này</button>
      <button onClick={()=>range(today.slice(0,4)+'-01-01',today.slice(0,4)+'-12-31')}>Năm nay</button>

        </div>
        <form onSubmit={event=>{event.preventDefault();range(start,end)}}>
          <label>Từ ngày<input required type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
          <label>Đến ngày<input required type="date" min={start} value={end} onChange={e=>setEnd(e.target.value)}/></label>
          <button className="primary">Áp dụng</button>
        </form>
      </>}
      {panel==='filters' && <>
        <select aria-label="Trạng thái buổi" value={state} onChange={e=>setState(e.target.value)}><option value="">Tất cả buổi</option><option value="overdue">Quá giờ</option>
              {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{k==='confirmed'?'Chưa kết thúc':v}</option>)}</select>
            <select aria-label="Thanh toán" value={payment} onChange={e=>setPayment(e.target.value)}><option value="">Mọi trạng thái tiền</option>
              {[...new Set([...scoped.map(status),...(payment?[payment]:[])])].map(v=><option key={v}>{v}</option>)}</select>

        <button className="primary" onClick={close}>Xem {rows.length} buổi</button>
      </>}
      {panel==='chart' && <><p>Phí khách thuê các buổi hoàn tất · {money(earnings(rows).gross)}</p><Chart rows={rows}/></>}
      {panel==='price' && <><form onSubmit={submit('/coach/me/requests')}>
            <label>Giá mỗi giờ (VNĐ) *<input required min="1" type="number" name="price"/></label>
            <label>Lý do<input required maxLength={500} name="reason"/></label>
            <button disabled={save.pending||tickets.some(t=>!t.decision)}>Gửi Admin duyệt</button>
          </form><small>Giá mới áp dụng sau khi duyệt.</small>
</>}
      {panel==='requests' && <>
        {tickets.map(t=><details key={t.id}><summary>{date(t.created)} · {t.reservation?'Kiểm tra buổi #'+t.reservation:'Đề xuất '+money(t.price)+'/giờ'} · {t.decision?decisions[t.decision]:'Chờ duyệt'}</summary>
          <p>{t.reason}</p>{t.reply && <p>Admin · {t.reply}</p>}
          {admin && !t.decision && <form onSubmit={submit(base+'/requests/'+t.id,'Xác nhận phản hồi yêu cầu này?')}>
            <label>Quyết định<select required name="decision">{t.reservation?<option value="resolved">Đã kiểm tra</option>:<><option value="">Chọn phương án</option><option value="approved">Duyệt giá mới</option><option value="rejected">Từ chối</option></>}</select></label>
            <label>Phản hồi<input name="reply" required maxLength={500}/></label><button disabled={save.pending}>Xác nhận</button>
          </form>}
        </details>)}
      </>}
      {panel==='daily' && coach && all.length>0 && <DayClose sessions={all} name={coach.name} pending={save.pending} commit={commitDay}
        initialDay={all.some(item=>item.starts.startsWith(day))?day:(scoped.find(item=>due(item)!==0)??scoped[0]??all.find(item=>due(item)!==0)??all[0]).starts.slice(0,10)}/>}
      {panel==='session' && r && <>
        <div className="pay-row">
          <strong>{date(r.starts)} · {time(r.starts)} – {time(r.ends)}</strong>
          <span>{status(r)}</span>
        </div>
        <p>{r.branchName}{r.courts && ' · '+r.courts}{!r.overdue && ' · '+labels[r.sessionState]}</p>
        {tickets.filter(t=>t.reservation===r.id).map(t=><SessionRequest key={t.id} ticket={t} admin={admin}
          pending={save.pending} onReply={submit(base+'/requests/'+t.id,'Gửi phản hồi và đánh dấu đã kiểm tra?')}/>)}
        <dl className="pay-breakdown">
          <dt>Phí thuê</dt><dd>{money(r.fee)} {r.pct!=null && ' × '+r.pct+'%'}</dd>
          <dt>{recorded(r)==null?'Ước tính':'Thù lao'}</dt><dd>{money(recorded(r)??estimate(r))}</dd>
          {due(r)!==0 && <><dt>Chưa chốt</dt><dd>{money(due(r))}</dd></>}
          {!!r.locked && <><dt>Đã chốt</dt><dd>{money(r.locked)}</dd></>}
          {(!!r.paid || !!r.locked) && <><dt>Đã trả</dt><dd>{money(r.paid)}</dd></>}
        </dl>
        {r.earned==null && !!r.locked && <p className="pay-warning">Tạm giữ khoản đã chốt đến khi xử lý xong.</p>}
        {r.sessionState==='completed' && !r.done && <p>Thực dạy {r.minutes}/{r.plannedMinutes} phút · Chờ check-out</p>}
        {r.timeIssue && <p className="pay-warning">
          {({early:'Kết thúc sớm',missed:'Không có giờ dạy',invalid:'Thiếu bàn giao hoặc sai giờ nhận/trả sân',late:'Bàn giao muộn'})[r.timeIssue]} · {r.minutes}/{r.plannedMinutes} phút
        </p>}
        {!!r.overdue && <p className="pay-warning">{r.bookingStatus==='confirmed'?'Chưa check-in':r.handover?'Chưa check-out':'Chưa bàn giao sân'} · Chưa tính lương</p>}
        {r.pct==null && <p>Thiếu tỷ lệ hưởng.</p>}
        {!!r.refunds && <p>Đã hoàn tiền {r.refunds} lần. Kiểm tra phí trước khi chốt.</p>}
        {r.reason && <p>Đối soát · {r.reason}</p>}
        <div className="pay-actions">
          {admin ? <>
            <Link to={'/ops/bookings?detailBookingId='+r.booking+'&branchId='+r.branchId+'&date='+r.starts.slice(0,10)}>{bookingCode(r.booking)}</Link>
            {r.orderId && <Link to={'/ops/orders/'+r.orderId+'?branchId='+r.branchId}>{orderCode(r.orderId)}</Link>}
          </> : <small>{bookingCode(r.booking)} {r.orderId && ' · '+orderCode(r.orderId)}</small>}
        </div>
        <details><summary>Giờ dạy & thanh toán</summary>
          <dl className="pay-breakdown">
            <dt>Theo lịch</dt><dd>{r.plannedMinutes} phút</dd>
            <dt>Đơn giá</dt><dd>{money(r.hourly)}/giờ</dd>
            <dt>Khách</dt><dd>{r.collected?'Đã trả':'Chưa có biên lai'}</dd>
            {([['Check-in',r.checkedIn],['Bàn giao',r.handover],['Bắt đầu dạy',r.actualStart],['Kết thúc dạy',r.actualEnd],['Check-out',r.checkedOut]] as const)
              .map(([key,value])=><div className="contents" key={key}><dt>{key}</dt><dd>{value?time(value)+' · '+date(value):'—'}</dd></div>)}
            {r.sessionState==='completed' && <><dt>Thực dạy</dt><dd>{r.minutes} phút</dd></>}
            {r.suggested!=null && r.earned==null && <><dt>Gợi ý</dt><dd>{money(r.suggested)}</dd></>}
          </dl>
        </details>
        {coach && <DayClose sessions={all} initialDay={r.starts.slice(0,10)} focus={r.id} name={coach.name}
          pending={save.pending} commit={commitDay}/>}
            {!admin && !r.disputed && inHistory(r) && r.sessionState!=='cancelled' && <details><summary>Yêu cầu kiểm tra</summary><form onSubmit={submit('/coach/me/requests')}>
              <input type="hidden" name="reservation" value={r.id}/><label>Nội dung<input required maxLength={500} name="reason"/></label><button disabled={save.pending}>Gửi yêu cầu</button>
            </form></details>}

      </>}
      {panel==='batches' && data && <>
        {admin && <strong>{coach?.name} · Kỳ {month}</strong>}
        {admin && <p>Chỉ xác nhận khi đã chi tiền.</p>}
          {!data.batches.length && <p>Chưa có bảng lương đã chốt.</p>}
          {data.batches.map(b=><details key={b.id}><summary>#{b.id} · {b.workDay?date(b.workDay):b.period} · {money(b.amount)} · {b.voided?'Đã hủy':b.paid?'Đã trả '+date(b.paid):b.blocked?'Tạm giữ':'Chờ thanh toán'}</summary>
            <p>Lập ngày {date(b.closed)} · Buổi {b.items}</p>
            {b.paid && <p>{b.method==='cash'?'Tiền mặt':'Chuyển khoản'} · {b.reference}</p>}
            {b.note && <p>{b.note}</p>}
            {admin && !b.paid && !b.voided && <>
              {b.blocked?<p className="pay-warning">Kiểm tra lại các buổi trước khi chi.</p>:<form onSubmit={submit(base+'/batches/'+b.id,'Xác nhận đã chi '+money(b.amount)+' cho '+coach?.name+'?')}>
                <label>Phương thức<select name="method"><option value="transfer">Chuyển khoản</option><option value="cash">Tiền mặt</option></select></label>
                <label>Mã giao dịch / phiếu chi<input required name="reference" maxLength={100}/></label>
                <label>Ghi chú<input name="note" maxLength={500}/></label>
                <button className="primary" disabled={save.pending}>Ghi nhận đã trả</button>
              </form>}
              <details><summary>Hủy bảng chưa trả</summary><form onSubmit={submit(base+'/batches/'+b.id,'Hủy bảng chưa thanh toán để đối soát lại?')}>
                <input type="hidden" name="method" value="void"/><label>Lý do hủy<input required name="note" maxLength={500}/></label><button disabled={save.pending}>Xác nhận hủy</button>
              </form></details>
            </>}
          </details>)}

      </>}
    </PayDialog>}
  </div>;
}
