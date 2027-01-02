// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blankDelivery, deliveryFinancials, monthRange, ordersWithoutDelivery, summarizeDeliveries,
  timelineFromLog, toForm, toPayload, trackingUrl, validateDelivery, statusLabel, DELIVERY_STATUSES,
} from '../src/lib/delivery.js';

test('brief example: sales 50,000 + delivery 3,000, rider 2,500, margin 500', () => {
  const f = deliveryFinancials({ delivery_fee: 3000, rider_cost: 2500 }, { total: 50000 });
  assert.deepEqual([f.product_sales, f.delivery_charge, f.total_customer_payment, f.rider_cost, f.delivery_margin], [50000, 3000, 53000, 2500, 500]);
});

test('delivery never changes product sales, and unknown rider cost gives no margin', () => {
  const f = deliveryFinancials({ delivery_fee: 3000, rider_cost: null }, { total: 50000 });
  assert.equal(f.product_sales, 50000);
  assert.equal(f.delivery_margin, null);
});

test('all seven statuses exist with labels', () => {
  assert.deepEqual(DELIVERY_STATUSES.map((s) => s.label), [
    'Awaiting dispatch', 'Ready for pickup', 'Dispatched', 'In transit', 'Delivered', 'Failed delivery', 'Returned',
  ]);
  assert.equal(statusLabel('draft'), 'Not confirmed');
});

test('validation and payload', () => {
  const form = blankDelivery({ customer_name: 'Ada Obi', customer_phone: '08012345678' });
  assert.equal(form.recipient_name, 'Ada Obi');
  assert.deepEqual(Object.keys(validateDelivery(form)), ['address']);
  const bad = { ...form, address: '12 Road', delivery_fee: '-5', rider_cost: 'abc' };
  assert.deepEqual(Object.keys(validateDelivery(bad)).sort(), ['delivery_fee', 'rider_cost']);
  const ok = { ...form, address: ' 12 Road ', state: 'Delta', delivery_fee: '3,000', rider_cost: '' };
  assert.deepEqual(validateDelivery(ok), {});
  const p = toPayload(ok);
  assert.equal(p.delivery_fee, 3000);
  assert.equal(p.rider_cost, null);
  assert.equal(p.address, '12 Road');
  assert.equal(toForm({ ...p, rider_cost: 0 }).rider_cost, '0');
});

const orders = [
  { id: 'a', total: 50000, status: 'new' },
  { id: 'b', total: 20000, status: 'delivered' },
  { id: 'c', total: 9000, status: 'cancelled' },
  { id: 'd', total: 1000, status: 'new' },
];
const when = (s) => `${s}T10:00:00+01:00`;
const deliveries = [
  { order_id: 'a', status: 'delivered', confirmed_at: when('2026-12-02'), delivery_fee: 3000, fee_collected: true, rider_cost: 2500, rider_paid: true },
  { order_id: 'b', status: 'failed', confirmed_at: when('2026-12-05'), delivery_fee: 2000, fee_collected: false, rider_cost: 1500, rider_paid: false },
  { order_id: 'c', status: 'awaiting_dispatch', confirmed_at: when('2026-12-06'), delivery_fee: 9999, fee_collected: true, rider_cost: 1, rider_paid: true },
  { order_id: 'd', status: 'in_transit', confirmed_at: when('2026-11-30'), delivery_fee: 1000, fee_collected: false, rider_cost: null, rider_paid: false },
  { order_id: 'x', status: 'draft', confirmed_at: null, delivery_fee: 500 },
];

test('summary separates charged, collected and rider cost; skips cancelled and drafts', () => {
  const dec = monthRange(new Date('2026-12-21T09:00:00+01:00'));
  const s = summarizeDeliveries(deliveries, orders, dec);
  assert.equal(s.count, 2);
  assert.equal(s.charged, 5000);
  assert.equal(s.collected, 3000);
  assert.equal(s.not_collected, 2000);
  assert.equal(s.rider_cost, 4000);
  assert.equal(s.rider_unpaid, 1500);
  assert.equal(s.margin, 1000);
  assert.equal(s.failed_or_returned, 1);
});

test('month boundaries use Lagos time and incomplete margins are counted', () => {
  const nov = monthRange(new Date('2026-12-21T09:00:00+01:00'), 1);
  const s = summarizeDeliveries(deliveries, orders, nov);
  assert.equal(s.count, 1);
  assert.equal(s.margin_incomplete_count, 1);
  assert.equal(s.margin, 0);
  // 00:30 Lagos on 1 Dec is still 23:30 UTC on 30 Nov: it belongs to December.
  const edge = [{ order_id: 'a', status: 'dispatched', confirmed_at: '2026-11-30T23:30:00Z', delivery_fee: 100, rider_cost: 50 }];
  assert.equal(summarizeDeliveries(edge, orders, monthRange(new Date('2026-12-21T09:00:00+01:00'))).count, 1);
});

test('orders without delivery, timeline, tracking url', () => {
  assert.deepEqual(ordersWithoutDelivery(orders, deliveries).map((o) => o.id), []);
  assert.deepEqual(ordersWithoutDelivery(orders, [deliveries[0]]).map((o) => o.id), ['b', 'd']);
  const t = timelineFromLog([{ status: 'b', at: '2026-12-02T12:00:00Z' }, { status: 'a', at: '2026-12-02T10:00:00Z' }, null]);
  assert.deepEqual(t.map((x) => x.status), ['a', 'b']);
  assert.deepEqual(timelineFromLog(null), []);
  assert.equal(trackingUrl('abc', 'https://x.dev', ''), 'https://x.dev/track?code=abc');
});

// ---- Reconciliation: delivery money, order value and cash must agree ----
import { reconcileRecords, buildDashboard } from '../src/lib/analytics.js';


const OID = (n) => `00000000-0000-0000-0000-00000000000${n}`;
const recOrders = [
  { id: OID(1), total: 5000, cost_total: 3000, status: 'new', created_at: '2027-01-01T10:00:00Z', customer_name: 'A' },
  { id: OID(2), total: 2000, cost_total: 1000, status: 'new', created_at: '2027-01-01T10:00:00Z', customer_name: 'B' },
  { id: OID(3), total: 900, cost_total: 500, status: 'cancelled', created_at: '2027-01-01T10:00:00Z', customer_name: 'C' },
];

test('order value, cash received and owed always add up', () => {
  const payments = [{ id: 'p1', order_id: OID(1), amount: 5000, paid_at: '2027-01-01T11:00:00Z' }, { id: 'p2', order_id: OID(2), amount: 500, paid_at: '2027-01-01T11:00:00Z' }];
  const r = reconcileRecords({ orders: recOrders, payments });
  assert.equal(r.value, 7000);
  assert.equal(r.received, 5500);
  assert.equal(r.owed, 1500);
  assert.equal(r.balanced, true);
  assert.equal(r.issues.length, 0);
});

test('reconciliation flags overpaid, cash on cancelled orders and orphan payments', () => {
  const payments = [
    { id: 'p1', order_id: OID(1), amount: 6000, paid_at: '2027-01-01T11:00:00Z' },
    { id: 'p2', order_id: OID(3), amount: 100, paid_at: '2027-01-01T11:00:00Z' },
    { id: 'p3', order_id: 'gone', amount: 50, paid_at: '2027-01-01T11:00:00Z' },
  ];
  const r = reconcileRecords({ orders: recOrders, payments });
  assert.deepEqual(r.issues.map((i) => i.kind).sort(), ['orphan_payment', 'overpaid', 'paid_cancelled']);
  assert.equal(r.balanced, true); // overpayment is capped, so the totals still agree
});

test('dashboard keeps order value and cash received separate', () => {
  const payments = [{ id: 'p1', order_id: OID(1), amount: 1000, paid_at: '2027-01-01T11:00:00Z' }];
  const d = buildDashboard({ orders: recOrders, products: [], payments, expenses: [], business: {} }, new Date('2027-01-02T12:00:00Z'));
  assert.equal(d.stats.totalSales.value, 7000);
  assert.equal(d.stats.cashReceived.value, 1000);
});

test('delivery money reconciles: charged = received + not received, cost = paid + owed, margin = charged - cost', () => {
  const ds = [
    { order_id: OID(1), status: 'delivered', confirmed_at: '2027-01-01T10:00:00Z', delivery_fee: 3000, fee_collected: true, rider_cost: 2000, rider_paid: false, rider_paid_amount: 500 },
    { order_id: OID(2), status: 'in_transit', confirmed_at: '2027-01-01T10:00:00Z', delivery_fee: 1500, fee_collected: false, rider_cost: 1000, rider_paid: true, rider_paid_amount: null },
    { order_id: OID(3), status: 'awaiting_dispatch', confirmed_at: '2027-01-01T10:00:00Z', delivery_fee: 999, fee_collected: true, rider_cost: 999, rider_paid: true }, // cancelled order: ignored
    { order_id: OID(1), status: 'draft', confirmed_at: null, delivery_fee: 777, rider_cost: 777 }, // not confirmed: ignored
  ];
  const s = summarizeDeliveries(ds, recOrders);
  assert.equal(s.count, 2);
  assert.equal(s.charged, 4500);
  assert.equal(s.collected + s.not_collected, s.charged);
  assert.equal(s.rider_paid + s.rider_unpaid, s.rider_cost);
  assert.equal(s.rider_cost, 3000);
  assert.equal(s.rider_paid, 1500); // 500 part paid + 1000 fully paid (older record)
  assert.equal(s.margin, s.charged - s.rider_cost);
});

test('delivery never changes product sales or order value', () => {
  const f = deliveryFinancials({ delivery_fee: 3000, rider_cost: 2000 }, recOrders[0]);
  assert.equal(f.product_sales, 5000);
  assert.equal(f.total_customer_payment, 8000);
  assert.equal(f.delivery_margin, 1000);
  const d = buildDashboard({ orders: recOrders, products: [], payments: [], expenses: [], business: {} }, new Date('2027-01-02T12:00:00Z'));
  assert.equal(d.stats.totalSales.value, 7000); // unchanged by any delivery fee
});
