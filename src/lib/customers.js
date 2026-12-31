// Builds a customer list from orders and payments. Same phone number = same customer; no phone = same name.
import { orderPayment } from './analytics.js';
import { waNumber } from './promos.js';

export function buildCustomers(orders, payments) {
  const map = new Map();
  const sorted = [...orders].filter((o) => o.status !== 'cancelled' && o.stock_held !== false).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  for (const o of sorted) {
    const number = waNumber(o.customer_phone);
    const key = number || `name:${String(o.customer_name).trim().toLowerCase()}`;
    // Newest order first, so the latest name and phone win.
    const c = map.get(key) || { key, name: o.customer_name, phone: o.customer_phone || '', number, orders: 0, spent: 0, owed: 0, last: o.created_at, history: [] };
    const { balance } = orderPayment(o, payments);
    c.orders += 1;
    c.spent += Number(o.total);
    c.owed += balance;
    c.history.push({ id: o.id, at: o.created_at, total: Number(o.total), balance });
    map.set(key, c);
  }
  return [...map.values()].sort((a, b) => b.owed - a.owed || b.spent - a.spent);
}
