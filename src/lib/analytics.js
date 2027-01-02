// Pure functions that turn raw rows into the numbers the dashboard shows.
// No network, no React: easy to test and easy to move into the database later.
import { formatWhen, methodLabel, orderRef } from './format.js';

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const inRange = (value, from, to) => {
  const t = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return t >= from.getTime() && t < to.getTime();
};
const dateOnly = (str) => new Date(`${str}T00:00:00`);
const delta = (current, previous) => (previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null);

export function orderPayment(order, payments) {
  const paid = payments.filter((p) => p.order_id === order.id).reduce((s, p) => s + Number(p.amount), 0);
  const total = Number(order.total);
  const balance = Math.max(0, total - paid);
  let status = 'Unpaid';
  if (order.status === 'cancelled') status = 'Cancelled';
  else if (total > 0 && paid >= total) status = 'Paid';
  else if (paid > 0) status = 'Part-paid';
  return { paid, balance, status };
}

// Do payments, balances and orders agree? Returns plain-language problems; an empty list means all agree.
//   Order value = what customers agreed to pay for products (delivery is separate, see lib/delivery.js).
//   Cash received = payments actually recorded. An order can be worth money you have not received yet.
export function reconcileRecords({ orders, payments }) {
  const issues = [];
  const byId = new Map(orders.map((o) => [o.id, o]));
  const paidBy = new Map();
  for (const p of payments) {
    const o = byId.get(p.order_id);
    if (!o) {
      issues.push({ kind: 'orphan_payment', message: `A payment of ${Number(p.amount)} is not linked to any order you can see.`, id: p.id });
      continue;
    }
    paidBy.set(o.id, (paidBy.get(o.id) || 0) + Number(p.amount));
  }
  for (const o of orders) {
    const paid = paidBy.get(o.id) || 0;
    const total = Number(o.total);
    if (o.status === 'cancelled') {
      if (paid > 0) issues.push({ kind: 'paid_cancelled', order_id: o.id, paid, message: `Cancelled order ${orderRef(o.id)} still has ${paid} received. Refund it or record it.` });
    } else if (paid > total) {
      issues.push({ kind: 'overpaid', order_id: o.id, paid, message: `Order ${orderRef(o.id)} has ${paid} received but is only worth ${total}.` });
    }
  }
  // The three numbers must agree: order value = cash received against live orders + balances still owed.
  const live = orders.filter((o) => o.status !== 'cancelled');
  const value = live.reduce((s, o) => s + Number(o.total), 0);
  const received = live.reduce((s, o) => s + Math.min(paidBy.get(o.id) || 0, Number(o.total)), 0);
  const owed = live.reduce((s, o) => s + orderPayment(o, payments).balance, 0);
  return { issues, value, received, owed, balanced: Math.abs(value - received - owed) < 0.005 };
}

export function buildDashboard({ orders, products, payments, expenses, business }, now = new Date()) {
  const live = orders.filter((o) => o.status !== 'cancelled');
  const sales = (from, to) => live.reduce((s, o) => (inRange(o.created_at, from, to) ? s + Number(o.total) : s), 0);

  const today = startOfDay(now);
  const week = [];
  for (let i = 6; i >= 0; i -= 1) {
    const day = addDays(today, -i);
    week.push({
      label: WEEKDAYS[day.getDay()],
      value: sales(day, addDays(day, 1)),
      previous: sales(addDays(day, -7), addDays(day, -6)),
    });
  }
  const month = [];
  for (let i = 29; i >= 0; i -= 1) {
    const day = addDays(today, -i);
    month.push({
      label: String(day.getDate()),
      value: sales(day, addDays(day, 1)),
      previous: sales(addDays(day, -30), addDays(day, -29)),
    });
  }
  const year = [];
  for (let i = 11; i >= 0; i -= 1) {
    const m = addMonths(startOfMonth(now), -i);
    year.push({
      label: MONTHS[m.getMonth()],
      value: sales(m, addMonths(m, 1)),
      previous: sales(addMonths(m, -12), addMonths(m, -11)),
    });
  }

  // Last 30 days versus the 30 days before.
  const from = addDays(today, -29);
  const to = addDays(today, 1);
  const prevFrom = addDays(from, -30);
  const inPeriod = (o, a, b) => inRange(o.created_at, a, b);
  const margin = (a, b) => live.filter((o) => inPeriod(o, a, b)).reduce((s, o) => s + Number(o.total) - Number(o.cost_total), 0);
  const spent = (a, b) => expenses.filter((e) => inRange(dateOnly(e.spent_on), a, b)).reduce((s, e) => s + Number(e.amount), 0);

  const receivedIn = (a, b) => payments.reduce((t, p) => (inRange(p.paid_at, a, b) ? t + Number(p.amount) : t), 0);
  const receivedNow = receivedIn(from, to);
  const receivedPrev = receivedIn(prevFrom, from);
  const salesNow = sales(from, to);
  const salesPrev = sales(prevFrom, from);
  const ordersNow = live.filter((o) => inPeriod(o, from, to)).length;
  const ordersPrev = live.filter((o) => inPeriod(o, prevFrom, from)).length;
  const profitNow = margin(from, to) - spent(from, to);
  const profitPrev = margin(prevFrom, from) - spent(prevFrom, from);

  const byId = Object.fromEntries(orders.map((o) => [o.id, o]));
  const transactions = [
    ...payments
      .filter((p) => byId[p.order_id])
      .map((p) => ({
        key: `pay-${p.id}`,
        id: orderRef(p.order_id),
        customer: byId[p.order_id].customer_name,
        method: methodLabel(p.method),
        amount: Number(p.amount),
        status: 'Paid',
        when: formatWhen(p.paid_at, now),
        ts: new Date(p.paid_at).getTime(),
      })),
    ...live
      .map((o) => ({ o, info: orderPayment(o, payments) }))
      .filter(({ info }) => info.balance > 0)
      .map(({ o, info }) => ({
        key: `due-${o.id}`,
        id: orderRef(o.id),
        customer: o.customer_name,
        method: info.paid > 0 ? 'Balance due' : 'Not paid yet',
        amount: info.balance,
        status: 'Pending',
        when: formatWhen(o.created_at, now),
        ts: new Date(o.created_at).getTime(),
      })),
  ]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 7);

  const lowStock = products
    .filter((p) => p.stock <= p.reorder_at)
    .map((p) => ({ name: p.name, stock: p.stock, reorderAt: p.reorder_at }))
    .sort((a, b) => (a.reorderAt ? a.stock / a.reorderAt : 0) - (b.reorderAt ? b.stock / b.reorderAt : 0));

  return {
    business: business?.name || 'My business',
    stats: {
      totalSales: { value: salesNow, delta: delta(salesNow, salesPrev) }, // order value, paid or not
      cashReceived: { value: receivedNow, delta: delta(receivedNow, receivedPrev) },
      totalOrders: { value: ordersNow, delta: delta(ordersNow, ordersPrev) },
      inventory: { value: products.reduce((s, p) => s + p.stock, 0), products: products.length, delta: null },
      estimatedProfit: { value: profitNow, delta: delta(profitNow, profitPrev) },
    },
    series: { week, month, year },
    transactions,
    lowStock,
    source: 'live',
  };
}
