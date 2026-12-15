import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { api, ApiError, apiMessage, list } from '../../api/tv2';
import type { Account, BranchOption } from '../../api/tv2';
import { tv2DemoLoginPath, useFoundationSession } from '../../context/foundationSessionContext';
import { Button, InlineBanner, SelectInput } from '../../components/ui/Primitives';
import { SkeletonPageBlock } from '../../components/ui/Overlays';
import type { RequestTiming } from './scheduleState';

export function useRemote<T>(path: string | null, load: (path: string, signal: AbortSignal) => Promise<T>,
  selection: number | string = 0, keepPrevious = false) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{key: string; scope: string; data?: T; error?: unknown; timing?: RequestTiming}>();
  const scope = path === null ? null : JSON.stringify([path, selection]);
  const key = scope === null ? null : `${revision}:${scope}`;
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    if (path === null || key === null || scope === null) return;
    const abort = new AbortController();
    const requestedAt = performance.now();
    load(path, abort.signal).then(data => {
      if (!abort.signal.aborted) setResult({ key, scope, data, timing:{requestedAt, receivedAt:performance.now()} });
    }).catch(error => {
      if (abort.signal.aborted) return;
      const canKeep = keepPrevious && !(error instanceof ApiError && error.status >= 400 && error.status < 500);
      setResult(previous => canKeep && previous?.scope === scope
        ? {...previous, key, error} : {key, scope, error});
    });
    return () => abort.abort();
  }, [key, scope, path, load, keepPrevious]);
  const current = key !== null && key === result?.key ? result : undefined;
  const displayed = current ?? (keepPrevious && scope === result?.scope ? result : undefined);
  const pending = key !== null && !current;
  return { data: displayed?.data, timing: displayed?.timing, error: current?.error,
    loading: pending && displayed?.data === undefined, refreshing: pending && displayed?.data !== undefined, refresh };
}

export const useList = <T,>(path: string | null) => useRemote<T[]>(path, list);
export const useJson = <T,>(path: string | null, selection?: number | string, keepPrevious?: boolean) =>
  useRemote<T>(path, getJson, selection, keepPrevious);
function getJson<T>(path: string, signal: AbortSignal) {
  return api<T>(path, 'GET', undefined, signal);
}

export function useWrite() {
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  async function write(operation: () => Promise<unknown>, done: () => void) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError(undefined);
    try { await operation(); done(); }
    catch (cause) { setError(cause); }
    finally { setPending(false); lock.current = false; }
  }
  return { pending, error, reset: () => setError(undefined), write };
}

export function Notice({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null;
  const status = error instanceof ApiError ? error.status : 0;
  return <div role="alert" className="space-y-2">
    <InlineBanner tone={status === 409 ? 'warning' : 'danger'}
      title={apiMessage(error)} />
    {retry && <Button onClick={retry} variant="secondary">Thử lại</Button>}
  </div>;
}

export function OperationError({ title, error, issues = [], notFound, retry }: {
  title: string; error?: unknown; issues?: string[]; notFound?: string; retry?: () => void;
}) {
  const status = error instanceof ApiError ? error.status : undefined;
  const messages = [...issues];
  if (error != null) messages.push(status === 404 && notFound ? notFound : apiMessage(error));
  if (!messages.length) return null;
  return <InlineBanner tone={status === 409 ? 'warning' : 'danger'} title={title}
    description={messages.length === 1 ? messages[0] : <ul className="list-disc space-y-1 pl-4">
      {messages.map(message => <li key={message}>{message}</li>)}
    </ul>}
    action={retry && <Button variant="secondary" onClick={retry}>Thử lại</Button>} />;
}

export function VenueNotice({error, retry, role}: {error: unknown; retry?: () => void; role?: Account['role']}) {
  if (!error) return null;
  const status = error instanceof ApiError ? error.status : 0;
  const detail = error instanceof ApiError ? error.problem?.detail : undefined;
  const code = error instanceof ApiError ? error.problem?.code : undefined;
  let title = 'Chưa thực hiện được yêu cầu';
  let description = 'Vui lòng thử lại sau.';
  if (status === 401) {
    title = 'Vui lòng đăng nhập lại';
    description = 'Phiên đăng nhập đã hết hạn.';
  } else if (status === 403) {
    title = 'Bạn không có quyền thao tác';
    description = role === 'staff' ? 'Nhân viên chỉ được thao tác trong phạm vi chi nhánh được phân công.'
      : 'Tài khoản của bạn không được cấp quyền cho chức năng này.';
  } else if (status === 404) {
    title = 'Không tìm thấy dữ liệu đã chọn';
    description = 'Làm mới danh sách và chọn lại.';
  } else if (detail === 'Chưa có biểu giá hợp lệ cho khung giờ này.') {
    title = 'Khung giờ chưa có biểu giá';
    description = role === 'admin' ? 'Thêm biểu giá có hiệu lực cho loại sân và nhóm ngày đang chọn.'
      : 'Vui lòng chọn khung giờ khác hoặc liên hệ chi nhánh.';
  } else if (detail?.startsWith('Có nhiều biểu giá áp dụng') || detail?.startsWith('Biểu giá chồng')) {
    title = 'Biểu giá bị chồng nhau';
    description = role === 'admin' ? 'Kiểm tra khung giờ và ngày hiệu lực của các biểu giá cùng loại sân và nhóm ngày.'
      : 'Vui lòng chọn khung giờ khác hoặc liên hệ chi nhánh.';
  } else if (detail === 'Khoảng yêu cầu nằm ngoài giờ hoạt động.') {
    title = 'Khung giờ ngoài giờ hoạt động';
    description = role === 'admin' ? 'Kiểm tra lịch mở cửa của chi nhánh cho ngày đã chọn.'
      : 'Chọn ngày và khung giờ trong giờ mở cửa của chi nhánh.';
  } else if (detail?.includes('đang ngừng hoạt động')) {
    title = 'Chi nhánh đang ngừng hoạt động';
    description = role === 'staff' ? 'Liên hệ quản trị viên để kiểm tra chi nhánh được phân công.'
      : 'Vui lòng chọn chi nhánh khác.';
  } else if (status === 409 || status === 422) {
    title = code === 'SCHEDULE_CONFLICT' ? 'Khung giờ có lịch đang sử dụng'
      : status === 422 ? 'Dữ liệu chưa hợp lệ' : 'Thao tác xung đột với dữ liệu hiện có';
    description = apiMessage(error);
  }
  return <div role="alert" className="space-y-2">
    <InlineBanner tone={status === 409 ? 'warning' : 'danger'} title={title} description={description}/>
    {retry && (status === 0 || status >= 500) && <Button onClick={retry} variant="secondary">Thử lại</Button>}
  </div>;
}

type DataPanelProps = {
  loading: boolean; error: unknown; refresh: () => void; empty?: boolean; children: ReactNode;
};
export function DataPanel({ loading, error, refresh, empty, children, notice: ErrorNotice = Notice }: DataPanelProps & {
  notice?: typeof Notice;
}) {
  if (loading) return <div role="status" aria-label="Đang tải"><SkeletonPageBlock /></div>;
  if (error) return <ErrorNotice error={error} retry={refresh} />;
  if (empty) return <p className="card-surface p-5 text-sm text-ink-secondary">Chưa có dữ liệu.</p>;
  return <>{children}</>;
}

export function VenueDataPanel({role, ...props}: DataPanelProps & {role?: Account['role']}) {
  return <DataPanel {...props} notice={noticeProps => <VenueNotice {...noticeProps} role={role}/>}/>;
}

export function Access({ roles, children, loginState, venue }: {
  roles: Account['role'][]; children: (account: Account) => ReactNode; loginState?: unknown; venue?: boolean;
}) {
  const { account, error, loading, reload } = useFoundationSession();
  const ErrorNotice = venue ? VenueNotice : Notice;
  if (loading) return <SkeletonPageBlock />;
  if (error) return <ErrorNotice error={error} retry={reload} />;
  if (!account) return (
    <div className="card-surface p-8 sm:p-10 text-center flex flex-col items-center justify-center max-w-xl mx-auto my-4 space-y-4">
      <div className="w-12 h-12 rounded-full bg-brand-soft text-brand flex items-center justify-center">
        <Lock className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-ink">Vui lòng đăng nhập để tiếp tục</h2>
        <p className="text-sm text-ink-secondary max-w-md leading-relaxed">
          Đăng nhập tài khoản CourtLine để đặt sân, quản lý lịch đặt hoặc truy cập các tính năng dành cho thành viên.
        </p>
      </div>
      <Link to={tv2DemoLoginPath} state={loginState}>
        <Button variant="primary" size="md">Đăng nhập ngay</Button>
      </Link>
    </div>
  );
  if (!roles.includes(account.role)) return <ErrorNotice error={new ApiError(403)} role={account.role}/>;
  return <>{children(account)}</>;
}

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-4">
    <h1 className="text-2xl sm:text-[28px] font-semibold text-ink">{title}</h1>{children}
  </div>;
}

export function BranchSelect({ branches, value, onChange }: {
  branches: BranchOption[]; value: string; onChange: (id: string) => void;
}) {
  return <div className="max-w-xs"><SelectInput label="Chi nhánh" value={value}
    onChange={event => onChange(event.target.value)}
    options={[...(!value ? [{value: '', label: 'Chọn chi nhánh'}] : []),
      ...branches.map(branch => ({ value: branch.branchId, label: branch.name }))]} /></div>;
}

export function Table({ headings, children }: { headings: string[]; children: ReactNode }) {
  return <div className="card-surface overflow-x-auto">
    <table className="w-full text-left border-collapse">
      <thead><tr className="bg-surface-muted border-b border-line text-xs font-semibold text-ink-secondary">
        {headings.map(label => <th key={label} scope="col" className="py-3.5 px-4">{label}</th>)}
      </tr></thead><tbody className="divide-y divide-line text-sm">{children}</tbody>
    </table>
  </div>;
}

export function Cell({ children }: { children: ReactNode }) {
  return <td className="py-3.5 px-4">{children}</td>;
}

export function submit(callback: () => void) {
  return (event: FormEvent) => { event.preventDefault(); callback(); };
}

export const activeOptions = [{value: 'active', label: 'Hoạt động'}, {value: 'inactive', label: 'Ngừng hoạt động'}];
