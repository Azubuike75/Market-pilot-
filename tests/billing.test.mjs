// Exercises the paystack-billing Edge Function with a mocked network. No real Paystack or Supabase calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describeBilling, usage, daysLeft, buttonLabel } from '../src/lib/billing.js';

const source = fs.readFileSync(new URL('../supabase/functions/paystack-billing/index.ts', import.meta.url), 'utf8');
const { handle } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
const env = { SUPABASE_URL: 'https://x.test', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc', PAYSTACK_SECRET_KEY: 'sk_test_abc', SITE_URL: 'https://site.test/' };

let calls, rows, paystackVerify, initOk;
function reset() {
  calls = [];
  rows = [];
  paystackVerify = { status: 'success', amount: 750000, currency: 'NGN' };
  initOk = true;
  globalThis.fetch = async (url, init = {}) => {
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init.method || 'GET', body, headers: init.headers });
    const json = (b, ok = true) => ({ ok, json: async () => b });
    if (url.endsWith('/auth/v1/user')) return init.headers.Authorization === 'Bearer good' ? json({ id: 'u1', email: 'a@b.test' }) : json({}, false);
    if (url.includes('/rest/v1/businesses')) return json([{ id: 'biz1' }]);
    if (url.includes('/rest/v1/rpc/activate_paid')) {
      const r = rows.find((x) => x.reference === body.p_reference);
      if (!r || r.status === 'paid') return json({ activated: false });
      r.status = 'paid';
      return json({ activated: true, plan: r.plan });
    }
    if (url.includes('/rest/v1/billing_payments') && init.method === 'POST') { rows.push({ ...body, status: 'pending' }); return json([body]); }
    if (url.includes('/rest/v1/billing_payments') && init.method === 'PATCH') { rows.find((x) => url.endsWith(x.reference)).status = 'failed'; return json([]); }
    if (url.includes('/rest/v1/billing_payments')) {
      const ref = /reference=eq\.(\w+)/.exec(url)?.[1];
      return json(rows.filter((r) => (ref ? r.reference === ref : r.status === 'pending')));
    }
    if (url.endsWith('/transaction/initialize')) return initOk ? json({ status: true, data: { authorization_url: 'https://checkout.paystack.test/abc' } }) : json({}, false);
    if (url.includes('/transaction/verify/')) return json({ data: paystackVerify });
    throw new Error('unexpected ' + url);
  };
}
const call = async (body, e = env, auth = 'Bearer good') => {
  const res = await handle(new Request('https://x.test', { method: 'POST', headers: { Authorization: auth }, body: JSON.stringify(body) }), e);
  return [res.status, await res.json()];
};

test('needs setup and a logged-in user', async () => {
  reset();
  assert.equal((await call({ action: 'checkout', plan: 'business' }, { ...env, PAYSTACK_SECRET_KEY: '' }))[0], 503);
  assert.equal((await call({ action: 'checkout', plan: 'business' }, env, 'Bearer bad'))[0], 401);
  assert.equal((await call({ action: 'nope' }))[0], 400);
});

test('checkout uses the server price, never one from the browser', async () => {
  reset();
  const [status, out] = await call({ action: 'checkout', plan: 'business', amount: 1, price: 1 });
  assert.equal(status, 200);
  assert.equal(out.mode, 'test');
  assert.match(out.reference, /^mp_[a-f0-9]{32}$/);
  assert.equal(rows[0].amount_kobo, 750000);
  const init = calls.find((c) => c.url.endsWith('/transaction/initialize')).body;
  assert.deepEqual([init.amount, init.currency, init.email, init.callback_url], [750000, 'NGN', 'a@b.test', 'https://site.test/app/billing']);
  assert.equal((await call({ action: 'checkout', plan: 'free' }))[0], 400);
  assert.equal((await call({ action: 'checkout', plan: 'platinum' }))[0], 400);
});

test('paystack failure to start is reported', async () => {
  reset();
  initOk = false;
  assert.equal((await call({ action: 'checkout', plan: 'starter' }))[0], 502);
});

test('verify activates a paid payment once', async () => {
  reset();
  const [, c] = await call({ action: 'checkout', plan: 'business' });
  const [, first] = await call({ action: 'verify', reference: c.reference });
  assert.deepEqual(first.activated, ['business']);
  const [, second] = await call({ action: 'verify', reference: c.reference });
  assert.deepEqual(second.activated, []);
});

test('verify refuses a wrong amount, an unpaid payment and an unknown reference', async () => {
  reset();
  const [, c] = await call({ action: 'checkout', plan: 'business' });
  paystackVerify = { status: 'success', amount: 1000, currency: 'NGN' };
  assert.deepEqual((await call({ action: 'verify', reference: c.reference }))[1].activated, []);
  paystackVerify = { status: 'abandoned', amount: 750000, currency: 'NGN' };
  assert.deepEqual((await call({ action: 'verify' }))[1].activated, []);
  assert.equal(rows[0].status, 'pending');
  paystackVerify = { status: 'failed', amount: 750000, currency: 'NGN' };
  await call({ action: 'verify' });
  assert.equal(rows[0].status, 'failed');
  paystackVerify = { status: 'success', amount: 750000, currency: 'USD' };
  rows[0].status = 'pending';
  assert.deepEqual((await call({ action: 'verify' }))[1].activated, []);
  const before = calls.length;
  await call({ action: 'verify', reference: 'mp_' + 'f'.repeat(32) });
  assert.ok(!calls.slice(before).some((c) => c.url.includes('/transaction/verify/mp_ffff')));
});

test('verify with no reference finds pending payments (browser closed too early)', async () => {
  reset();
  await call({ action: 'checkout', plan: 'starter' });
  paystackVerify = { status: 'success', amount: 300000, currency: 'NGN' };
  assert.deepEqual((await call({ action: 'verify' }))[1].activated, ['starter']);
});

test('uses the new secret key without a Bearer header, and reports a refused key', async () => {
  reset();
  const e = { ...env, SUPABASE_SERVICE_ROLE_KEY: '', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_xyz"}' };
  assert.equal((await call({ action: 'checkout', plan: 'starter' }, e))[0], 200);
  const rest = calls.find((c) => c.url.includes('/rest/v1/businesses'));
  assert.equal(rest.headers.apikey, 'sb_secret_xyz');
  assert.equal(rest.headers.Authorization, undefined);
  reset();
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => (url.includes('/rest/v1/businesses') ? { ok: false, json: async () => ({ message: 'Invalid API key' }) } : real(url, init));
  const [status, out] = await call({ action: 'checkout', plan: 'starter' });
  assert.equal(status, 502);
  assert.match(out.error, /could not read your account/);
});

test('plan helpers', () => {
  assert.equal(usage(25, 25).full, true);
  assert.equal(usage(21, 25).near, true);
  assert.equal(usage(5, null).unlimited, true);
  assert.equal(daysLeft('2026-01-31T12:00:00Z', new Date('2026-01-30T13:00:00Z')), 1);
  assert.equal(daysLeft('2026-02-01T05:00:00Z', new Date('2026-01-02T01:00:00Z')), 30);
  assert.equal(daysLeft('2026-01-27T08:00:00Z', new Date('2026-12-28T09:06:00Z') && new Date('2026-12-28T09:06:00Z')) >= 0, true);
  assert.equal(daysLeft('2027-01-27T08:00:00Z', new Date('2026-12-28T09:06:00Z')), 30);
  assert.equal(daysLeft('2026-01-01T00:00:00Z', new Date('2026-01-30T13:00:00Z')), 0);
  const v = describeBilling({ plan: 'free', limits: { products: 25, orders: 50 }, products_used: 10, orders_used: 50, pending: 0 });
  assert.equal(v.paid, false);
  assert.equal(v.orders.full, true);
  assert.equal(buttonLabel('starter', 'starter', 3000), 'Renew for 30 days (₦3,000)');
  assert.equal(buttonLabel('free', 'business', 7500), 'Pay ₦7,500 for 30 days');
});

test('falls back to the next key when the first is refused', async () => {
  reset();
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) =>
    url.includes('/rest/v1/businesses') && init.headers.apikey === 'sb_secret_bad'
      ? { ok: false, status: 401, text: async () => '{"message":"Invalid API key"}' }
      : real(url, init);
  const e = { ...env, SUPABASE_SECRET_KEYS: '{"default":"sb_secret_bad"}', SUPABASE_SERVICE_ROLE_KEY: 'eyJgood' };
  assert.equal((await call({ action: 'checkout', plan: 'starter' }, e))[0], 200);
  globalThis.fetch = async (url, init) => (url.includes('/rest/v1/businesses') ? { ok: false, status: 401, text: async () => 'Invalid API key' } : real(url, init));
  const [status, out] = await call({ action: 'checkout', plan: 'starter' }, e);
  assert.equal(status, 502);
  assert.match(out.error, /401 Invalid API key/);
});

test('enterprise plan is priced on the server at 25,000', async () => {
  reset();
  const [status] = await call({ action: 'checkout', plan: 'enterprise' });
  assert.equal(status, 200);
  assert.equal(rows[0].amount_kobo, 2500000);
  assert.equal(rows[0].plan, 'enterprise');
});

test('featured advert: server price, own live advert only, activates when Paystack confirms', async () => {
  reset();
  const base = globalThis.fetch;
  const ads = []; let live = true; let amount = 100000; let activations = 0;
  globalThis.fetch = async (url, init = {}) => {
    const json = (b) => ({ ok: true, json: async () => b });
    if (url.includes('/rest/v1/promos?')) return json(live ? [{ id: 'x' }] : []);
    if (url.includes('/rest/v1/promo_payments') && init.method === 'POST') { ads.push(JSON.parse(init.body)); return json([]); }
    if (url.includes('/rest/v1/promo_payments')) return json(ads);
    if (url.includes('/rpc/activate_feature')) { activations += 1; return json({ activated: true }); }
    if (url.includes('/transaction/verify/pf_')) return json({ data: { status: 'success', amount, currency: 'NGN' } });
    return base(url, init);
  };
  const promo = '11111111-1111-1111-1111-111111111111';
  const [status, out] = await call({ action: 'feature_checkout', promo, amount: 1 });
  assert.equal(status, 200);
  assert.match(out.reference, /^pf_[a-f0-9]{32}$/);
  assert.equal(ads[0].amount_kobo, 100000);
  amount = 100;
  assert.equal((await call({ action: 'feature_verify' }))[1].activated, 0);
  amount = 100000;
  assert.equal((await call({ action: 'feature_verify' }))[1].activated, 1);
  assert.equal(activations, 1);
  live = false;
  assert.equal((await call({ action: 'feature_checkout', promo }))[0], 400);
});
