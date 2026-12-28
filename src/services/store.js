// Store and rider calls. The public ones (get_store, place_store_order, rider_*) need no sign-in
// and only ever return the fields the database functions choose to return.
import { supabase } from '../lib/supabase.js';

const notConnected = { data: null, error: { code: 'not_connected', message: 'The backend is not connected.' } };

const SETUP = 'The online store is not set up yet. In Supabase, open SQL Editor and run supabase/phase4_store_rider.sql once.';

const done = ({ data, error }) => {
  if (!error) return { data, error: null };
  const msg = error.message || '';
  if (/get_store|place_store_order|rider_view|rider_update|reset_rider_link|store_slug|rider_token|schema cache|does not exist/i.test(msg)) {
    return { data: null, error: { code: error.code || 'error', message: SETUP, setup: true } };
  }
  if (/businesses_store_slug_key|duplicate key/i.test(msg)) {
    return { data: null, error: { code: error.code || 'error', message: 'That store link is already taken. Try another one.' } };
  }
  return { data: null, error: { code: error.code || 'error', message: msg } };
};

export const getStore = async (slug) => (supabase ? done(await supabase.rpc('get_store', { p_slug: slug })) : notConnected);

export const placeStoreOrder = async (slug, f, items) =>
  supabase
    ? done(
        await supabase.rpc('place_store_order', {
          p_slug: slug,
          p_name: f.name,
          p_phone: f.phone,
          p_address: f.address,
          p_state: f.state || '',
          p_city: f.city || '',
          p_note: f.note || '',
          p_items: items.map((i) => ({ product_id: i.id, qty: i.qty })),
        }),
      )
    : notConnected;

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
            store_enabled: Boolean(v.store_enabled),
            store_note: v.store_note || null,
            bank_name: v.bank_name || null,
            bank_account_name: v.bank_account_name || null,
            bank_account_no: v.bank_account_no || null,
          })
          .eq('id', businessId),
      )
    : notConnected;
