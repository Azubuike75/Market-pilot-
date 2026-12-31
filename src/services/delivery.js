// Delivery reads and writes. Row Level Security keeps each account to its own deliveries.
import { fetchAll } from '../lib/fetchAll.js';
import { supabase } from '../lib/supabase.js';

const notConnected = { data: null, error: { code: 'not_connected', message: 'The backend is not connected.' } };

const done = ({ data, error }) => {
  if (!error) return { data, error: null };
  const missing = /deliveries|confirm_delivery|set_delivery_status|track_delivery|schema cache|does not exist/i.test(error.message || '');
  return {
    data: null,
    error: {
      code: error.code || 'error',
      message: missing
        ? 'Delivery is not set up yet. In Supabase, open SQL Editor and run supabase/phase2_5_delivery.sql once.'
        : error.message,
    },
  };
};

export const listDeliveries = async () =>
  supabase ? done(await fetchAll(() => supabase.from('deliveries').select('*').order('created_at', { ascending: false }).order('id'))) : notConnected;

// Saves the details. Creates the delivery on first save, updates it after.
export async function saveDelivery(orderId, existingId, payload) {
  if (!supabase) return notConnected;
  if (existingId) return done(await supabase.from('deliveries').update(payload).eq('id', existingId).select().single());
  return done(await supabase.from('deliveries').insert({ ...payload, order_id: orderId }).select().single());
}

export const confirmDelivery = async (orderId) =>
  supabase ? done(await supabase.rpc('confirm_delivery', { p_order: orderId })) : notConnected;

export const setDeliveryStatus = async (id, status, note = '') =>
  supabase ? done(await supabase.rpc('set_delivery_status', { p_delivery: id, p_status: status, p_note: note })) : notConnected;

export const updateDeliveryMoney = async (id, values) =>
  supabase ? done(await supabase.from('deliveries').update(values).eq('id', id).select().single()) : notConnected;

// Public: used by the customer's tracking page, no sign-in.
export const trackDelivery = async (code) =>
  supabase ? done(await supabase.rpc('track_delivery', { p_code: code })) : notConnected;
