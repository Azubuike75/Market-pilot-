// Branch reports. Pure functions over the data already loaded in the app.
import { orderPayment } from './analytics.js';

export const BRANCH_NONE = 'none';

// Sales per branch for orders created on or after `since` (a Date). Cancelled orders are ignored.
export function branchReport({ orders = [], payments = [], branches = [] }, since = null) {
  const rows = new Map(branches.map((b) => [b.id, { id: b.id, name: b.name, orders: 0, sales: 0, received: 0, outstanding: 0 }]));
  rows.set(BRANCH_NONE, { id: BRANCH_NONE, name: 'No branch', orders: 0, sales: 0, received: 0, outstanding: 0 });
  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    if (since && new Date(o.created_at) < since) continue;
    const row = rows.get(o.branch_id) || rows.get(BRANCH_NONE);
    const { paid, balance } = orderPayment(o, payments);
    row.orders += 1;
    row.sales += Number(o.total);
    row.received += Math.min(paid, Number(o.total));
    row.outstanding += balance;
  }
  const list = [...rows.values()];
  const none = list.find((r) => r.id === BRANCH_NONE);
  const real = list.filter((r) => r.id !== BRANCH_NONE).sort((a, b) => b.sales - a.sales);
  return none.orders > 0 ? [...real, none] : real;
}

export const branchName = (branches, id) => branches.find((b) => b.id === id)?.name || null;
