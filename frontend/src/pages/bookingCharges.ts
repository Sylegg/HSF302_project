import type { LiveOrder } from '../api/tv1';

export function bookingCharges(order: LiveOrder, orders: LiveOrder[]) {
  if (!order.bookingId || order.orderStatus==='cancelled') return null;
  const related = orders.filter(o=>o.id!==order.id && o.bookingId===order.bookingId &&
    o.branchId===order.branchId && o.orderStatus!=='cancelled');
  if (!related.length) return null;
  const rows = [order,...related].sort((a,b)=>Number(b.type==='main')-Number(a.type==='main'));
  return {
    rows,
    pending: rows.some(o=>o.collectionUnverified),
    total: rows.reduce((sum,o)=>sum+o.totalDue,0),
    paid: rows.reduce((sum,o)=>sum+o.paidAmount,0),
    refunded: rows.reduce((sum,o)=>sum+o.refundedAmount,0),
    unpaid: rows.reduce((sum,o)=>sum+Math.max(0,o.totalDue-o.paidAmount),0),
  };
}
