// Authentication service. Components call these functions only, never Supabase directly.
// Every function returns { data, error } so swapping in Supabase changes nothing in the UI.
import { supabase } from '../lib/supabase.js';

const notConnected = {
  data: null,
  error: { code: 'not_connected', message: 'Accounts are not connected yet.' },
};

export async function signUp({ name, businessName, email, password }) {
  if (!supabase) return notConnected;
  // Future:
  // return supabase.auth.signUp({ email, password, options: { data: { name, business_name: businessName } } });
  return notConnected;
}

export async function signIn({ email, password }) {
  if (!supabase) return notConnected;
  // Future: return supabase.auth.signInWithPassword({ email, password });
  return notConnected;
}

export async function requestPasswordReset({ email }) {
  if (!supabase) return notConnected;
  // Future: return supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
  return notConnected;
}
