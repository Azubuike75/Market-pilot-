// One Cloudflare Worker: WhatsApp previews (/s/<store>) and CAPTCHA-checked store orders (POST /order).
// Settings: SITE_URL, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY (secret), TURNSTILE_SECRET (secret).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const rpc = (env, key, name, body) =>
  fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    // New sb_ keys go in apikey only. Old eyJ keys also need the Authorization header.
    headers: { apikey: key, ...(key.startsWith('eyJ') && { authorization: `Bearer ${key}` }), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const site = env.SITE_URL.replace(/\/+$/, '');
    const cors = { 'access-control-allow-origin': new URL(site).origin, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' };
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
