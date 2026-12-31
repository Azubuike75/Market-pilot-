// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { bankReady, cartCount, cartLines, cartTotal, maxQty, riderUrl, setQty, slugProblem, slugify, storeUrl, validateCheckout } from '../src/lib/store.js';

const rice = { id: 'a', name: 'Rice', price: 25000, left: 4 };
const oil = { id: 'b', name: 'Oil', price: 1500, left: 80 };

test('slugify and slug rules', () => {
  assert.equal(slugify('Mama Ngozi Foods!'), 'mama-ngozi-foods');
  assert.equal(slugify('  --A--  '), 'a');
  assert.equal(slugify('x'.repeat(50)).length, 30);
  assert.equal(slugProblem('mama-ngozi'), '');
  assert.ok(slugProblem(''));
  assert.ok(slugProblem('ab'));
  assert.ok(slugProblem('-bad'));
  assert.ok(slugProblem('Has Space'));
  assert.ok(slugProblem('UPPER'));
});

test('links', () => {
  assert.equal(storeUrl('mama', 'https://x.dev', ''), 'https://x.dev/store?s=mama');
  assert.equal(riderUrl('tok', 'https://x.dev', '/b'), 'https://x.dev/b/rider?t=tok');
});

test('cart is capped at stock and 50, and removes at zero', () => {
  assert.equal(maxQty(rice), 4);
  assert.equal(maxQty(oil), 50);
  let c = setQty({}, rice, 99);
  assert.equal(c.a, 4);
  c = setQty(c, rice, 0);
  assert.deepEqual(c, {});
  assert.deepEqual(setQty({}, rice, -3), {});
  assert.deepEqual(setQty({}, rice, 'abc'), {});
  assert.equal(setQty({}, oil, 2.9).b, 2);
});

test('cart totals', () => {
  const cart = { a: 2, b: 3 };
  assert.equal(cartTotal(cart, [rice, oil]), 2 * 25000 + 3 * 1500);
  assert.equal(cartCount(cart), 5);
  assert.equal(cartLines(cart, [rice]).length, 1);
  assert.equal(cartTotal({}, [rice]), 0);
});

test('checkout validation', () => {
  assert.deepEqual(validateCheckout({ name: 'Ngozi Eze', phone: '0803 123 4567', address: '12 Cable Point' }), {});
  const e = validateCheckout({ name: 'N', phone: '123', address: 'x' });
  assert.ok(e.name && e.phone && e.address);
  assert.ok(validateCheckout({ name: 'Ngozi', phone: '+234 803 123 4567', address: '12 Cable Point' }).phone === undefined);
});

test('bankReady needs all three', () => {
  assert.equal(bankReady({ bank_name: 'GTB', bank_account_name: 'A', bank_account_no: '1' }), true);
  assert.equal(bankReady({ bank_name: 'GTB', bank_account_name: '', bank_account_no: '1' }), false);
  assert.equal(bankReady(null), false);
});

import { categoriesIn, filterProducts, hotProducts, initialOf } from '../src/lib/store.js';
test('shop search, categories and hot ranking', () => {
  const ps = [
    { id: '1', name: 'Ankara Bag', category: 'Fashion', sold: 3 },
    { id: '2', name: 'Rice 50kg', category: 'Food', sold: 9 },
    { id: '3', name: 'Shoes', category: 'Fashion', sold: 0 },
    { id: '4', name: 'Soap', category: null, sold: 5 },
  ];
  assert.equal(filterProducts(ps, { q: 'bag' }).length, 1);
  assert.equal(filterProducts(ps, { category: 'Fashion' }).length, 2);
  assert.equal(filterProducts(ps, { q: ' RICE ', category: 'Food' }).length, 1);
  assert.equal(filterProducts(ps, {}).length, 4);
  assert.deepEqual(hotProducts(ps).map((p) => p.id), ['2', '4', '1']);
  assert.equal(hotProducts(ps, 1).length, 1);
  assert.deepEqual(categoriesIn(ps), ['Food', 'Fashion']);
  assert.equal(initialOf('  rice'), 'R');
  assert.equal(initialOf(''), '?');
});

import { validateReport, verifyStatus } from '../src/lib/store.js';
test('checkout email is optional but must look like an email', () => {
  const base = { name: 'Ada Obi', phone: '08030000000', address: '5 Market Rd' };
  assert.deepEqual(validateCheckout({ ...base, email: '' }), {});
  assert.deepEqual(validateCheckout({ ...base, email: 'ada@mail.com' }), {});
  assert.ok(validateCheckout({ ...base, email: 'ada@' }).email);
});
test('report validation and verify status', () => {
  assert.deepEqual(validateReport({ reason: 'scam', message: 'took my money' }), {});
  assert.ok(validateReport({ reason: '', message: 'took my money' }).reason);
  assert.ok(validateReport({ reason: 'scam', message: 'no' }).message);
  assert.equal(verifyStatus({ verified: true }), 'verified');
  assert.equal(verifyStatus({ verify_requested_at: '2026-01-01' }), 'pending');
  assert.equal(verifyStatus({}), 'none');
});
