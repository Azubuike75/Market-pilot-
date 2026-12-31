// MarketPilot: Paystack webhook. Activates a paid plan even if the customer closes the page after paying.
// Setup: deploy this as a function named paystack-webhook with "Verify JWT" OFF (Paystack cannot send a login).
// Then in Paystack -> Settings -> API Keys & Webhooks, set the Webhook URL to
//   https://<your-project-ref>.supabase.co/functions/v1/paystack-webhook
// Secret used: PAYSTACK_SECRET_KEY (the same one paystack-billing uses). Nothing new to create.
// Safety: the signature must match, and the payment is checked again with Paystack (status, amount, NGN) before activating.

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function serverKeys(env) {
  const out = [];
  try {
    for (const k of Object.values(JSON.parse(env.SUPABASE_SECRET_KEYS || '{}'))) if (typeof k === 'string' && k) out.push(k);
  } catch (_e) { /* ignore */ }
  if (env.SUPABASE_SERVICE_ROLE_KEY) out.push(env.SUPABASE_SERVICE_ROLE_KEY);
  return out;
}
const headersFor = (key) => (key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key });

async function hmacSha512Hex(secret, text) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function handle(req, env) {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const secret = env.PAYSTACK_SECRET_KEY;
  const keys = serverKeys(env);
  if (!secret || !keys.length) return json({ error: 'Not set up.' }, 503);

  const raw = await req.text();
  const expected = await hmacSha512Hex(secret, raw);
  if (!sameText(expected, String(req.headers.get('x-paystack-signature') || '').toLowerCase())) return json({ error: 'Bad signature.' }, 401);

  let event;
  try { event = JSON.parse(raw); } catch (_e) { return json({ ok: true, ignored: 'not json' }); }
  const ref = String(event?.data?.reference || '');
  if (event?.event !== 'charge.success' || !/^(mp|pf)_[a-f0-9]{32}$/.test(ref)) return json({ ok: true, ignored: true });

  // pf_ references are featured adverts, mp_ are plans.
  const feature = ref.startsWith('pf_');
  const table = feature ? 'promo_payments' : 'billing_payments';
  let auth;
  let rowRes;
  for (const k of keys) {
    auth = headersFor(k);
    rowRes = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?reference=eq.${ref}&select=reference,amount_kobo,status`, { headers: auth });
    if (rowRes.ok) break;
  }
  if (!rowRes.ok) return json({ error: 'db' }, 500); // Paystack will retry
  const row = (await rowRes.json().catch(() => []))[0];
  if (!row) return json({ ok: true, ignored: 'unknown reference' });
  if (row.status === 'paid') return json({ ok: true, already: true });

  const ver = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`, { headers: { Authorization: `Bearer ${secret}` } });
  const out = await ver.json().catch(() => ({}));
  const t = out?.data;
  if (!ver.ok || t?.status !== 'success' || t.amount !== Number(row.amount_kobo) || t.currency !== 'NGN') {
    return json({ ok: true, ignored: 'not confirmed' });
  }
  const act = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${feature ? 'activate_feature' : 'activate_paid'}`, {
    method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_reference: ref }),
  });
  if (!act.ok) return json({ error: 'activate failed' }, 500); // Paystack will retry
  return json({ ok: true, activated: Boolean((await act.json().catch(() => ({})))?.activated) });
}

if (typeof Deno !== 'undefined') {
  Deno.serve((req) => handle(req, Deno.env.toObject()));
}
