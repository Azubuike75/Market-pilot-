// MarketPilot billing: Supabase Edge Function (Deno). Pay once per month with Paystack.
// Secrets (Supabase -> Edge Functions -> Secrets):
//   PAYSTACK_SECRET_KEY   sk_test_... while testing, sk_live_... later. Never put it anywhere else.
//   SITE_URL              your site, for example https://market-pilot.myth-e07.workers.dev
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SECRET_KEYS (or the older SUPABASE_SERVICE_ROLE_KEY) are provided by Supabase automatically.
// Prices are decided here, never by the browser. Keep them equal to src/data/content.js.

const PRICES = { starter: 3000, business: 7500, professional: 15000, enterprise: 25000 };

const FEATURE_PRICE = 1000; // featured advert, 7 days

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// The new publishable key if Supabase provides it, otherwise the old anon key.
function publicKey(env) {
  try {
    const k = JSON.parse(env.SUPABASE_PUBLISHABLE_KEYS || '{}').default;
    if (k) return k;
  } catch (_e) { /* ignore */ }
  return env.SUPABASE_ANON_KEY;
}

function serverKeys(env) {
  const out = [];
  try {
    for (const k of Object.values(JSON.parse(env.SUPABASE_SECRET_KEYS || '{}'))) if (typeof k === 'string' && k) out.push(k);
  } catch (_e) { /* ignore */ }
  if (env.SUPABASE_SERVICE_ROLE_KEY) out.push(env.SUPABASE_SERVICE_ROLE_KEY);
  return out;
}
const headersFor = (key) => (key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key });

export async function handle(req, env) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405);
  const keys = serverKeys(env);
  if (!env.PAYSTACK_SECRET_KEY || !env.SITE_URL || !keys.length) {
    return reply({ error: 'Billing is not set up yet.' }, 503);
  }
  const mode = env.PAYSTACK_SECRET_KEY.startsWith('sk_live') ? 'live' : 'test';

  const who = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: publicKey(env), Authorization: req.headers.get('Authorization') || '' },
  });
  if (!who.ok) return reply({ error: 'Please log in again.' }, 401);
  const user = await who.json();

  let auth;
  let bizRes;
  let why = '';
  for (const k of keys) {
    auth = headersFor(k);
    bizRes = await fetch(`${env.SUPABASE_URL}/rest/v1/businesses?owner_id=eq.${encodeURIComponent(user.id)}&select=id`, { headers: auth });
    if (bizRes.ok) break;
    why = `${bizRes.status} ${(await (bizRes.text ? bizRes.text() : Promise.resolve('')).catch(() => '')).slice(0, 150)}`;
  }
  if (!bizRes.ok) return reply({ error: `Billing could not read your account (${why}).` }, 502);
  const db = (path, init = {}) =>
    fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
      ...init,
      headers: { ...auth, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) },
    });
  const paystack = (path, init = {}) =>
    fetch(`https://api.paystack.co${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' },
    });

  const biz = await bizRes.json().catch(() => null);
  const businessId = biz?.[0]?.id;
  if (!businessId) return reply({ error: 'No business found for this account.' }, 404);

  const body = await req.json().catch(() => ({}));

  if (body.action === 'checkout') {
    const price = PRICES[body.plan];
    if (!price) return reply({ error: 'Choose a plan.' }, 400);
    const since = new Date(Date.now() - 86400000).toISOString();
    const open = await (await db(`billing_payments?business_id=eq.${businessId}&status=eq.pending&created_at=gte.${since}&select=id`)).json();
    if (Array.isArray(open) && open.length >= 10) return reply({ error: 'Too many unfinished payments. Try again tomorrow.' }, 429);

    const reference = `mp_${crypto.randomUUID().replaceAll('-', '')}`;
    const saved = await db('billing_payments', {
      method: 'POST',
      body: JSON.stringify({ business_id: businessId, reference, plan: body.plan, amount_kobo: price * 100 }),
    });
    if (!saved.ok) return reply({ error: 'Could not start the payment.' }, 502);

    const init = await paystack('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email: user.email,
        amount: price * 100,
        currency: 'NGN',
        reference,
        callback_url: `${env.SITE_URL.replace(/\/+$/, '')}/app/billing`,
        metadata: { business_id: businessId, plan: body.plan },
      }),
    });
    const out = await init.json().catch(() => ({}));
    if (!init.ok || !out?.data?.authorization_url) return reply({ error: 'Paystack could not start the payment.' }, 502);
    return reply({ url: out.data.authorization_url, reference, mode });
  }

  if (body.action === 'verify') {
    const since = new Date(Date.now() - 3 * 86400000).toISOString();
    const rows = await (await db(`billing_payments?business_id=eq.${businessId}&status=eq.pending&created_at=gte.${since}&select=reference,amount_kobo`)).json();
    const list = Array.isArray(rows) ? [...rows] : [];
    const ref = String(body.reference || '');
    if (/^mp_[a-f0-9]{32}$/.test(ref) && !list.some((r) => r.reference === ref)) {
      const one = await (await db(`billing_payments?business_id=eq.${businessId}&reference=eq.${ref}&select=reference,amount_kobo`)).json();
      if (Array.isArray(one) && one[0]) list.push(one[0]);
    }
    const activated = [];
    for (const row of list.slice(0, 10)) {
      const res = await paystack(`/transaction/verify/${encodeURIComponent(row.reference)}`);
      const out = await res.json().catch(() => ({}));
      const t = out?.data;
      if (res.ok && t?.status === 'success' && t.amount === Number(row.amount_kobo) && t.currency === 'NGN') {
        const act = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/activate_paid`, {
          method: 'POST',
          headers: { ...auth, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_reference: row.reference }),
        });
        const done = await act.json().catch(() => ({}));
        if (done?.activated) activated.push(done.plan);
      } else if (res.ok && t?.status === 'failed') {
        await db(`billing_payments?reference=eq.${row.reference}`, { method: 'PATCH', body: JSON.stringify({ status: 'failed' }) });
      }
    }
    return reply({ mode, checked: list.length, activated });
  }

  // Featured adverts. The price is decided here, never by the browser.
  const activateFeature = async (reference) => {
    const act = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/activate_feature`, {
      method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_reference: reference }),
    });
    return (await act.json().catch(() => ({})))?.activated === true;
  };

  if (body.action === 'feature_checkout') {
    const id = String(body.promo || '');
    if (!/^[0-9a-f-]{36}$/.test(id)) return reply({ error: 'Choose an advert.' }, 400);
    const ad = await (await db(`promos?id=eq.${id}&business_id=eq.${businessId}&status=eq.approved&expires_at=gt.${new Date().toISOString()}&select=id`)).json();
    if (!Array.isArray(ad) || !ad.length) return reply({ error: 'Only your live, approved adverts can be featured.' }, 400);
    const since = new Date(Date.now() - 86400000).toISOString();
    const open = await (await db(`promo_payments?business_id=eq.${businessId}&status=eq.pending&created_at=gte.${since}&select=id`)).json();
    if (Array.isArray(open) && open.length >= 10) return reply({ error: 'Too many unfinished payments. Try again tomorrow.' }, 429);
    const reference = `pf_${crypto.randomUUID().replaceAll('-', '')}`;
    const saved = await db('promo_payments', {
      method: 'POST',
      body: JSON.stringify({ business_id: businessId, promo_id: id, reference, amount_kobo: FEATURE_PRICE * 100 }),
    });
    if (!saved.ok) return reply({ error: 'Could not start the payment.' }, 502);
    const init = await paystack('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email: user.email, amount: FEATURE_PRICE * 100, currency: 'NGN', reference,
        callback_url: `${env.SITE_URL.replace(/\/+$/, '')}/app/promos`,
        metadata: { business_id: businessId, promo_id: id },
      }),
    });
    const out = await init.json().catch(() => ({}));
    if (!init.ok || !out?.data?.authorization_url) return reply({ error: 'Paystack could not start the payment.' }, 502);
    return reply({ url: out.data.authorization_url, reference, mode });
  }

  if (body.action === 'feature_verify') {
    const since = new Date(Date.now() - 3 * 86400000).toISOString();
    const rows = await (await db(`promo_payments?business_id=eq.${businessId}&status=eq.pending&created_at=gte.${since}&select=reference,amount_kobo`)).json();
    let activated = 0;
    for (const row of (Array.isArray(rows) ? rows : []).slice(0, 10)) {
      const res = await paystack(`/transaction/verify/${encodeURIComponent(row.reference)}`);
      const t = (await res.json().catch(() => ({})))?.data;
      if (res.ok && t?.status === 'success' && t.amount === Number(row.amount_kobo) && t.currency === 'NGN' && await activateFeature(row.reference)) activated += 1;
    }
    return reply({ mode, activated });
  }

  return reply({ error: 'Unknown action.' }, 400);
}

if (typeof Deno !== 'undefined') {
  Deno.serve((req) => handle(req, Deno.env.toObject()));
}
