import type {Session} from './coachEarnings';

export type View = 'day'|'week'|'month'|'list';
export const moveDay=(day:string,n:number)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const weekday=(day:string)=>(new Date(day+'T00:00:00Z').getUTCDay()+6)%7;
export const monday=(day:string)=>moveDay(day,-weekday(day));
export const first=(day:string)=>day.slice(0,7)+'-01';
export const nextMonth=(day:string)=>first(moveDay(first(day),31));
export const last=(day:string)=>moveDay(nextMonth(day),-1);
export function period(view:View,day:string) {
  if(view==='day') return [day,day];
  if(view==='week') return [monday(day),moveDay(monday(day),6)];
  return [first(day),last(day)];
}
export const minute=(stamp:string)=>Number(stamp.slice(11,13))*60+Number(stamp.slice(14,16));
export const finish=(s:Session)=>s.ends.slice(0,10)>s.starts.slice(0,10)?1440:minute(s.ends);
export const stamp=(m:number)=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');

// Keep each occupied half-hour, with one short separator for every long gap.
export function timeline(rows:Session[],now:number|null,expand:boolean) {
  const occupied=new Set<number>();
  for(const r of rows) for(let i=Math.floor(minute(r.starts)/30);i<finish(r)/30;i++) occupied.add(i);
  if(now!=null) occupied.add(Math.floor(now/30));
  const points=[...occupied].sort((a,b)=>a-b);
  const ticks:number[]=[];
  for(let i=expand?0:points[0];i<=(expand?47:points[points.length-1]);i++) {
    if(!expand && !occupied.has(i) && !occupied.has(i+1) && !occupied.has(i-1)) continue;
    ticks.push(i*30);
  }
  return ticks;
}

// Split only intersecting bookings, including historical cancellations.
export function layout(rows:Session[]) {
  const groups:Session[][]=[];
  let end=-1;
  for(const row of [...rows].sort((a,b)=>a.starts.localeCompare(b.starts))) {
    const start=minute(row.starts);
    if(start>=end) groups.push([]);
    groups[groups.length-1].push(row);
    end=Math.max(end,finish(row));
  }
  return groups.flatMap(group=>{
    const ends:number[]=[];
    const items=group.map(row=>{
      let lane=ends.findIndex(n=>n<=minute(row.starts));
      if(lane<0) lane=ends.length;
      ends[lane]=finish(row);
      return {row,lane};
    });
    return items.map(item=>({...item,count:ends.length}));
  });
}
