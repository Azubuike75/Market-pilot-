// Billing reads from the database; payments go through the paystack-billing Edge Function.
import { supabase } from '../lib/supabase.js';

const notConnected = { data: null, error: { message: 'The backend is not connected.' } };

export async function getBilling() {
  if (!supabase) return notConnected;
  const { data, error } = await supabase.rpc('my_billing');
  if (!error) return { data, error: null };
  const missing = error.code === 'PGRST202' || /my_billing/.test(error.message);
  return {
    data: null,
    error: { message: missing ? 'Billing is not set up yet: run supabase/phase3_billing.sql in the Supabase SQL Editor.' : error.message },
  };
}

async function callFunction(body) {
  if (!supabase) return notConnected;
  const { data, error } = await supabase.functions.invoke('paystack-billing', { body });
  if (!error) return { data, error: null };
  const detail = await error.context?.json?.().catch(() => null);
  return { data: null, error: { message: detail?.error || 'The billing service could not be reached. Has the paystack-billing function been deployed?' } };
}

export const startFeatureCheckout = (promo) => callFunction({ action: 'feature_checkout', promo });
export const verifyFeatures = () => callFunction({ action: 'feature_verify' });
export const startCheckout = (plan) => callFunction({ action: 'checkout', plan });
export const verifyPayments = (reference) => callFunction({ action: 'verify', reference: reference || undefined });
