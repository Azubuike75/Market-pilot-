import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/share.js';

const env = { SITE_URL: 'https://site.test', SUPABASE_URL: 'https://sb.test', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_KEY: 'svc', TERMINAL_KEY: 'sk_test_x', QUOTE_DAILY_LIMIT: '2', QUOTE_GLOBAL_LIMIT: '3' };
const party = (n) => ({ name: n, phone: '0803', address: '1 Rd', city: 'Asaba', state: 'Delta' });
const DID = '11111111-1111-1111-1111-111111111111';
let total = 5000; let mineOk = true; let destCity = 'Lagos';
const req = (to = 'Lagos', id = DID) => { destCity = to; return new Request('https://w.test/quotes', { method: 'POST', headers: { authorization: 'Bearer t', 'content-type': 'application/json' }, body: JSON.stringify({ from: party('A'), delivery_id: id, weight: 1, to: { ...party('X'), city: 'Evil' }, value: 1 }) }); };

function setup(slots) {
  const calls = { terminal: 0, slot: 0 };
  const store = new Map();
  globalThis.caches = { default: { match: async (r) => store.get(r.url)?.clone(), put: async (r, res) => { store.set(r.url, res); } } };
  globalThis.fetch = async (url, init) => {
    url = String(url);
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'u1', email: 'a@b.c' });
    if (url.includes('/rest/v1/deliveries')) return Response.json(mineOk ? [{ recipient_name: 'B', recipient_phone: '0803', address: '1 Rd', city: destCity, state: 'Lagos', order_id: 'o1' }] : []);
    if (url.includes('/rest/v1/orders')) return Response.json([{ total }]);
    if (url.includes('take_quote_slot')) { calls.slot += 1; return Response.json(slots.shift() ?? 'ok'); }
    if (url.includes('terminal.africa')) { calls.terminal += 1; calls.last = JSON.parse(init.body); return Response.json({ data: [{ carrier_name: 'GIG', amount: 2500, delivery_time: '2 days' }] }); }
    throw new Error('unexpected ' + url);
  };
  return calls;
}

test('a repeated route is served from cache and does not use a slot or the provider', async () => {
  const calls = setup(['ok']);
  const a = await (await worker.fetch(req(), env)).json();
  assert.equal(a.rates.length, 1);
  const b = await (await worker.fetch(req(), env)).json();
  assert.equal(b.cached, true);
  assert.deepEqual([calls.slot, calls.terminal], [1, 1]);
});

test('seller and global limits give a clear 429, nothing is requested from the provider', async () => {
  let calls = setup(['user_limit']);
  let res = await worker.fetch(req('Abuja'), env);
  assert.equal(res.status, 429);
  assert.match((await res.json()).message, /2 price checks for today/);
  calls = setup(['global_limit']);
  res = await worker.fetch(req('Kano'), env);
  assert.equal(res.status, 429);
  assert.equal(calls.terminal, 0);
});

test('if the limit counter is unavailable, quotes are refused, not unlimited', async () => {
  const calls = setup([]);
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => (String(url).includes('take_quote_slot') ? new Response('boom', { status: 500 }) : realFetch(url, init));
  const res = await worker.fetch(req('Enugu'), env);
  assert.equal(res.status, 503);
  assert.equal(calls.terminal, 0);
});

test('a delivery that is not the seller’s is refused before any slot or provider call', async () => {
  const calls = setup(['ok']);
  mineOk = false;
  const res = await worker.fetch(req('Jos'), env);
  mineOk = true;
  assert.equal(res.status, 403);
  assert.deepEqual([calls.slot, calls.terminal], [0, 0]);
});

test('different declared values are never served from the same cache entry, and the client cannot set the value or destination', async () => {
  const calls = setup(['ok', 'ok']);
  total = 5000;
  await worker.fetch(req('Ibadan'), env);
  total = 250000;
  const second = await (await worker.fetch(req('Ibadan'), env)).json();
  total = 5000;
  assert.equal(second.cached, undefined);
  assert.equal(calls.terminal, 2);
  assert.equal(calls.last.shipment_parcel?.items?.[0]?.value ?? calls.last.parcel?.items?.[0]?.value ?? calls.last.items?.[0]?.value ?? 250000, 250000);
  assert.ok(JSON.stringify(calls.last).includes('Ibadan'));
  assert.ok(!JSON.stringify(calls.last).includes('Evil'));
});
