// Keep shared detail links usable without mounting customer screens for an administrator.
export function adminDestination(role: string | undefined, pathname: string, search: string) {
  if (role !== 'admin') return null;
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (path === '/ops/refunds') return '/admin/refunds' + search;
  if (path.startsWith('/ops/') || path.startsWith('/admin/')) return null;
  if (path === '/profile') return '/admin/profile';
  const detail = /^\/(bookings|orders|recurring)\/(\d+)$/.exec(path);
  if (detail) {
    const query = new URLSearchParams();
    const branch = new URLSearchParams(search).get('branchId');
    if (branch && /^\d+$/.test(branch)) query.set('branchId', branch);
    if (detail[1] === 'orders') return '/ops/orders/' + detail[2] + (query.size ? '?' + query : '');
    query.set(detail[1] === 'bookings' ? 'detailBookingId' : 'detailSeriesId', detail[2]);
    return '/ops/bookings?' + query;
  }
  return '/ops/dashboard';
}
