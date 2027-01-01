import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRANSPORT_VIEWS, blankDelivery, toPayload } from '../src/lib/delivery.js';

test('method is only saved when chosen', () => {
  assert.equal('method' in toPayload(blankDelivery()), false);
  assert.equal(toPayload({ ...blankDelivery(), method: 'courier' }).method, 'courier');
});

test('rider unpaid view', () => {
  const unpaid = TRANSPORT_VIEWS.find((v) => v.id === 'unpaid').match;
  assert.equal(unpaid({ status: 'delivered', rider_cost: 500, rider_paid: false }), true);
  assert.equal(unpaid({ status: 'delivered', rider_cost: 500, rider_paid: true }), false);
});

test('provider totals join names and count earlier attempts', async () => {
  const { providerTotals } = await import('../src/lib/delivery.js');
  const [p] = providerTotals(
    [{ order_id: 1, status: 'delivered', courier_name: 'Musa', rider_cost: 500, rider_paid: true, past_attempts: [{ courier: 'musa ', cost: 300, paid: false }] }],
    [{ id: 1 }],
  );
  assert.deepEqual([p.jobs, p.cost, p.owed], [2, 800, 300]);
});

import * as L from '../src/lib/delivery.js';

test('part payments: balance, state and the unpaid view', () => {
  const d = { status: 'delivered', rider_cost: 2000, rider_paid: false, rider_paid_amount: 500 };
  assert.equal(L.courierPaidAmount(d), 500);
  assert.equal(L.courierBalance(d), 1500);
  assert.equal(L.courierPayState(d), 'part');
  assert.equal(L.courierPayState({ ...d, rider_paid_amount: 2000 }), 'paid');
  assert.equal(L.courierPayState({ ...d, rider_paid_amount: null }), 'unpaid');
  assert.equal(L.courierPayState({ rider_cost: null }), 'none');
  assert.equal(TRANSPORT_VIEWS.find((v) => v.id === 'unpaid').match(d), true);
  assert.equal(TRANSPORT_VIEWS.find((v) => v.id === 'unpaid').match({ ...d, rider_paid_amount: 2000 }), false);
});

test('older rows with rider_paid true and no amount count as fully paid', () => {
  const d = { status: 'delivered', rider_cost: 800, rider_paid: true, rider_paid_amount: null };
  assert.equal(L.courierBalance(d), 0);
  assert.equal(L.courierPayState(d), 'paid');
});

test('booking, payment and delivery are three separate facts', () => {
  const d = { status: 'delivered', booked_at: null, rider_cost: 1000, rider_paid_amount: null };
  assert.equal(L.bookingLabel(d), 'Not booked yet');
  assert.equal(L.bookingLabel({ ...d, booked_at: '2027-01-01T10:00:00Z' }), 'Booking recorded');
  // delivered does not mean paid, and booked does not mean delivered
  assert.equal(L.courierPayState(d), 'unpaid');
  assert.equal(L.statusLabel('awaiting_dispatch'), 'Awaiting dispatch');
});

test('not booked view: only confirmed, open, non-own deliveries', () => {
  const m = TRANSPORT_VIEWS.find((v) => v.id === 'unbooked').match;
  assert.equal(m({ status: 'awaiting_dispatch', method: 'courier', booked_at: null }), true);
  assert.equal(m({ status: 'awaiting_dispatch', method: 'courier', booked_at: 'x' }), false);
  assert.equal(m({ status: 'awaiting_dispatch', method: 'own', booked_at: null }), false);
  assert.equal(m({ status: 'delivered', method: 'courier', booked_at: null }), false);
  assert.equal(m({ status: 'draft', method: 'courier', booked_at: null }), false);
});

test('summary and provider totals use part payments', () => {
  const orders = [{ id: 1, total: 100, status: 'delivered' }];
  const d = { order_id: 1, status: 'delivered', confirmed_at: '2027-01-01T10:00:00Z', delivery_fee: 3000, rider_cost: 2000, rider_paid: false, rider_paid_amount: 500, courier_name: 'GIG',
    past_attempts: [{ courier: 'Dhl', cost: 1000, paid: false, paid_amount: 400 }] };
  const s = L.summarizeDeliveries([d], orders);
  assert.deepEqual([s.rider_cost, s.rider_paid, s.rider_unpaid, s.margin], [2000, 500, 1500, 1000]);
  const p = L.providerTotals([d], orders);
  assert.equal(p.find((x) => x.name === 'GIG').owed, 1500);
  assert.equal(p.find((x) => x.name === 'Dhl').owed, 600);
});

test('payload: booking fields only when filled or already on the row; bad courier link is rejected', () => {
  const blank = L.blankDelivery();
  assert.equal('booking_ref' in L.toPayload(blank), false);
  assert.equal(L.toPayload({ ...blank, booking_ref: ' B-1 ' }).booking_ref, 'B-1');
  assert.equal(L.toPayload(blank, { booking_ref: 'x' }).booking_ref, '');
  const f = { ...blank, recipient_name: 'A', recipient_phone: '08012345678', address: 'x', courier_tracking_url: 'javascript:alert(1)' };
  assert.ok(L.validateDelivery(f).courier_tracking_url);
  assert.equal(Object.keys(L.validateDelivery({ ...f, courier_tracking_url: 'https://gig.example/t/1' })).length, 0);
  assert.equal(L.toForm({ booking_ref: 'B9', driver_phone: '0801' }).driver_phone, '0801');
});
