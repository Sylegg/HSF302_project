import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { api, ApiError, apiMessage, list } from '../../api/tv2';
import type { Account, BranchOption } from '../../api/tv2';
import { tv2DemoLoginPath, useFoundationSession } from '../../context/foundationSessionContext';
import { Button, InlineBanner, SelectInput } from '../../components/ui/Primitives';
import { SkeletonPageBlock } from '../../components/ui/Overlays';

export function useRemote<T>(path: string | null, load: (path: string, signal: AbortSignal) => Promise<T>) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{key: string; data?: T; error?: unknown}>();
  const key = path === null ? null : `${revision}:${path}`;
  useEffect(() => {
    if (path === null || key === null) return;
    const abort = new AbortController();
    load(path, abort.signal).then(data => {
      if (!abort.signal.aborted) setResult({ key, data });
    }).catch(error => {
      if (!abort.signal.aborted) setResult({ key, error });
    });
    return () => abort.abort();
  }, [key, path, load]);
  const current = key !== null && key === result?.key ? result : undefined;
  return { data: current?.data, error: current?.error, loading: key !== null && !current,
    refresh: () => setRevision(n => n + 1) };
}

export const useList = <T,>(path: string | null) => useRemote<T[]>(path, list);
export const useJson = <T,>(path: string | null) => useRemote<T>(path, getJson);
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
      title={status ? `HTTP ${status}` : 'Không tải được dữ liệu'} description={apiMessage(error)} />
    {retry && <Button onClick={retry} variant="secondary">Thử lại</Button>}
  </div>;
}

export function DataPanel({ loading, error, refresh, empty, children }: {
  loading: boolean; error: unknown; refresh: () => void; empty?: boolean; children: ReactNode;
}) {
  if (loading) return <div role="status" aria-label="Đang tải"><SkeletonPageBlock /></div>;
  if (error) return <Notice error={error} retry={refresh} />;
  if (empty) return <p className="card-surface p-5 text-sm text-ink-secondary">Chưa có dữ liệu.</p>;
  return <>{children}</>;
}

export function Access({ roles, children, loginState }: { roles: Account['role'][]; children: (account: Account) => ReactNode; loginState?: unknown }) {
  const { account, error, loading, reload } = useFoundationSession();
  if (loading) return <SkeletonPageBlock />;
  if (error) return <Notice error={error} retry={reload} />;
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
  if (!roles.includes(account.role)) return <Notice error={new ApiError(403)} />;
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
