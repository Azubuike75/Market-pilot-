// Exercises notify-order and paystack-webhook with a mocked network. No real Brevo, Paystack or Supabase calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';

const load = async (p) => import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(new URL(p, import.meta.url), 'utf8'))}`);
const notify = await load('../supabase/functions/notify-order/index.ts');
const hook = await load('../supabase/functions/paystack-webhook/index.ts');

const OID = '123abc45-0000-4000-8000-000000000001';
const REF = 'MP-123ABC';
const env = { SUPABASE_URL: 'https://x.test', SUPABASE_SERVICE_ROLE_KEY: 'svc', BREVO_API_KEY: 'bk', MAIL_FROM: 'shop@x.test', SITE_URL: 'https://site.test/' };
const real = globalThis.fetch;
let calls, order, brevoOk;
const ok = (b, s = 200) => new Response(JSON.stringify(b), { status: s });

function mockNotify() {
  calls = []; brevoOk = true;
  order = { id: OID, customer_name: 'Ngozi <b>', total: 50000, notified_at: null };
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url); calls.push({ u, init });
    if (u.includes('/rest/v1/businesses')) return ok([{ id: 'b1', name: 'Shop', owner_id: 'o1' }]);
    if (u.includes('/rest/v1/orders') && (init.method || 'GET') === 'GET') return ok(order.notified_at ? [] : [order]);
    if (u.includes('/rest/v1/orders') && init.method === 'PATCH') {
      const body = JSON.parse(init.body);
      if (body.notified_at === null) { order.notified_at = null; return ok([order]); }
      if (order.notified_at) return ok([]);
      order.notified_at = body.notified_at; return ok([order]);
    }
    if (u.includes('/auth/v1/admin/users/')) return ok({ email: 'owner@x.test' });
    if (u.includes('order_items')) return ok([{ name: 'Rice', qty: 2 }]);
    if (u.includes('api.brevo.com')) return brevoOk ? ok({ messageId: 'm' }, 201) : ok({}, 500);
    return ok({}, 404);
  };
}
const post = (h, body, headers = {}) => new Request('https://f.test', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
test.afterEach(() => { globalThis.fetch = real; });

test('notify: sends one email, escapes content, never twice', async () => {
  mockNotify();
  const r1 = await (await notify.handle(post(0, { slug: 'my-shop', order_ref: REF }), env)).json();
  assert.equal(r1.sent, true);
  const mail = calls.find((c) => c.u.includes('brevo'));
  const m = JSON.parse(mail.init.body);
  assert.equal(m.to[0].email, 'owner@x.test');
  assert.ok(m.subject.includes('MP-123ABC') && m.subject.includes('50,000'));
  assert.ok(m.htmlContent.includes('Ngozi &lt;b&gt;'));
  assert.equal(mail.init.headers['api-key'], 'bk');
  const r2 = await (await notify.handle(post(0, { slug: 'my-shop', order_ref: REF }), env)).json();
  assert.equal(r2.sent, false);
  assert.equal(calls.filter((c) => c.u.includes('brevo')).length, 1);
});

test('notify: bad input, unknown order, no email setup, email failure releases the claim', async () => {
  mockNotify();
  assert.equal((await notify.handle(post(0, { slug: 'x', order_ref: 'zz' }), env)).status, 400);
  const wrong = await (await notify.handle(post(0, { slug: 'my-shop', order_ref: 'MP-FFFFFF' }), env)).json();
  assert.equal(wrong.sent, false);
  const noMail = await (await notify.handle(post(0, { slug: 'my-shop', order_ref: REF }), { ...env, BREVO_API_KEY: '' })).json();
  assert.equal(noMail.reason, 'email_not_set_up');
  mockNotify(); brevoOk = false;
  const bad = await notify.handle(post(0, { slug: 'my-shop', order_ref: REF }), env);
  assert.equal(bad.status, 502);
  assert.equal(order.notified_at, null);
  assert.equal((await notify.handle(new Request('https://f.test'), env)).status, 405);
});

const sign = (body) => crypto.createHmac('sha512', 'sk_test_abc').update(body).digest('hex');
const REFP = `mp_${'a'.repeat(32)}`;
const henv = { SUPABASE_URL: 'https://x.test', SUPABASE_SERVICE_ROLE_KEY: 'svc', PAYSTACK_SECRET_KEY: 'sk_test_abc' };
function mockHook({ status = 'pending', verify = { status: 'success', amount: 300000, currency: 'NGN' } } = {}) {
  calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url); calls.push({ u, init });
    if (u.includes('billing_payments')) return ok([{ reference: REFP, amount_kobo: 300000, status }]);
    if (u.includes('api.paystack.co')) return ok({ data: verify });
    if (u.includes('rpc/activate_paid')) return ok({ activated: true, plan: 'starter' });
    return ok({}, 404);
  };
}
const evt = JSON.stringify({ event: 'charge.success', data: { reference: REFP } });

test('webhook: rejects bad or missing signature', async () => {
  mockHook();
  assert.equal((await hook.handle(post(0, evt, { 'x-paystack-signature': 'nope' }), henv)).status, 401);
  assert.equal((await hook.handle(post(0, evt), henv)).status, 401);
  assert.equal(calls.length, 0);
});

test('webhook: valid signature verifies with Paystack then activates once', async () => {
  mockHook();
  const res = await hook.handle(post(0, evt, { 'x-paystack-signature': sign(evt) }), henv);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).activated, true);
  assert.ok(calls.some((c) => c.u.includes('transaction/verify')));
  assert.equal(calls.filter((c) => c.u.includes('activate_paid')).length, 1);
  mockHook({ status: 'paid' });
  const again = await (await hook.handle(post(0, evt, { 'x-paystack-signature': sign(evt) }), henv)).json();
  assert.equal(again.already, true);
  assert.equal(calls.filter((c) => c.u.includes('activate_paid')).length, 0);
});

test('webhook: wrong amount, other events and unknown references do not activate', async () => {
  mockHook({ verify: { status: 'success', amount: 100, currency: 'NGN' } });
  await hook.handle(post(0, evt, { 'x-paystack-signature': sign(evt) }), henv);
  assert.equal(calls.filter((c) => c.u.includes('activate_paid')).length, 0);
  mockHook();
  const other = JSON.stringify({ event: 'transfer.success', data: { reference: REFP } });
  await hook.handle(post(0, other, { 'x-paystack-signature': sign(other) }), henv);
  const foreign = JSON.stringify({ event: 'charge.success', data: { reference: 'xyz' } });
  await hook.handle(post(0, foreign, { 'x-paystack-signature': sign(foreign) }), henv);
  assert.equal(calls.length, 0);
});

test('webhook: a featured-advert payment uses the advert tables', async () => {
  const ref = 'pf_' + 'a'.repeat(32);
  const secret = 'sk_test_x';
  const body = JSON.stringify({ event: 'charge.success', data: { reference: ref } });
  const seen = [];
  globalThis.fetch = async (url) => {
    const u = String(url); seen.push(u);
    if (u.includes('/rest/v1/promo_payments')) return ok([{ reference: ref, amount_kobo: 100000, status: 'pending' }]);
    if (u.includes('api.paystack.co')) return ok({ data: { status: 'success', amount: 100000, currency: 'NGN' } });
    if (u.endsWith('/rpc/activate_feature')) return ok({ activated: true });
    return ok({}, 404);
  };
  const sig = crypto.createHmac('sha512', secret).update(body).digest('hex');
  const res = await hook.handle(post(0, body, { 'x-paystack-signature': sig }), { ...env, PAYSTACK_SECRET_KEY: secret });
  assert.equal((await res.json()).activated, true);
  assert.ok(!seen.some((u) => u.includes('billing_payments')));
});
