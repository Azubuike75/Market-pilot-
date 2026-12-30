// MarketPilot: emails the shop owner when a customer places an order in their online store.
// Called by the store page right after an order is sent. Public on purpose (customers are not signed in),
// so in the Supabase dashboard set this function's "Verify JWT" to OFF.
// Secrets (Supabase -> Edge Functions -> Secrets):
//   BREVO_API_KEY   your Brevo (brevo.com) API key
//   MAIL_FROM       a sender address you verified in Brevo
//   MAIL_FROM_NAME  optional, default "MarketPilot"
//   SITE_URL        your site, for the link inside the email
// Safety: one email per order (claimed atomically), only for orders made in the last 15 minutes, nothing
// customer-controlled goes into the recipient or subject. If email is not set up, the app still shows the order.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function serverKeys(env) {
  const out = [];
  try {
    for (const k of Object.values(JSON.parse(env.SUPABASE_SECRET_KEYS || '{}'))) if (typeof k === 'string' && k) out.push(k);
  } catch (_e) { /* ignore */ }
  if (env.SUPABASE_SERVICE_ROLE_KEY) out.push(env.SUPABASE_SERVICE_ROLE_KEY);
  return out;
}
const headersFor = (key) => (key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key });
const naira = (n) => `₦${Math.round(Number(n)).toLocaleString('en-NG')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function handle(req, env) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405);
  const keys = serverKeys(env);
  if (!keys.length) return reply({ sent: false, reason: 'not_configured' });

  const body = await req.json().catch(() => ({}));
  const slug = String(body.slug || '').toLowerCase();
  const ref = String(body.order_ref || '').toUpperCase();
  if (!/^[a-z0-9][a-z0-9-]{2,29}$/.test(slug) || !/^MP-[A-F0-9]{6}$/.test(ref)) return reply({ error: 'Bad request.' }, 400);

  let auth;
  let bizRes;
  for (const k of keys) {
    auth = headersFor(k);
    bizRes = await fetch(`${env.SUPABASE_URL}/rest/v1/businesses?store_slug=eq.${slug}&store_enabled=eq.true&select=id,name,owner_id`, { headers: auth });
    if (bizRes.ok) break;
  }
  if (!bizRes.ok) return reply({ sent: false, reason: 'db' }, 502);
  const biz = (await bizRes.json().catch(() => []))[0];
  if (!biz) return reply({ sent: false, reason: 'no_store' });

  const since = new Date(Date.now() - 15 * 60000).toISOString();
  const found = await (await fetch(
    `${env.SUPABASE_URL}/rest/v1/orders?business_id=eq.${biz.id}&source=eq.store&notified_at=is.null&created_at=gte.${since}&select=id,customer_name,total`,
    { headers: auth })).json().catch(() => []);
  const match = Array.isArray(found) ? found.find((o) => `MP-${o.id.replaceAll('-', '').slice(0, 6).toUpperCase()}` === ref) : null;
  if (!match) return reply({ sent: false, reason: 'not_found_or_done' });

  // Claim it first so a repeated call can never send a second email.
  const claim = await fetch(`${env.SUPABASE_URL}/rest/v1/orders?id=eq.${match.id}&notified_at=is.null`, {
    method: 'PATCH',
    headers: { ...auth, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({ notified_at: new Date().toISOString() }),
  });
  const claimed = await claim.json().catch(() => []);
  if (!claim.ok || !Array.isArray(claimed) || !claimed.length) return reply({ sent: false, reason: 'already' });

  if (!env.BREVO_API_KEY || !env.MAIL_FROM) return reply({ sent: false, reason: 'email_not_set_up' });

  const owner = await (await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users/${biz.owner_id}`, { headers: auth })).json().catch(() => ({}));
  if (!owner?.email) return reply({ sent: false, reason: 'no_owner_email' });

  const items = await (await fetch(`${env.SUPABASE_URL}/rest/v1/order_items?order_id=eq.${match.id}&select=name,qty`, { headers: auth })).json().catch(() => []);
  const lines = (Array.isArray(items) ? items : []).map((i) => `${i.qty} x ${i.name}`);
  const link = `${String(env.SITE_URL || '').replace(/\/+$/, '')}/app/orders`;
  const text = `New online store order ${ref}\n\nCustomer: ${match.customer_name}\nTotal: ${naira(match.total)}\n${lines.join('\n')}\n\nThey were told to pay you by bank transfer. Open your orders: ${link}`;
  const html = `<p><strong>New online store order ${esc(ref)}</strong></p><p>Customer: ${esc(match.customer_name)}<br>Total: ${esc(naira(match.total))}</p><p>${lines.map(esc).join('<br>')}</p><p>They were told to pay you by bank transfer.</p><p><a href="${esc(link)}">Open your orders</a></p>`;

  const sent = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: env.MAIL_FROM_NAME || 'MarketPilot', email: env.MAIL_FROM },
      to: [{ email: owner.email }],
      subject: `New order ${ref} · ${naira(match.total)}`,
      textContent: text,
      htmlContent: html,
    }),
  });
  if (!sent.ok) {
    // Let a later call try again.
    await fetch(`${env.SUPABASE_URL}/rest/v1/orders?id=eq.${match.id}`, {
      method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ notified_at: null }),
    });
    return reply({ sent: false, reason: 'email_failed' }, 502);
  }
  return reply({ sent: true });
}

if (typeof Deno !== 'undefined') {
  Deno.serve((req) => handle(req, Deno.env.toObject()));
}
