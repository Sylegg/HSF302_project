type Problem = { status?: number; code?: string; title?: string; detail?: string;
  fieldErrors?: {field: string; message: string}[] };

export class ApiError extends Error {
  constructor(readonly status: number, readonly problem?: Problem) {
    super(problem?.detail || problem?.title || `Yêu cầu thất bại (HTTP ${status}).`);
  }
}

export function apiMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Không kết nối được máy chủ. Vui lòng thử lại.';
  if (error.problem?.code === 'ACCOUNT_PENDING_VERIFICATION') {
    return 'Tài khoản chưa xác minh OTP. Vui lòng xác minh email trước khi đăng nhập.';
  }
  if (error.problem?.code === 'ACCOUNT_LOCKED') {
    return 'Tài khoản đã bị khóa. Vui lòng liên hệ Quản trị viên để được hỗ trợ.';
  }
  if (error.problem?.code === 'INVALID_CREDENTIALS') {
    return 'Số điện thoại/email hoặc mật khẩu không chính xác.';
  }
  const fields = error.problem?.fieldErrors?.map(({ field, message }) => `${field}: ${message}`).join(' ');
  if (fields) return fields;
  if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (error.status === 403) return 'Bạn không có quyền thao tác hoặc phiên CSRF đã hết hiệu lực.';
  if (error.status >= 500 && !error.problem?.detail) {
    return 'Backend chưa phản hồi. Vui lòng thử lại sau khi máy chủ sẵn sàng.';
  }
  return error.message;
}

export function apiFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  return Object.fromEntries((error.problem?.fieldErrors || []).map(({ field, message }) => [field, message]));
}

type Csrf = { headerName: string; token: string };
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
export async function api<T>(path: string, method: Method = 'GET', data?: unknown, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json, application/problem+json' };
  if (method !== 'GET') {
    const csrf = await api<Csrf>('/auth/csrf', 'GET', undefined, signal);
    headers[csrf.headerName] = csrf.token;
    if (data !== undefined) headers['Content-Type'] = 'application/json';
  }
  const response = await fetch('/api/v1' + path, {
    method, headers, credentials: 'same-origin', signal,
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (!response.ok) {
    const problem: Problem | undefined = response.headers.get('content-type')?.includes('application/problem+json')
      ? await response.json() : undefined;
    if (response.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event('foundation-session-expired'));
    }
    throw new ApiError(response.status, problem);
  }
  if (response.status === 204) return undefined as T;
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Expected a JSON API response');
  }
  return response.json();
}

export type Id = string;
export type Money = string;
export type Page<T> = {items: T[]; page: number; size: number; totalItems: number};
export type Account = {
  accountId: Id;
  displayName: string;
  email: string;
  phone: string;
  role: 'admin' | 'staff' | 'customer';
  branchId?: Id;
  staffBranchId?: Id;
};
export type BranchOption = {branchId: Id; name: string};
export type Active = 'active' | 'inactive';
export type Hour = {isoWeekday: number; openTime: string; closeTime: string};
export type Branch = BranchOption & { operatingStatus: Active; slots: Hour[] };
export type CourtType = {courtTypeId: Id; name: string; description?: string | null};
export type Court = {courtId: Id; branchId: Id; courtTypeId: Id; courtCode: string; courtStatus: Active};
export type PriceRule = {courtTypeId: Id; dayGroup: 'weekday' | 'weekend'; startTime: string; endTime: string;
  effectiveFrom: string; effectiveUntil?: string | null; blockPrice: Money};
export type Price = {priceId: Id; branchId: Id; rule: PriceRule};
export type PricingReadiness = {
  operatingStatus: Active; from: string; through: string;
  courtTypes: {courtTypeId: Id; name: string; activeCourtCount: number;
    openGroups: PriceRule['dayGroup'][]; unpricedGroups: PriceRule['dayGroup'][]; bookableGroups: PriceRule['dayGroup'][];
    gaps: {date: string; startTime: string; endTime: string; reason: 'missing' | 'overlap'}[];
    outsideHours: {priceId: Id; date: string}[]; expiring: {priceId: Id; date: string}[]}[];
};
export type Service = {serviceId: Id; name: string; kind: 'rental' | 'sale'; unitLabel: string};
export type Offering = {offeringId: Id; branchId: Id; serviceId: Id; unitPrice: Money;
  availabilityStatus: 'available' | 'unavailable'; serviceName?: string; serviceKind?: 'rental' | 'sale';
  unitLabel?: string};
export type Maintenance = {maintenanceId: Id; courtIds: Id[]; startsAt: string; endsAt: string; status: string};
export type ScheduleCourt = {courtId: Id; courtCode: string; courtTypeName: string; courtStatus: Active};
export type ScheduleAllocation = {allocationId: Id; courtId: Id; startsAt: string; endsAt: string;
  status: 'allocated' | 'in_use' | 'held'; holdExpiresAt: string | null; bookingId: Id | null;
  maintenanceReason: string | null; tournamentId: Id | null; matchNo: number | null};
export type CourtSchedule = {branchName: string; operatingStatus: Active; dayStartsAt: string; checkedAt: string;
  hours: Hour[]; courts: ScheduleCourt[]; allocations: ScheduleAllocation[]};
export type Availability = {branchId: Id; courtTypeId: Id; available: boolean; availableCourtCount: number;
  maxCourtsPerBooking: number; checkedAt: string; coachAvailable?: boolean | null;
  quote?: {courtFee: Money; coachFee?: Money | null; total: Money; currency: string;
    blocks: {startTime: string; endTime: string; courtCount: number; unitPrice: Money; amount: Money}[]} | null};
export type DayAvailability = {hours: Hour[]; starts: DayStartOption[]; checkedAt: string};
export type DayStartOption = {startTime: string; endTime: string; availableCourtCount: number;
  status: 'available' | 'past' | 'busy' | 'unpriced'; pricePerCourt: Money | null};

export async function list<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 0; ; page++) {
    const payload = await api<Page<T>>(`${path}?page=${page}&size=100`, 'GET', undefined, signal);
    rows.push(...payload.items);
    if (rows.length >= payload.totalItems || payload.items.length === 0) return rows;
  }
}

export const adminBranch = (id: Id) => '/admin/branches/' + encodeURIComponent(id);
export const opsBranch = (id: Id) => '/ops/branches/' + encodeURIComponent(id);
export const bookBranch = (id: Id) => '/branches/' + encodeURIComponent(id);

export function quotePath(branch: Id, query: {courtTypeId: Id; date: string; startTime: string;
  endTime: string; courtCount: string; capacityOnly?: 'true'; coachId?: Id;
  coachStartTime?: string; coachEndTime?: string}) {
  return bookBranch(branch) + '/availability?' + new URLSearchParams(query);
}

export function vnd(amount: Money) {
  const [integer, fraction] = amount.split('.');
  const decimals = fraction?.replace(/0+$/, '');
  return `${integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${decimals ? ',' + decimals : ''} ₫`;
}

export function localDate() {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric',
    month: '2-digit', day: '2-digit' }).formatToParts();
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type)?.value).join('-');
}
