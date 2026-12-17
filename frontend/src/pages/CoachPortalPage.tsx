import './CoachPortal.css';
import { bookingCode } from '../utils/format';
import { useCoachSync } from './useCoachSync';
import { CoachEarningsSummary, CoachIncome } from './CoachIncome';
import { Wallet } from 'lucide-react';
import {
  CalendarDays,
  CalendarRange,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  LayoutDashboard,
  UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, NavLink, useLocation } from 'react-router-dom';
import type { Hour } from '../api/tv2';
import { api } from '../api/tv2';
import {
  CoachAvailabilitySection,
  CoachDashboardSection,
  CoachProfileSection,
  CoachStatisticsSection,
} from './CoachPortalSections';
import {
  isoDateInZone,
  type CoachPeriod,
  type CoachProfile,
  type CoachSession,
} from './CoachPortalShared';

import { Notice, useJson, useWrite } from './tv2/Shared';

const messages: Record<string,string> = {
  created:'Lịch dạy mới',confirmed:'Lịch dạy mới',coach_added:'Lịch dạy mới',coach_changed:'Đổi HLV',rescheduled:'Đã đổi lịch',
  cancelled:'Đã hủy lịch',no_show:'Khách vắng mặt',coach_ended:'Đã kết thúc lượt dạy',checked_out:'Đã trả sân'
};
type Update = {id:string;booking:string;kind:string;starts:string;ends:string;happened:string};
const localStamp=(s:string)=>s.slice(0,10).split('-').reverse().join('/')+' · '+s.slice(11,16);

const tabs = [
  { path: '', label: 'Tổng quan', icon: LayoutDashboard },
  { path: 'schedule', label: 'Lịch dạy', icon: CalendarDays },
  { path: 'availability', label: 'Lịch rảnh', icon: CalendarRange },
  { path: 'income', label: 'Thu nhập', icon: Wallet },
  { path: 'statistics', label: 'Thống kê', icon: ChartNoAxesColumnIncreasing },
  { path: 'profile', label: 'Hồ sơ', icon: UserRound },
];

export function AvatarEditor({ path, coachId }: { path: string; coachId: string }) {
  const save = useWrite();
  const [revision, setRevision] = useState(0);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <img
        key={coachId + ':' + revision}
        className="size-16 rounded-full object-cover"
        alt="Ảnh HLV"
        src={'/api/v1/coach-avatars/' + coachId + '?v=' + revision}
        onError={(e) => {
          e.currentTarget.hidden = true;
        }}
      />
      <label className="min-w-0 max-w-full">
        Ảnh đại diện · PNG/JPEG, tối đa 1 MB
        <input
          type="file"
          accept="image/jpeg,image/png"
          className="block w-full min-w-0 max-w-full"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            void save.write(async () => {
              if (file.size > 1048576 || !['image/jpeg', 'image/png'].includes(file.type)) {
                throw Error('Chọn ảnh PNG hoặc JPEG dưới 1 MB.');
              }
              const data = new FormData();
              data.append('file', file);
              await api(path, 'PUT', data);
            }, () => setRevision((v) => v + 1));
          }}
        />
      </label>
      <Notice error={save.error} />
    </div>
  );
}

export function CoachPortalPage() {
  const location=useLocation();
  const tab = location.pathname.split('/')[2] ?? '';
  const today = isoDateInZone(new Date());

  const [page, setPage] = useState(0);
  const [from, setFrom] = useState(today.slice(0, 7) + '-01');
  const monthStart=today.slice(0,7)+'-01';
  const monthEnd=today.slice(0,8)+new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).getUTCDate();
  const [to, setTo] = useState(monthEnd);
  const [group, setGroup] = useState('month');

  const dashboard = !tab;
  const schedule = tab === 'schedule';
  const availabilityTab = tab === 'availability';
  const history = tab === 'history';
  const statistics = tab === 'statistics';
  const profileTab = tab === 'profile';

  const validRange = Boolean(from) && Boolean(to) && from <= to;

  const profile = useJson<CoachProfile>('/coach/me',0,true);
  const updates=useJson<Update[]>(dashboard ? '/coach/me/updates' : null,0,true);
  useCoachSync(updates.refresh,dashboard);
  useCoachSync(profile.refresh,!profileTab);
  const list = useJson<{ items: CoachSession[]; totalItems: number }>(
    dashboard
      ? `/coach/me/sessions?view=schedule&fromDate=${today}&toDate=${today}&page=${page}`

      : null,0,true
  );
  const next = useJson<CoachSession[]>(dashboard ? '/coach/me/next' : null,0,true);
  const stats = useJson<CoachPeriod[]>(
    dashboard
      ? `/coach/me/stats?fromDate=${today.slice(0, 7)}-01&toDate=${monthEnd}&granularity=month`
      : statistics && validRange
      ? `/coach/me/stats?fromDate=${from}&toDate=${to}&granularity=${group}`
      : null,0,true
  );
  const availability = useJson<{ slots: Hour[] }>(
    availabilityTab || schedule ? '/coach/me/availability' : null,0,true
  );
  useCoachSync(availability.refresh,schedule);

  useEffect(() => {
    setPage(0);
  }, [tab, from, to]);

  useEffect(() => {
    const update = () => {
      list.refresh();
      next.refresh();
      stats.refresh();
    };
    const id = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', update);
    };
  }, [list.refresh, next.refresh, stats.refresh]);

  if (history) {
    const query=new URLSearchParams(location.search);
    query.set('history','1');
    return <Navigate replace to={'/coach/income?'+query}/>;
  }
  const p = profile.data;

  return (
    <div className="cp-layout">
      <aside className="cp-sidebar">
        <p className="cp-sidebar-caption">Không gian HLV</p>
        <nav aria-label="Coach Portal">
          {tabs.map(({ path, label, icon: Icon }) => (
            <NavLink key={path} end to={path ? '/coach/' + path : '/coach'}>
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
              <ChevronRight className="cp-nav-arrow" size={15} aria-hidden="true" />
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="cp-main">
        <Notice error={profile.error ?? list.error ?? next.error ?? stats.error ?? availability.error} />

        {dashboard && <CoachEarningsSummary from={monthStart} to={monthEnd}/>}
        {statistics && validRange && <CoachEarningsSummary from={from} to={to}/>}
        {dashboard && <Notice error={updates.error} retry={updates.refresh}/>}
        {dashboard && !!updates.data?.length && <details className="cp-panel mb-4 text-sm" open>
          <summary className="cursor-pointer font-semibold">Thông báo lịch dạy gần đây</summary>
          <div aria-live="polite" className="mt-2 divide-y divide-line">
            {updates.data.slice(0,4).map(u=><NavLink key={u.id} className="flex flex-wrap gap-2 justify-between py-2"
              to={'/coach/income?from='+u.starts.slice(0,10)+'&to='+u.starts.slice(0,10)}>
              <span><strong className="text-brand">{messages[u.kind]}</strong> · {bookingCode(u.booking)} · {localStamp(u.starts)} – {u.ends.slice(11,16)}</span>
              <small>Cập nhật {localStamp(u.happened)}</small>
            </NavLink>)}
          </div>
        </details>}
        {dashboard && (p?.lastPayout || p?.lastReply) && <NavLink to="/coach/income" className="cp-panel block mb-4 text-sm">
          <strong className="text-brand">Thông báo thu nhập →</strong>
          {p.lastPayout && <p>Đã thanh toán kỳ {p.lastPayout} ₫</p>}
          {p.lastReply && <p>{p.lastReply}</p>}
        </NavLink>}
        {dashboard && (
          <CoachDashboardSection
            today={today}
            profile={p}
            stats={stats.data}
            statsLoading={stats.loading}
            todaySessions={list.data}
            todayLoading={list.loading}
            todayRefreshing={list.refreshing}
            nextSessions={next.data}
            nextLoading={next.loading}
            page={page}
            onPageChange={setPage}
            onRefresh={() => {
              list.refresh();
              next.refresh();
              stats.refresh();
            }}
          />
        )}

        {schedule && <CoachIncome key="schedule" mode="schedule" slots={availability.data?.slots} changed={availability.refresh}/>}

        {availabilityTab && (
          <CoachAvailabilitySection
            profile={p}
            initialSlots={availability.data?.slots}
            loading={availability.loading}
            refreshing={availability.refreshing}
            onRefresh={availability.refresh}
            onSaved={availability.refresh}
          />
        )}

        {(tab === 'income' || profileTab) && <CoachIncome key={tab} mode={profileTab ? 'profile' : 'income'}/>}

        {statistics && (
          <CoachStatisticsSection
            today={today}
            from={from}
            to={to}
            onFromChange={setFrom}
            onToChange={setTo}
            group={group}
            onGroupChange={setGroup}
            profile={p}
            stats={stats.data}
            loading={stats.loading}
            refreshing={stats.refreshing}
            onRefresh={stats.refresh}
          />
        )}

        {profileTab && (
          <CoachProfileSection
            profile={p}
            loading={profile.loading}
            onProfileSaved={profile.refresh}
          />
        )}
      </main>
    </div>
  );
}
