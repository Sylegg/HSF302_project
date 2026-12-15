import { CalendarDays, Clock3, ReceiptText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api/tv2';
import { Button, TextInput } from '../components/ui/Primitives';
import { Notice, useJson, useWrite } from './tv2/Shared';

type Profile={coachId:string;coachName:string;displayName:string;branchName:string;bio:string|null;specialization:string|null;experienceYears:number|null;phone:string;email:string};
type Session={reservationId:string;bookingId:string;branchName:string;startsAt:string;endsAt:string;courts:string|null;status:string;hourlyPrice:string|null;confirmedFee:string|null;currency:string|null};
type Period={period:string;currency:string|null;sessions:number;minutes:number;knownFeeTotal:string;missingFeeCount:number};
const zone='Asia/Ho_Chi_Minh';
const day=(date:Date)=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(date);
const format=(iso:string)=>new Date(iso).toLocaleString('vi-VN',{timeZone:zone,dateStyle:'short',timeStyle:'short'});
const status:Record<string,string>={confirmed:'Đã xác nhận',completed:'Hoàn tất',cancelled:'Đã hủy',no_show:'Vắng mặt'};
const tabs=[['','Tổng quan'],['schedule','Lịch dạy'],['history','Lịch sử'],['statistics','Thống kê'],['profile','Hồ sơ']];
const money=(value:string|null,currency:string|null)=>value!=null&&currency?Number(value).toLocaleString('vi-VN')+' '+currency:'Chưa xác định';

export function AvatarEditor({path,coachId}:{path:string;coachId:string}){
  const save=useWrite(); const [revision,setRevision]=useState(0);
  return <div className="flex flex-wrap items-center gap-4"><img key={coachId+':'+revision} className="size-16 rounded-full object-cover" alt="Ảnh HLV"
    src={'/api/v1/coach-avatars/'+coachId+'?v='+revision} onError={e=>{e.currentTarget.hidden=true}}/>
    <label>Ảnh đại diện · PNG/JPEG, tối đa 1 MB<input type="file" accept="image/jpeg,image/png" className="block" onChange={e=>{
      const file=e.target.files?.[0]; if(!file)return;
      void save.write(async()=>{if(file.size>1048576||!['image/jpeg','image/png'].includes(file.type))throw Error('Chọn ảnh PNG hoặc JPEG dưới 1 MB.');
        const data=new FormData();data.append('file',file);await api(path,'PUT',data);},()=>setRevision(v=>v+1));
    }}/></label><Notice error={save.error}/></div>;
}

function Sessions({rows}:{rows:Session[]}) {
  return rows.length?<ul className="divide-y">{rows.map(r=><li key={r.reservationId} className="grid gap-1 py-3 sm:grid-cols-2">
    <strong>{format(r.startsAt)} – {new Date(r.endsAt).toLocaleTimeString('vi-VN',{timeZone:zone,timeStyle:'short'})}</strong>
    <span>{status[r.status]??r.status} · Booking #{r.bookingId}</span><span>{r.branchName} · Sân {r.courts??'chưa xác định'}</span>
    <span>{money(r.confirmedFee,r.currency)} · {money(r.hourlyPrice,r.currency)}/giờ</span></li>)}</ul>:<p>Không có buổi dạy trong khoảng đã chọn.</p>;
}
export function CoachPortalPage(){
  const tab=useLocation().pathname.split('/')[2]??'';
  const today=day(new Date());const [date,setDate]=useState(today);
  const [week,setWeek]=useState(false); const [page,setPage]=useState(0);
  const [from,setFrom]=useState(today.slice(0,7)+'-01');const [to,setTo]=useState(today);
  const [group,setGroup]=useState('month');
  const lastDay=new Date((date||today)+'T12:00:00+07:00');if(week)lastDay.setUTCDate(lastDay.getUTCDate()+6);
  const history=tab==='history';const dashboard=!tab;
  const profile=useJson<Profile>('/coach/me');
  const list=useJson<{items:Session[];totalItems:number}>(history||tab==='schedule'||dashboard?
    '/coach/me/sessions?view='+(history?'history':'schedule')+'&fromDate='+(history?from:dashboard?today:date)+'&toDate='+(history?to:dashboard?today:day(lastDay))+'&page='+page:null);
  const next=useJson<Session[]>(dashboard?'/coach/me/next':null);
  const stats=useJson<Period[]>(dashboard||tab==='statistics'?'/coach/me/stats?fromDate='+(dashboard?today.slice(0,7)+'-01':from)+'&toDate='+(dashboard?today:to)+'&granularity='+(dashboard?'month':group):null);
  const save=useWrite();const [saved,setSaved]=useState(false);
  useEffect(()=>{setPage(0)},[tab,date,week,from,to]);
  useEffect(()=>{const update=()=>{list.refresh();next.refresh();stats.refresh()};const id=window.setInterval(update,30000);
    window.addEventListener('focus',update);return()=>{clearInterval(id);window.removeEventListener('focus',update)}},[list.refresh,next.refresh,stats.refresh]);
  const p=profile.data;
  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-7">
    <header className="flex items-center gap-4 rounded-2xl bg-[#073B2A] p-6 text-white shadow-sm sm:p-8">{p&&<img className="size-16 rounded-full object-cover" alt="" src={'/api/v1/coach-avatars/'+p.coachId} onError={e=>{e.currentTarget.hidden=true}}/>}
    <div><p className="text-sm text-lime-200">{p?.branchName}</p><h1 className="text-2xl font-semibold">{p?.displayName??'Coach Portal'}</h1></div></header>
    <nav aria-label="Coach Portal" className="flex flex-wrap gap-2">{tabs.map(([key,label])=><Link key={key} className={'rounded-lg px-3 py-2 '+(tab===key?'bg-brand text-white':'bg-white')} to={'/coach/'+key}>{label}</Link>)}</nav>
    {dashboard && stats.data && <section aria-label="Tháng hiện tại" className="grid gap-3 sm:grid-cols-3">
      <div className="card-surface p-5"><CalendarDays size={20}/><p className="mt-3 text-sm">Buổi hoàn tất tháng này</p><strong className="text-2xl">{stats.data.reduce((n,row)=>n+row.sessions,0)}</strong></div>
      <div className="card-surface p-5"><Clock3 size={20}/><p className="mt-3 text-sm">Giờ theo lịch đã hoàn tất</p><strong className="text-2xl">{(stats.data.reduce((n,row)=>n+row.minutes,0)/60).toLocaleString('vi-VN')} giờ</strong></div>
      <div className="card-surface p-5"><ReceiptText size={20}/><p className="mt-3 text-sm">Phí huấn luyện phát sinh</p>{stats.data.length?stats.data.map(row=><strong className="block text-2xl" key={row.period+row.currency}>{money(row.knownFeeTotal,row.currency)}{row.missingFeeCount>0?' *':''}</strong>):<strong className="text-2xl">0 ₫</strong>}</div>
    </section>}
    <Notice error={profile.error??list.error??next.error??stats.error??save.error}/>
    {(history||tab==='statistics')&&<div className="flex flex-wrap gap-3"><TextInput type="date" label="Từ ngày" value={from} max={to} onChange={e=>setFrom(e.target.value)}/><TextInput type="date" label="Đến ngày" min={from} value={to} onChange={e=>setTo(e.target.value)}/>
      {tab==='statistics'&&<label>Nhóm theo <select value={group} onChange={e=>setGroup(e.target.value)}><option value="day">Ngày</option><option value="month">Tháng</option></select></label>}</div>}
    {tab==='schedule'&&<div className="flex gap-3 items-end"><TextInput type="date" label="Ngày bắt đầu" value={date} onChange={e=>setDate(e.target.value)}/><label><input type="checkbox" checked={week} onChange={e=>setWeek(e.target.checked)}/> Xem 7 ngày</label></div>}
    {(dashboard||history||tab==='schedule')&&<section className="card-surface p-5"><h2 className="font-bold">{dashboard?'Lịch hôm nay':history?'Lịch sử buổi dạy':'Lịch dạy cá nhân'}</h2>{list.data?<><Sessions rows={list.data.items}/><div className="flex gap-4"><button disabled={!page} onClick={()=>setPage(page-1)}>Trước</button><span>Trang {page+1}</span><button disabled={(page+1)*20>=list.data.totalItems} onClick={()=>setPage(page+1)}>Sau</button></div></>:<p>Đang tải lịch…</p>}</section>}
    {dashboard&&<section className="card-surface p-5"><h2 className="font-bold">Buổi tiếp theo</h2>{next.data&&<Sessions rows={next.data}/>}</section>}
    {tab==='statistics'&&<section className="card-surface space-y-3 p-5"><h2 className="font-bold">Giờ theo lịch đã hoàn tất và phí phát sinh</h2><p>{from} — {to}</p>
    {stats.data?.map(r=><div className="grid gap-2 border-t pt-3 sm:grid-cols-4" key={r.period+':'+r.currency}><strong>{r.period}</strong><span>{r.sessions} buổi</span><span>{Math.floor(r.minutes/60)} giờ {r.minutes%60} phút</span><span>{money(r.knownFeeTotal,r.currency)}{r.missingFeeCount>0&&' · thiếu dữ liệu phí'}</span></div>)}
    {stats.data?.length===0&&<p>0 buổi · 0 giờ · 0 ₫</p>}<small>Phí theo giá ghi nhận trên từng lượt hoàn tất, trước đối soát thanh toán.</small></section>}
    {tab==='profile'&&p&&<section className="card-surface space-y-4 p-5"><AvatarEditor coachId={p.coachId} path="/coach/me/avatar"/>
      <p>{p.coachName} · {p.email} · {p.phone}</p><form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{
        e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));setSaved(false);
        void save.write(()=>api('/coach/me/profile','PUT',{...data,experienceYears:data.experienceYears===''?null:Number(data.experienceYears)}),()=>{profile.refresh();setSaved(true)});
      }}><TextInput name="displayName" label="Tên hiển thị" required minLength={2} maxLength={100} defaultValue={p.displayName}/>
      <TextInput name="experienceYears" label="Kinh nghiệm (năm)" type="number" min={0} max={80} defaultValue={p.experienceYears??''}/>
      <TextInput name="specialization" label="Chuyên môn" maxLength={160} defaultValue={p.specialization??''}/>
      <TextInput name="bio" label="Giới thiệu" maxLength={1000} defaultValue={p.bio??''}/>
      <Button type="submit" loading={save.pending}>Lưu hồ sơ</Button>{saved&&<span role="status">Đã lưu</span>}</form></section>}
  </main>;
}
