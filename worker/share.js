// One Cloudflare Worker: WhatsApp previews (/s/<store>) and CAPTCHA-checked store orders (POST /order).
// Settings: SITE_URL, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY (secret), TURNSTILE_SECRET (secret).
// Optional: SHIPBUBBLE_KEY, TERMINAL_KEY, QUOTE_DAILY_LIMIT (per seller, default 20), QUOTE_GLOBAL_LIMIT (all sellers, default 300).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const rpc = (env, key, name, body) =>
  fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    // New sb_ keys go in apikey only. Old eyJ keys also need the Authorization header.
    headers: { apikey: key, ...(key.startsWith('eyJ') && { authorization: `Bearer ${key}` }), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

// Price quotes only: nothing here books or charges. A test or live key is the only difference.
async function call(url, key, body) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const out = await res.json().catch(() => null);
  if (!res.ok || !out?.data) throw new Error(out?.message || `Request failed (${res.status})`);
  return out.data;
}

async function shipbubble(key, q, email) {
  const api = 'https://api.shipbubble.com/v1/shipping';
  const code = async (p) =>
    (await call(`${api}/address/validate`, key, { name: p.name, email, phone: p.phone, address: `${p.address}, ${p.city}, ${p.state}, Nigeria` })).address_code;
  const [from, to, categories] = await Promise.all([code(q.from), code(q.to), call(`${api}/labels/categories`, key)]);
  const category = categories.find((c) => /light|other|general/i.test(c.category)) || categories[0];
  const data = await call(`${api}/fetch_rates`, key, {
    sender_address_code: from,
    reciever_address_code: to,
    pickup_date: new Date(Date.now() + 25 * 3600000).toISOString().slice(0, 10), // tomorrow in Nigeria
    category_id: category.category_id,
    package_items: [{ name: 'Parcel', description: 'Goods', unit_weight: String(q.weight), unit_amount: String(q.value), quantity: '1' }],
    package_dimension: { length: 20, width: 20, height: 10 },
  });
  return data.couriers.map((c) => ({ provider: 'Shipbubble', courier: c.courier_name, price: c.total, time: c.delivery_eta, dropoff: c.service_type === 'dropoff' }));
}

async function terminal(key, q) {
  const api = key.startsWith('sk_live_') ? 'https://api.terminal.africa/v1' : 'https://sandbox.terminal.africa/v1';
  const place = (p) => ({ city: p.city, state: p.state.startsWith('FCT') ? 'Abuja' : p.state, country: 'NG' });
  const data = await call(`${api}/rates/shipment/quotes`, key, {
    pickup_address: place(q.from),
    delivery_address: place(q.to),
    parcel: { description: 'Goods', weight_unit: 'kg', items: [{ name: 'Parcel', description: 'Goods', quantity: 1, value: q.value, weight: q.weight }] },
    currency: 'NGN',
  });
  return data.map((c) => ({ provider: 'Terminal', courier: c.carrier_name, price: c.amount, time: c.delivery_time, dropoff: Boolean(c.dropoff_required) }));
}

async function quotes(request, env, json) {
  const token = request.headers.get('authorization') || '';
  const who = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_ANON_KEY, authorization: token } });
  if (!token || !who.ok) return json({ message: 'Log in again to get prices.' }, 401);
  const { email, id: userId } = await who.json();
  const body = await request.json().catch(() => null);
  const full = (p) => p && ['name', 'phone', 'address', 'city', 'state'].every((k) => typeof p[k] === 'string' && p[k].trim() && p[k].length <= 200);
  const weight = Number(body?.weight);
  if (!body || !full(body.from) || !(weight > 0 && weight <= 100) || typeof body.delivery_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.delivery_id)) {
    return json({ message: 'Fill in your pickup address and a weight up to 100kg.' }, 400);
  }
  // The destination and declared value come from the seller's own delivery and order, read with THEIR login.
  // Row Level Security returns nothing for a delivery that is not theirs, so nobody can quote for someone else's business.
  const asUser = { apikey: env.SUPABASE_ANON_KEY, authorization: token };
  const mine = await fetch(`${env.SUPABASE_URL}/rest/v1/deliveries?id=eq.${body.delivery_id}&select=recipient_name,recipient_phone,address,city,state,order_id`, { headers: asUser }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const d = mine[0];
  if (!d) return json({ message: 'That delivery was not found in your business.' }, 403);
  const ord = await fetch(`${env.SUPABASE_URL}/rest/v1/orders?id=eq.${d.order_id}&select=total`, { headers: asUser }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const q = {
    from: body.from,
    to: { name: d.recipient_name, phone: d.recipient_phone, address: d.address, city: d.city, state: d.state },
    weight,
    value: Number(ord[0]?.total) > 0 ? Number(ord[0].total) : 1000,
  };
  if (!full(q.to)) return json({ message: 'Add the customer’s name, phone, address, city and state to the delivery first.' }, 400);

  const providers = [
    ['Shipbubble', env.SHIPBUBBLE_KEY, shipbubble],
    ['Terminal', env.TERMINAL_KEY, terminal],
  ].filter(([, key]) => key);
  if (!providers.length) return json({ message: 'No courier is connected yet.' }, 503);

  // Same route asked again within 30 minutes: answer from the cache. Free, and not counted against the seller.
  // Everything that can change a price is in the key: full addresses, exact weight and exact declared value.
  const norm = (p) => `${p.address}|${p.city}|${p.state}`.toLowerCase().replace(/\s+/g, ' ').trim();
  const keyText = `${norm(q.from)}>${norm(q.to)}|${q.weight}|${q.value}|${providers.map(([n]) => n).join()}`;
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(keyText)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const cacheKey = new Request(`${env.SITE_URL.replace(/\/+$/, '')}/__quotes/${digest}`);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const hit = cache && (await cache.match(cacheKey));
  if (hit) return json({ ...(await hit.json()), cached: true });

  // Daily limits keep one seller from using up the accounts every seller shares.
  const perSeller = Number(env.QUOTE_DAILY_LIMIT) || 20;
  const overall = Number(env.QUOTE_GLOBAL_LIMIT) || 300;
  const slot = await rpc(env, env.SUPABASE_SERVICE_KEY, 'take_quote_slot', { p_user: userId, p_user_limit: perSeller, p_global_limit: overall }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (slot === 'user_limit') return json({ message: `You have used your ${perSeller} price checks for today. Try again tomorrow, or ask the courier directly.` }, 429);
  if (slot === 'global_limit') return json({ message: 'Price checks are very busy today. Try again tomorrow, or ask the courier directly.' }, 429);
  if (slot !== 'ok') return json({ message: 'Price checks are not available right now. Ask the courier directly.' }, 503);

  const results = await Promise.allSettled(providers.map(([, key, get]) => get(key.trim(), q, email)));
  const out = {
    test: providers.some(([, key]) => /sandbox|test/.test(key)),
    rates: results.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).sort((a, b) => a.price - b.price),
    problems: results.flatMap((r, i) => (r.status === 'rejected' ? [`${providers[i][0]}: ${r.reason.message}`] : [])),
  };
  if (cache && out.rates.length && !out.problems.length) await cache.put(cacheKey, Response.json(out, { headers: { 'cache-control': 'max-age=1800' } })).catch(() => {});
  return json(out);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const site = env.SITE_URL.replace(/\/+$/, '');
    const cors = { 'access-control-allow-origin': new URL(site).origin, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'POST' };
    const json = (data, status = 200) => Response.json(data, { status, headers: cors });

    const shop = url.pathname.match(/^\/s\/([a-z0-9][a-z0-9-]{2,29})$/);
    if (request.method === 'GET' && shop) {
      const res = await rpc(env, env.SUPABASE_ANON_KEY, 'get_store', { p_slug: shop[1] }).catch(() => null);
      const store = res?.ok ? await res.json() : null;
      const to = `${site}/store?s=${shop[1]}`;
      const title = store?.name || 'MarketPilot store';
      const text = store?.note || 'See products and order online.';
      const image = store?.banner || `${site}/icons/icon-512.png`;
      return new Response(
        `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title>
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(text)}">
<meta property="og:image" content="${esc(image)}"><meta property="og:url" content="${esc(url.href)}">
<a href="${esc(to)}">Open the store</a><script>location.replace(${JSON.stringify(to)})</script>`,
        { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } },
      );
    }

    if (url.pathname === '/quotes') {
      if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (request.method === 'POST') return quotes(request, env, json);
    }

    if (url.pathname === '/order') {
      if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (request.method !== 'POST') return json({ message: 'Not found.' }, 404);
      const { token, order } = await request.json().catch(() => ({}));
      if (!token || !order) return json({ message: 'Complete the security check.' }, 400);
      const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: request.headers.get('cf-connecting-ip') || '' }),
      }).then((r) => r.json()).catch(() => null);
      if (!check?.success) return json({ message: 'Security check failed. Please try again.' }, 403);
      const res = await rpc(env, env.SUPABASE_SERVICE_KEY, 'place_store_order', order);
      return json(await res.json(), res.ok ? 200 : 400);
    }
    return new Response('Not found', { status: 404 });
  },
};
