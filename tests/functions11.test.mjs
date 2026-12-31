// notify-order: tracking email to the buyer and report email to the platform owner. Mocked network only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const load = async (p) => import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(new URL(p, import.meta.url), 'utf8'))}`);
const notify = await load('../supabase/functions/notify-order/index.ts');

const OID = '123abc45-0000-4000-8000-000000000001';
const RID = '99999999-0000-4000-8000-000000000002';
const env = { SUPABASE_URL: 'https://x.test', SUPABASE_SERVICE_ROLE_KEY: 'svc', BREVO_API_KEY: 'bk', MAIL_FROM: 'shop@x.test', SITE_URL: 'https://site.test/' };
const real = globalThis.fetch;
let calls, order, report, brevoOk, delivery;
const ok = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
const post = (body) => new Request('https://f.test', { method: 'POST', body: JSON.stringify(body) });

function mock() {
  calls = []; brevoOk = true;
  order = { id: OID, business_id: 'b1', customer_email: 'buyer@x.test', tracking_notified_at: null };
  delivery = { tracking_token: 'tok1234567890abcdef', waybill_no: 'WB-1' };
  report = { id: RID, business_id: 'b1', reason: 'scam', message: 'Took my money <script>', contact: '0803', order_ref: 'MP-1', notified_at: null, created_at: new Date().toISOString() };
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url); calls.push({ u, init });
    const method = init.method || 'GET';
    if (u.includes('/rest/v1/businesses')) return ok([{ id: 'b1', name: 'Shop & Co', store_slug: 'shop' }]);
    if (u.includes('/rest/v1/deliveries')) return ok(delivery ? [delivery] : []);
    if (u.includes('/rest/v1/orders') && method === 'GET') return ok([order]);
    if (u.includes('/rest/v1/orders') && method === 'PATCH') {
      const b = JSON.parse(init.body);
      if (b.tracking_notified_at === null) { order.tracking_notified_at = null; return ok([order]); }
      if (order.tracking_notified_at) return ok([]);
      order.tracking_notified_at = b.tracking_notified_at; return ok([order]);
    }
    if (u.includes('/rest/v1/shop_reports') && method === 'GET') return ok([report]);
    if (u.includes('/rest/v1/shop_reports') && method === 'PATCH') {
      const b = JSON.parse(init.body);
      if (b.notified_at === null) { report.notified_at = null; return ok([report]); }
      if (report.notified_at) return ok([]);
      report.notified_at = b.notified_at; return ok([report]);
    }
    if (u.includes('api.brevo.com')) return brevoOk ? ok({}, 201) : ok({}, 500);
    return ok({}, 404);
  };
}
test.afterEach(() => { globalThis.fetch = real; });
const mails = () => calls.filter((c) => c.u.includes('brevo')).map((c) => JSON.parse(c.init.body));

test('tracking: emails the buyer the link once', async () => {
  mock();
  const r1 = await (await notify.handle(post({ type: 'tracking', order_id: OID }), env)).json();
  assert.equal(r1.sent, true);
  const [m] = mails();
  assert.equal(m.to[0].email, 'buyer@x.test');
  assert.ok(m.htmlContent.includes('https://site.test/track?code=tok1234567890abcdef'));
  assert.ok(m.htmlContent.includes('Shop &amp; Co'));
  assert.ok(m.subject.startsWith('Track your order MP-123ABC'));
  const r2 = await (await notify.handle(post({ type: 'tracking', order_id: OID }), env)).json();
  assert.equal(r2.sent, false);
  assert.equal(mails().length, 1);
});

test('tracking: no email on the order, no waybill, bad id, no email setup, email failure', async () => {
  mock(); order.customer_email = null;
  assert.equal((await (await notify.handle(post({ type: 'tracking', order_id: OID }), env)).json()).sent, false);
  assert.equal(mails().length, 0);
  mock(); delivery = null;
  assert.equal((await (await notify.handle(post({ type: 'tracking', order_id: OID }), env)).json()).reason, 'no_waybill');
  mock();
  assert.equal((await notify.handle(post({ type: 'tracking', order_id: 'nope' }), env)).status, 400);
  mock();
  assert.equal((await (await notify.handle(post({ type: 'tracking', order_id: OID }), { ...env, BREVO_API_KEY: '' })).json()).reason, 'email_not_set_up');
  assert.equal(order.tracking_notified_at, null, 'not claimed when email is not set up');
  mock(); brevoOk = false;
  assert.equal((await notify.handle(post({ type: 'tracking', order_id: OID }), env)).status, 502);
  assert.equal(order.tracking_notified_at, null, 'claim released after a failed send');
});

test('report: emails the owner once, escapes content, honours ADMIN_EMAIL', async () => {
  mock();
  const r1 = await (await notify.handle(post({ type: 'report', report_id: RID }), { ...env, ADMIN_EMAIL: 'me@x.test' })).json();
  assert.equal(r1.sent, true);
  const [m] = mails();
  assert.equal(m.to[0].email, 'me@x.test');
  assert.ok(m.htmlContent.includes('&lt;script>') || m.htmlContent.includes('&lt;script&gt;'));
  assert.ok(!m.htmlContent.includes('<script>'));
  assert.equal(m.subject, 'Shop report: Looks like a scam');
  assert.equal((await (await notify.handle(post({ type: 'report', report_id: RID }), env)).json()).sent, false);
  assert.equal(mails().length, 1);
});

test('report: old reports and bad ids are ignored, falls back to MAIL_FROM', async () => {
  mock(); report.created_at = new Date(Date.now() - 3600000).toISOString();
  assert.equal((await (await notify.handle(post({ type: 'report', report_id: RID }), env)).json()).sent, false);
  mock();
  assert.equal((await notify.handle(post({ type: 'report', report_id: 'x' }), env)).status, 400);
  mock();
  await notify.handle(post({ type: 'report', report_id: RID }), env);
  assert.equal(mails()[0].to[0].email, 'shop@x.test');
});
