import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCustomers } from '../src/lib/customers.js';

test('groups by phone, ignores cancelled and waiting orders, sorts debtors first', () => {
  const o = (id, name, phone, total, extra = {}) => ({ id, customer_name: name, customer_phone: phone, total, status: 'new', created_at: `2026-12-0${id}T10:00:00Z`, ...extra });
  const orders = [
    o('1', 'Ada', '08031234567', 1000), o('2', 'Ada Obi', '+234 803 123 4567', 2000),
    o('3', 'Bola', '', 9000), o('4', 'Bola', '', 500, { status: 'cancelled' }), o('5', 'Spam', '08039999999', 500, { stock_held: false }),
  ];
  const list = buildCustomers(orders, [{ order_id: '3', amount: 9000 }]);
  assert.deepEqual(list.map((c) => [c.name, c.orders, c.spent, c.owed]), [['Ada Obi', 2, 3000, 3000], ['Bola', 1, 9000, 0]]);
});
