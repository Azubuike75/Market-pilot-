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

// Records that the seller booked the courier directly. MarketPilot does not book anything.
export async function recordBooking(id, { booking_ref = '', booked = true } = {}) {
  if (!supabase) return notConnected;
  const values = { booked_at: booked ? new Date().toISOString() : null, booking_ref };
  return done(await supabase.from('deliveries').update(values).eq('id', id).select().single());
}

// Sets the total paid to the courier so far (part payments allowed).
export async function recordCourierPayment(id, amount) {
  if (!supabase) return notConnected;
  return done(await supabase.from('deliveries').update({ rider_paid_amount: amount }).eq('id', id).select().single());
}

const BUCKET = 'delivery-files';
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

// Courier waybill: a photo or PDF, up to 3 MB, kept private in the seller's own folder.
export async function attachCourierWaybill(businessId, deliveryId, file) {
  if (!supabase) return notConnected;
  const ext = EXT[file?.type];
  if (!ext) return { data: null, error: { message: 'Use a photo (JPG, PNG, WebP) or a PDF.' } };
  if (file.size > 3 * 1024 * 1024) return { data: null, error: { message: 'That file is over 3 MB. Use a smaller photo or PDF.' } };
  const path = `${businessId}/${deliveryId}-${Date.now()}.${ext}`;
  const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) {
    const missing = /bucket|not found|policy|row-level/i.test(up.error.message || '');
    return { data: null, error: { message: missing ? 'File storage is not set up yet. In Supabase, run supabase/phase13_transport_booking.sql (piece 2) once.' : up.error.message } };
  }
  const res = await supabase.from('deliveries').update({ waybill_file: path }).eq('id', deliveryId).select().single();
  return res.error ? { data: null, error: { message: res.error.message } } : { data: res.data, error: null };
}

export async function courierWaybillUrl(path) {
  if (!supabase || !path) return { data: null, error: { message: 'No file.' } };
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600);
  return error ? { data: null, error: { message: error.message } } : { data: data.signedUrl, error: null };
}
