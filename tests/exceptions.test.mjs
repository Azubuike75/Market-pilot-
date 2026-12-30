import test from 'node:test';
import assert from 'node:assert/strict';
import { describeAction, findExceptions, newStoreOrders } from '../src/lib/exceptions.js';

const now = new Date('2026-12-29T12:00:00Z');
const ago = (h) => new Date(now - h * 3600000).toISOString();
const order = (id, extra = {}) => ({ id, customer_name: 'Ada', status: 'new', total: 1000, created_at: ago(1), ...extra });
const kinds = (r) => r.map((x) => x.kind).sort();

test('quiet data gives nothing', () => {
  assert.deepEqual(findExceptions({ orders: [order('a1111111')], payments: [], deliveries: [] }, now), []);
});

test('overpaid, delivered-unpaid, cancelled ignored', () => {
  const orders = [order('a1111111'), order('b2222222', { status: 'delivered' }), order('c3333333', { status: 'cancelled' })];
  const payments = [{ order_id: 'a1111111', amount: 1500 }, { order_id: 'b2222222', amount: 400 }, { order_id: 'c3333333', amount: 9999 }];
  const r = findExceptions({ orders, payments, deliveries: [] }, now);
  assert.deepEqual(kinds(r), ['delivered_unpaid', 'overpaid']);
  assert.match(r.find((x) => x.kind === 'delivered_unpaid').text, /₦600/);
});

test('online orders: waiting a day, unpaid after two days', () => {
  const r1 = findExceptions({ orders: [order('a1111111', { source: 'store', created_at: ago(30) })], payments: [{ order_id: 'a1111111', amount: 100 }], deliveries: [] }, now);
  assert.deepEqual(kinds(r1), ['store_waiting']);
  const r2 = findExceptions({ orders: [order('a1111111', { source: 'store', created_at: ago(60) })], payments: [], deliveries: [] }, now);
  assert.deepEqual(kinds(r2), ['store_unpaid']);
  assert.equal(findExceptions({ orders: [order('a1111111', { source: 'store', created_at: ago(5) })], payments: [], deliveries: [] }, now).length, 0);
});

test('delivery problems, high severity first', () => {
  const orders = [order('a1111111'), order('b2222222'), order('c3333333')];
  const deliveries = [
    { order_id: 'a1111111', status: 'failed' },
    { order_id: 'b2222222', status: 'delivered' },
    { order_id: 'c3333333', status: 'in_transit', dispatched_at: ago(24 * 4) },
  ];
  const r = findExceptions({ orders, payments: [], deliveries }, now);
  assert.deepEqual(kinds(r), ['delivery_failed', 'delivery_mismatch', 'stuck']);
  assert.equal(r[0].kind, 'delivery_failed');
});

test('new store orders and activity wording', () => {
  assert.equal(newStoreOrders([order('a', { source: 'store' }), order('b'), order('c', { source: 'store', status: 'packed' })]).length, 1);
  assert.match(describeAction({ action: 'payment.added', detail: { amount: 5000, method: 'bank_transfer' } }), /₦5,000 added \(bank transfer\)/);
  assert.match(describeAction({ action: 'product.price', detail: { name: 'Rice', price_from: 1, price_to: 2, cost_from: 1, cost_to: 1 } }), /Rice: price ₦1 → ₦2$/);
  assert.equal(describeAction({ action: 'weird' }), 'weird');
});
