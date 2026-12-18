type Problem = { status?: number; code?: string; title?: string; detail?: string;
  coachActivation?: boolean;
  email?: string; expiresAt?: string; resendCooldownSeconds?: number; deliveryError?: string;
  fieldErrors?: {field: string; message: string}[] };

export class ApiError extends Error {
  constructor(readonly status: number, readonly problem?: Problem) {
    super(problem?.detail || 'Không thể thực hiện yêu cầu.');
  }
}

function userDetail(value?: string) {
  const text = value?.trim();
  if (!text || !/[À-ỹ]/.test(text) || /\b(?:HTTP|CSRF|SQL|JDBC|DECIMAL|Exception|[45]\d{2}\s+(?:Conflict|Forbidden|Not Found))\b|^(?:Lỗi\s*)?[45]\d{2}\b/i.test(text)) return undefined;
  return text;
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
  const fields = [...new Set(Object.values(apiFieldErrors(error)))];
  if (fields.length) return fields.join(' ');
  if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (error.status === 403) return 'Bạn không có quyền thực hiện thao tác này.';
  if (error.status === 429) return 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng chờ một lát rồi thử lại.';
  if (error.status >= 500) return 'Hệ thống tạm thời chưa xử lý được yêu cầu. Vui lòng thử lại sau.';
  const detail = userDetail(error.problem?.detail);
  if (detail) return detail;
  if (error.problem?.code === 'SCHEDULE_CONFLICT') return 'Khung giờ này vừa có người đặt. Vui lòng chọn giờ khác.';
  if (error.status === 404) return 'Không tìm thấy thông tin bạn yêu cầu.';
  if (error.status === 409) return 'Dữ liệu đã thay đổi. Vui lòng tải lại và kiểm tra trước khi tiếp tục.';
  if (error.status === 400 || error.status === 422) return 'Vui lòng kiểm tra lại thông tin đã nhập.';
  return 'Không thể thực hiện yêu cầu. Vui lòng thử lại.';
}

export function apiFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  return Object.fromEntries((error.problem?.fieldErrors || []).map(({ field, message }) =>
    [field, userDetail(message) ?? 'Vui lòng kiểm tra lại thông tin đã nhập.']));
}

// Normalize only catalog labels from the development seed. Keep identifiers and user input intact.
const catalogNames = new Map([
  ['Chi nhánh Demo', 'Chi nhánh trung tâm'],
  ['Sân tiêu chuẩn Demo', 'Sân tiêu chuẩn'],
  ['Sân thi đấu Demo', 'Sân thi đấu'],
  ['Vợt Demo', 'Vợt'],
  ['Nước Demo', 'Nước'],
  ['HLV Demo', 'Huấn luyện viên'],
  ['DEMO-01', 'Sân 01'],
  ['DEMO-02', 'Sân 02'],
]);

function catalogLabel(key: string, value: unknown) {
  if (typeof value !== 'string' || !/^(name|branchName|courtTypeName|courtCode|coachName|serviceName|offeringName)$/.test(key)) {
    return value;
  }
  return catalogNames.get(value) ?? value;
}

type Csrf = { headerName: string; token: string };
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
export async function api<T>(path: string, method: Method = 'GET', data?: unknown, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json, application/problem+json' };
  if (method !== 'GET') {
    const csrf = await api<Csrf>('/auth/csrf', 'GET', undefined, signal);
    headers[csrf.headerName] = csrf.token;
    if (data !== undefined && !(data instanceof FormData)) headers['Content-Type'] = 'application/json';
  }
  const body = data === undefined ? undefined
    : data instanceof FormData ? data : JSON.stringify(data);
  const response = await fetch('/api/v1' + path, {
    method, headers, credentials: 'same-origin', signal,
    body,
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
  return JSON.parse(await response.text(), catalogLabel) as T;
}

export type Id = string;
export type Money = string;
export type Page<T> = {items: T[]; page: number; size: number; totalItems: number};
export type Account = {
  accountId: Id;
  displayName: string;
  email: string;
  phone: string;
  role: 'admin' | 'staff' | 'customer' | 'coach';
  branchId?: Id;
  staffBranchId?: Id;
};
export type BranchOption = {branchId: Id; name: string};
export type Active = 'active' | 'inactive';
export type Hour = {isoWeekday: number; openTime: string; closeTime: string};
export type Branch = BranchOption & { address?: string | null; operatingStatus: Active; slots: Hour[] };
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
  unitLabel?: string; imageUrl?: string | null};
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
    const payload = await api<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}page=${page}&size=100`, 'GET', undefined, signal);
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

export function localDate(now = Date.now()) {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric',
    month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type)?.value).join('-');
}
