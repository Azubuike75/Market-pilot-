import test from 'node:test';
import assert from 'node:assert/strict';
import { branchReport } from '../src/lib/branches.js';
import { exportSets, toCsv } from '../src/lib/csv.js';

const branches = [{ id: 'b1', name: 'Asaba' }, { id: 'b2', name: 'Warri' }];
const orders = [
  { id: 'o1', branch_id: 'b1', total: 1000, status: 'new', created_at: '2026-12-20T10:00:00Z', customer_name: 'A' },
  { id: 'o2', branch_id: 'b1', total: 500, status: 'delivered', created_at: '2026-12-21T10:00:00Z', customer_name: 'B' },
  { id: 'o3', branch_id: 'b2', total: 2000, status: 'new', created_at: '2026-12-22T10:00:00Z', customer_name: 'C' },
  { id: 'o4', branch_id: null, total: 300, status: 'new', created_at: '2026-12-22T10:00:00Z', customer_name: 'D', source: 'store' },
  { id: 'o5', branch_id: 'b2', total: 9999, status: 'cancelled', created_at: '2026-12-22T10:00:00Z', customer_name: 'E' },
  { id: 'o6', branch_id: 'b1', total: 777, status: 'new', created_at: '2026-10-01T10:00:00Z', customer_name: 'F' },
];
const payments = [{ order_id: 'o1', amount: 400 }, { order_id: 'o2', amount: 500 }, { order_id: 'o3', amount: 2500 }];

test('branch report totals, ordering, no-branch row, cancelled and date filter', () => {
  const r = branchReport({ orders, payments, branches }, new Date('2026-12-01'));
  assert.deepEqual(r.map((x) => x.name), ['Warri', 'Asaba', 'No branch']);
  const asaba = r.find((x) => x.name === 'Asaba');
  assert.deepEqual([asaba.orders, asaba.sales, asaba.received, asaba.outstanding], [2, 1500, 900, 600]);
  const warri = r.find((x) => x.name === 'Warri');
  assert.deepEqual([warri.orders, warri.sales, warri.received, warri.outstanding], [1, 2000, 2000, 0]);
  assert.equal(r.find((x) => x.name === 'No branch').sales, 300);
  assert.equal(branchReport({ orders, payments, branches }, null).find((x) => x.name === 'Asaba').orders, 3);
});

test('no-branch row hidden when empty', () => {
  const r = branchReport({ orders: [orders[0]], payments: [], branches }, null);
  assert.deepEqual(r.map((x) => x.name), ['Asaba', 'Warri']);
});

test('csv escaping and formula safety', () => {
  const csv = toCsv([{ label: 'Name', value: 'n' }, { label: 'Note', value: 'x' }], [
    { n: 'Ada, "Big" Obi', x: '=HYPERLINK("http://evil")' },
    { n: '-5', x: '+234 803 111' },
    { n: 'plain', x: null },
  ]);
  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'Name,Note');
  assert.equal(lines[1], '"Ada, ""Big"" Obi","\'=HYPERLINK(""http://evil"")"');
  assert.equal(lines[2], "-5,'+234 803 111");
  assert.equal(lines[3], 'plain,');
});

test('export sets: balances, branch names, cancelled orders owe nothing', () => {
  const sets = exportSets({ orders, products: [{ name: 'Rice', price: 1000, cost_price: 700, stock: 4, reorder_at: 5, category: 'Food' }], payments, expenses: [{ spent_on: '2026-12-01', label: 'Rent', amount: 4000 }], branches });
  const rows = sets.orders.split('\r\n');
  assert.equal(rows[0], 'Date,Customer,Phone,Status,Source,Branch,Total,Paid,Balance');
  assert.equal(rows[1], '2026-12-20,A,,new,manual,Asaba,1000,400,600');
  assert.ok(rows.some((r) => r.startsWith('2026-12-22,E,') && r.endsWith(',9999,0,0')));
  assert.equal(sets.products.split('\r\n')[1], 'Rice,Food,1000,700,4,5');
  assert.equal(sets.expenses.split('\r\n')[1], '2026-12-01,Rent,4000');
  assert.equal(sets.payments.split('\r\n').length, 4);
});
