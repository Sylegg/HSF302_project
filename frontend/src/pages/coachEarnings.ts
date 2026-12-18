export type Session = {
  id:string; booking:string; branchName:string; branchId:string; bookingStatus:string; orderId:string|null;
  starts:string; ends:string; minutes:number; plannedMinutes:number; courts:string|null;
  sessionState:'completed'|'confirmed'|'no_show'|'cancelled'; done:number; pct:number|null;
  fee:number|null; hourly:number|null; earned:number|null; forecast:number|null; paid:number; locked:number;
  timeIssue:'early'|'missed'|'invalid'|'late'|null; actualEnd:string|null; actualStart:string|null;
  checkedIn:string|null; checkedOut:string|null; handover:string|null; overdue:number; suggested:number|null;
  collected:number; pending:number; refunds:number; disputed:number; reason:string|null;
};

// Preserve a posted or locked amount while payment eligibility is suspended.
export const recorded=(r:Session)=>r.earned??(r.locked || r.paid ? r.paid+r.locked : null);
export const due = (r:Session) => r.earned==null ? 0 : r.earned-r.paid-r.locked;
export type Drafts=Record<string,{amount:string;reason:string}>;
export function canReview(r:Session) {
  return !r.pending && !r.locked && r.fee!=null &&
    (r.sessionState==='no_show' || (!!r.done && r.collected===1));
}

export function dailyClose(all:Session[],day:string,drafts:Drafts) {
  const sessions=all.filter(r=>r.starts.slice(0,10)===day).sort((a,b)=>a.starts.localeCompare(b.starts));
  const lines:Record<string,number>={};
  const reviews:{reservation:string;amount:number;reason:string;previous:number|null}[]=[];
  let invalid=false;
  for(const r of sessions) {
    if (r.locked || r.disputed || r.pending || !canReview(r)) continue;
    let earned=r.earned;
    const draft=drafts[r.id];
    if(draft && (draft.amount!=='' || draft.reason.trim())) {
      const amount=Number(draft.amount);
      if(draft.amount==='' || !Number.isSafeInteger(amount) || amount<0 || amount>Math.round(r.fee??0) ||
        !draft.reason.trim() || amount===r.earned) {
        invalid=true;
        continue;
      }
      reviews.push({reservation:r.id,amount,reason:draft.reason.trim(),previous:r.earned});
      earned=amount;
    }
    if(earned!=null && earned!==r.paid) lines[r.id]=earned-r.paid;
  }
  const expected=Object.values(lines).reduce((sum,n)=>sum+n,0);
  return {sessions,invalid,payload:{day,expected,lines,reviews}};
}

export const inHistory = (r:Session) => r.sessionState!=='confirmed' || !!r.overdue;
export function status(r:Session) {
  if(r.sessionState==='cancelled') return 'Không tính';
  if(r.earned==null && r.locked) return 'Tạm giữ';
  if(r.disputed) return 'Đang kiểm tra';
  if(r.pending) return 'Chờ hoàn tiền';
  if(r.overdue) return 'Quá giờ';
  if(r.sessionState==='completed' && !r.done) return 'Chờ trả sân';
  if(r.sessionState==='confirmed' && !r.refunds) return 'Dự kiến';
  if(r.earned==null) return r.done && !r.collected ? 'Chờ thu tiền' : 'Cần đối soát';
  if(r.locked) return 'Đã chốt';
  if(due(r)<0) return 'Cần bù trừ';
  if(due(r)>0) return 'Chờ trả';
  return r.paid ? 'Đã trả' : 'Không tính';
}

// Khoản cần kiểm tra chưa được đưa vào số tiền phải chi.
export function estimate(r:Session) {
  if(recorded(r)!=null || r.pending || r.refunds || r.sessionState==='cancelled') return null;
  if(r.sessionState==='completed' && !r.done) return r.suggested;
  if(r.timeIssue && r.timeIssue!=='invalid') return r.suggested;
  return r.forecast;
}

export function earnings(rows:Session[]) {
  const sum=(fn:(r:Session)=>number)=>rows.reduce((n,r)=>n+fn(r),0);
  const review=rows.filter(r=>r.earned==null && !r.locked && status(r)!=='Dự kiến');
  return {
    forecast:sum(r=>status(r)==='Dự kiến'?r.forecast??0:0),
    reviewCount:review.length,
    review:review.reduce((n,r)=>n+(estimate(r)??0),0),
    missing:review.filter(r=>estimate(r)==null).length,
    earned:sum(r=>recorded(r)??0),
    paid:sum(r=>r.paid),
    outstanding:sum(r=>r.earned==null?r.locked:r.earned-r.paid),
    minutes:sum(r=>r.sessionState==='completed'?r.minutes:0),
    completed:sum(r=>r.sessionState==='completed'?1:0),
    gross:sum(r=>r.done?r.fee??0:0),
  };
}
