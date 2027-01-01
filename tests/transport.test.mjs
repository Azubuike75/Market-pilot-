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
