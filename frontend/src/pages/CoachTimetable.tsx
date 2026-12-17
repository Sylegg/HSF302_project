import {useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import type {Hour} from '../api/tv2';
import {bookingCode} from '../utils/format';
import {earnings,estimate,recorded,status,type Session} from './coachEarnings';
import {formatHourRange,isoDateInZone,timeInZone} from './CoachPortalShared';
import {finish,first,last,layout,minute,monday,moveDay,period,stamp,timeline,weekday,type View} from './coachCalendar';
import './CoachTimetable.css';

const modes={day:'Ngày',week:'Tuần',month:'Tháng',list:'Danh sách'};
const names=['T2','T3','T4','T5','T6','T7','CN'];
const date=(s:string)=>s.slice(0,10).split('-').reverse().join('/');
const cash=(n:number|null)=>n==null?'—':n.toLocaleString('vi-VN')+' ₫';
const hours=(m:number)=>Math.floor(m/60)+' giờ'+(m%60?' '+m%60+' phút':'');
const tone=(r:Session)=>r.sessionState==='cancelled'?'void':r.overdue?'late':
  r.paid && r.paid===r.earned?'paid':r.earned!=null?'earned':status(r)==='Dự kiến'?'planned':'review';
const legend={planned:'Sắp dạy',earned:'Ghi nhận',review:'Chờ xử lý',paid:'Đã trả',late:'Quá giờ',void:'Đã hủy'};
type Props={
  view:View; day:string; month?:string; rows:Session[]; slots?:Hour[];
  change:(mode:View,day:string)=>void; open:(row:Session)=>void;
  hideCancelled:boolean; toggle:()=>void;
};

export function CalendarNav({view,day,month,change,hideCancelled,toggle}:Omit<Props,'rows'|'slots'|'open'>) {
  const [start,end]=period(view,day);
  const today=isoDateInZone(new Date());
  const back=moveDay(start,-1), next=moveDay(end,1);
  const allowed=(d:string)=>!month||d.startsWith(month+'-');
  const label=view==='month'?'Tháng '+day.slice(5,7)+'/'+day.slice(0,4):
    view==='week'?date(start)+' – '+date(end):date(day);
  return <div className="tt-nav">
    <div className="pay-actions">
      {view!=='list' && <>
        <button onClick={()=>change(view,today)} disabled={!allowed(today)}>Hôm nay</button>
        <button aria-label="Kỳ trước" disabled={!allowed(back)} onClick={()=>change(view,back)}><ChevronLeft size={16}/></button>
        <label className="tt-date">{label}<input type="date" aria-label="Chọn ngày" value={day}
          min={month?month+'-01':undefined} max={month?last(day):undefined}
          onChange={e=>{if(e.target.value && e.target.validity.valid) change(view,e.target.value)}}/></label>
        <button aria-label="Kỳ sau" disabled={!allowed(next)} onClick={()=>change(view,next)}><ChevronRight size={16}/></button>
      </>}
      <label className="tt-check"><input type="checkbox" checked={hideCancelled} onChange={toggle}/>Ẩn đã hủy</label>
    </div>
    <div className="tt-switch" role="group" aria-label="Chế độ lịch">
      {(Object.keys(modes) as View[]).map(m=><button key={m} aria-pressed={view===m} onClick={()=>change(m,day)}>{modes[m]}</button>)}
    </div>
  </div>;
}

export function CoachTimetable({rows,day,month,view,slots,change,open}:Props) {
  const [clock,setClock]=useState(()=>new Date());
  const [expanded,expand]=useState(false);
  useEffect(()=>{const timer=setInterval(()=>setClock(new Date()),30000);return ()=>clearInterval(timer)},[]);
  const today=isoDateInZone(clock);
  const [start,end]=period(view,day);
  const monthView=view==='month';
  const days=Array.from({length:monthView?Math.ceil((weekday(start)+Number(end.slice(8)))/7)*7:view==='week'?7:1},
    (_,i)=>moveDay(monthView?monday(start):start,i));
  const allowed=(d:string)=>monthView?d.startsWith(first(day).slice(0,7)):!month||d.startsWith(month+'-');
  const now=today>=start && today<=end && allowed(today)?minute(today+'T'+timeInZone(clock.toISOString())):null;
  const ticks=timeline(rows,now,expanded);
  const height=46;
  const top=(m:number)=>ticks.indexOf(Math.floor(m/30)*30)*height+(m%30)*height/30;
  const grouped=days.map(d=>{
    const items=rows.filter(r=>r.starts.startsWith(d)).sort((a,b)=>a.starts.localeCompare(b.starts));
    const active=items.filter(r=>!['cancelled','no_show'].includes(r.sessionState));
    const summary=earnings(items);
    const available=slots?.filter(s=>s.isoWeekday===weekday(d)+1).map(formatHourRange).join(', ');
    return {d,items,active,summary,available};
  });
  const tracks=grouped.map(g=>layout(g.items));
  const widths=tracks.map(items=>Math.max(1,...items.map(i=>i.count))*116);
  const teaching=grouped.flatMap(g=>g.active);
  const total=earnings(rows);
  const event=(r:Session,compact=false)=>{
    const name=r.courts||bookingCode(r.booking);
    const time=r.starts.slice(11,16)+'–'+r.ends.slice(11,16);
    const amount=cash(recorded(r)??estimate(r));
    const hint=[date(r.starts),time,name,status(r),amount].join(' · ');
    return <button key={r.id} className={'tt-event '+tone(r)} title={hint} aria-label={hint} aria-haspopup="dialog" onClick={()=>open(r)}>
      <b>{compact?r.starts.slice(11,16):time}</b><span>{name}</span>
      {!compact && <><strong>{amount}</strong><span>{status(r)}</span></>}
    </button>;
  };
  return <div className="tt">
    <div className="tt-key">
      {Object.entries(legend).map(([key,v])=><span key={key} className={key}>{v}</span>)}
      {!monthView && <button className="link" onClick={()=>expand(!expanded)}>{expanded?'Thu gọn':'Hiện 24 giờ'}</button>}
    </div>
    {!rows.length && <p className="tt-empty">Không có buổi dạy trong khoảng này.</p>}
    <div className="tt-scroll">
      {monthView?<div className="tt-month">
        {names.map(n=><b key={n}>{n}</b>)}
        {grouped.map(({d,items,summary})=><div key={d} className={!allowed(d)?'tt-out':today===d?'tt-today':''}>
          {allowed(d) && <>
            <button className="tt-number" onClick={()=>change('day',d)} aria-label={'Xem ngày '+date(d)}>{Number(d.slice(8))}</button>
            {items.slice(0,2).map(r=>event(r,true))}
            {items.length>2 && <button className="link" onClick={()=>change('day',d)}>+{items.length-2} buổi</button>}
            {!!summary.earned && <strong>{cash(summary.earned)}</strong>}
          </>}
        </div>)}
      </div>:<div className={'tt-grid '+view} style={{gridTemplateColumns:'56px '+widths.map(w=>'minmax('+w+'px,1fr)').join(' '),minWidth:56+widths.reduce((a,b)=>a+b,0)}}>
        <div className="tt-head">Giờ</div>
        {grouped.map(({d,available})=><button className={'tt-head '+(today===d?'tt-today':'')} key={d} disabled={!allowed(d)} onClick={()=>change('day',d)}>
          {names[weekday(d)]} {date(d).slice(0,5)}
          {slots && allowed(d) && <small>{available||'Chưa mở lịch'}</small>}
        </button>)}
        <div className="tt-axis">{ticks.map(t=><div className="tt-time" key={t} style={{height}}>{stamp(t)}</div>)}</div>
        {grouped.map(({d},index)=><div key={d} className={'tt-track '+(!allowed(d)?'tt-out':today===d?'tt-today':'')}>
          {ticks.map((t,i)=><div key={t} style={{height}} className={i && ticks[i-1]+30!==t?'tt-skip':''}/>)}
          {tracks[index].map(({row,lane,count})=><div key={row.id} className="tt-block"
            style={{top:top(minute(row.starts)),height:(finish(row)-minute(row.starts))*height/30,left:100*lane/count+'%',width:100/count+'%'}}>
            {event(row,row.plannedMinutes<60)}
          </div>)}
          {today===d && now!=null && <div className="tt-now" style={{top:top(now)}}/>}
        </div>)}
        <div className="tt-foot">Tổng</div>
        {grouped.map(({d,active,summary})=><div className="tt-foot" key={d}>
          {allowed(d) && (active.length || summary.reviewCount || summary.earned?<>{active.length} buổi<strong>{cash(summary.earned)}</strong>
            {!!summary.reviewCount && <small>Chờ xử lý</small>}
            {!!summary.forecast && <small>Dự kiến {cash(summary.forecast)}</small>}</>:'—')}
        </div>)}
      </div>}
    </div>
    <div className="tt-total"><span>{teaching.length} buổi · {hours(teaching.reduce((n,r)=>n+r.plannedMinutes,0))} theo lịch</span>
      <span>Thực dạy {hours(total.minutes)}</span><strong>Đã ghi nhận {cash(total.earned)}</strong></div>
  </div>;
}
