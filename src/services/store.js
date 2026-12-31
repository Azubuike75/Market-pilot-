// Store and rider calls. The public ones (get_store, place_store_order, rider_*) need no sign-in
// and only ever return the fields the database functions choose to return.
import { turnstileSiteKey, workerUrl } from '../data/site.js';
import { supabase } from '../lib/supabase.js';

const notConnected = { data: null, error: { code: 'not_connected', message: 'The backend is not connected.' } };

const SETUP = 'The online store is not set up yet. In Supabase, open SQL Editor and run supabase/phase4_store_rider.sql, phase5_market.sql and phase11_trust_tracking.sql, once each.';

const done = ({ data, error }) => {
  if (!error) return { data, error: null };
  const msg = error.message || '';
  if (/get_store|place_store_order|report_shop|shop_reports|customer_email|verify_|verified|rider_view|rider_update|reset_rider_link|store_slug|rider_token|get_market|market_listed|store_banner_url|image_url|schema cache|does not exist/i.test(msg)) {
    return { data: null, error: { code: error.code || 'error', message: SETUP, setup: true } };
  }
  if (/businesses_store_slug_key|duplicate key/i.test(msg)) {
    return { data: null, error: { code: error.code || 'error', message: 'That store link is already taken. Try another one.' } };
  }
  return { data: null, error: { code: error.code || 'error', message: msg } };
};

export const getStore = async (slug) => (supabase ? done(await supabase.rpc('get_store', { p_slug: slug })) : notConnected);

export const captchaOn = Boolean(workerUrl && turnstileSiteKey);

export async function placeStoreOrder(slug, f, items, token) {
  if (!supabase) return notConnected;
  const order = {
    p_slug: slug,
    p_name: f.name,
    p_phone: f.phone,
    p_address: f.address,
    p_state: f.state || '',
    p_city: f.city || '',
    p_note: f.note || '',
    p_items: items.map((i) => ({ product_id: i.id, qty: i.qty })),
    ...(String(f.email || '').trim() ? { p_email: String(f.email).trim() } : {}),
  };
  if (!captchaOn) return done(await supabase.rpc('place_store_order', order));
  try {
    const res = await fetch(`${workerUrl}/order`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, order }) });
    const body = await res.json();
    return done(res.ok ? { data: body, error: null } : { data: null, error: body });
  } catch {
    return { data: null, error: { message: 'Could not send your order. Check your network and try again.' } };
  }
}

export const riderView = async (token) => (supabase ? done(await supabase.rpc('rider_view', { p_token: token })) : notConnected);

export const riderUpdate = async (token, status, note = '') =>
  supabase ? done(await supabase.rpc('rider_update', { p_token: token, p_status: status, p_note: note })) : notConnected;

export const resetRiderLink = async (deliveryId) =>
  supabase ? done(await supabase.rpc('reset_rider_link', { p_delivery: deliveryId })) : notConnected;

export const saveStoreSettings = async (businessId, v) =>
  supabase
    ? done(
        await supabase
          .from('businesses')
          .update({
            store_slug: v.store_slug || null,
            market_listed: Boolean(v.market_listed),
            store_banner_url: v.store_banner_url || null,
            store_enabled: Boolean(v.store_enabled),
            store_note: v.store_note || null,
            bank_name: v.bank_name || null,
            bank_account_name: v.bank_account_name || null,
            bank_account_no: v.bank_account_no || null,
          })
          .eq('id', businessId),
      )
    : notConnected;

export const getMarket = async (q = '', category = '') =>
  supabase ? done(await supabase.rpc('get_market', { p_q: q, p_category: category })) : notConnected;

// Uploads an already-shrunk image to the seller's own folder and returns its public link.
export async function uploadShopImage(businessId, blob) {
  if (!supabase) return notConnected;
  const path = `${businessId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('shop-images').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) {
    const missing = /bucket not found|not found|row-level security|policy/i.test(error.message || '');
    return { data: null, error: { message: missing ? 'Photo storage is not set up yet. In Supabase, run supabase/phase5_market.sql once.' : error.message } };
  }
  const { data } = supabase.storage.from('shop-images').getPublicUrl(path);
  return { data: data.publicUrl, error: null };
}

// Public: a buyer reports a shop. No sign-in. Returns the report id.
export const reportShop = async (slug, f, orderRef = '') =>
  supabase
    ? done(
        await supabase.rpc('report_shop', {
          p_slug: slug,
          p_reason: f.reason,
          p_message: f.message,
          p_contact: f.contact || '',
          p_order_ref: orderRef || '',
        }),
      )
    : notConnected;

// Seller asks to be verified. Only the platform owner can switch the Verified badge on.
export const requestVerification = async (businessId, v) =>
  supabase
    ? done(
        await supabase
          .from('businesses')
          .update({
            verify_photo_url: v.photo || null,
            verify_address: v.address || null,
            verify_lat: v.lat === '' || v.lat === null || v.lat === undefined ? null : Number(v.lat),
            verify_lng: v.lng === '' || v.lng === null || v.lng === undefined ? null : Number(v.lng),
            verify_requested_at: new Date().toISOString(),
          })
          .eq('id', businessId),
      )
    : notConnected;
