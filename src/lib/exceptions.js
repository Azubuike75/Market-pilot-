// "Needs attention": things that look wrong or stuck, worked out from the data already loaded. Pure, no database.
import { orderPayment } from './analytics.js';
import { orderRef } from './format.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;

export function findExceptions({ orders = [], payments = [], deliveries = [] }, now = new Date()) {
  const out = [];
  const byOrder = new Map(deliveries.map((d) => [d.order_id, d]));
  const add = (order, kind, severity, text) => out.push({ id: `${order.id}:${kind}`, orderId: order.id, ref: orderRef(order.id), kind, severity, text, customer: order.customer_name });

  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    const age = now - new Date(o.created_at);
    const { paid, balance } = orderPayment(o, payments);
    const d = byOrder.get(o.id);

    if (paid > Number(o.total) + 0.5) add(o, 'overpaid', 'high', `Payments add up to more than the order total (₦${Math.round(paid - Number(o.total)).toLocaleString('en-NG')} extra). Check for a double entry.`);
    if (o.status === 'delivered' && balance > 0) add(o, 'delivered_unpaid', 'high', `Delivered but ₦${Math.round(balance).toLocaleString('en-NG')} is still unpaid.`);
    if (o.source === 'store' && o.status === 'new' && paid === 0 && age > 2 * DAY) add(o, 'store_unpaid', 'medium', 'Online order with no payment after 2 days. Contact the customer or cancel it.');
    else if (o.source === 'store' && o.status === 'new' && age > DAY) add(o, 'store_waiting', 'medium', 'Online order has been waiting more than a day.');
    if (d) {
      if (d.status === 'failed') add(o, 'delivery_failed', 'high', 'Delivery failed. Contact the customer or rider and arrange again.');
      if (d.status === 'delivered' && o.status !== 'delivered') add(o, 'delivery_mismatch', 'medium', 'The rider marked it delivered, but the order is not marked Delivered.');
      if (['dispatched', 'in_transit'].includes(d.status) && d.dispatched_at && now - new Date(d.dispatched_at) > 3 * DAY) add(o, 'stuck', 'medium', 'On the way for more than 3 days.');
    }
  }
  const rank = { high: 0, medium: 1 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export const newStoreOrders = (orders) => orders.filter((o) => o.source === 'store' && o.status === 'new');

const money = (n) => `₦${Math.round(Number(n)).toLocaleString('en-NG')}`;
export function describeAction(a) {
  const d = a.detail || {};
  switch (a.action) {
    case 'order.created': return `${d.source === 'store' ? 'Online order' : 'Order'} created for ${d.customer} (${money(d.total)})`;
    case 'order.status': return `Order for ${d.customer}: ${d.from} → ${d.to}`;
    case 'payment.added': return `Payment of ${money(d.amount)} added (${String(d.method).replace('_', ' ')})`;
    case 'payment.deleted': return `Payment of ${money(d.amount)} deleted`;
    case 'product.price': return `${d.name}: price ${money(d.price_from)} → ${money(d.price_to)}${Number(d.cost_from) !== Number(d.cost_to) ? `, cost ${money(d.cost_from)} → ${money(d.cost_to)}` : ''}`;
    case 'product.deleted': return `Product deleted: ${d.name}`;
    case 'delivery.status': return `Delivery ${d.waybill || ''}: ${String(d.from).replaceAll('_', ' ')} → ${String(d.to).replaceAll('_', ' ')}`;
    case 'expense.deleted': return `Expense deleted: ${d.label} (${money(d.amount)})`;
    default: return a.action;
  }
}
