// Authentication service. Pages call these functions only.
// Every function returns { data, error } where error is { code, message } or null.
import { pendingRef } from '../lib/referral.js';
import { supabase } from '../lib/supabase.js';
import { withBase } from '../lib/router.jsx';

const notConnected = {
  data: null,
  error: { code: 'not_connected', message: 'Accounts are not connected yet.' },
};

const appUrl = (path) => `${window.location.origin}${withBase(path)}`;

function friendly(error) {
  const msg = error?.message || '';
  if (/invalid login credentials/i.test(msg)) return 'Email or password is incorrect.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/already registered|already been registered/i.test(msg)) return 'An account with this email already exists. Try logging in.';
  if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Please wait a few minutes and try again.';
  if (/password/i.test(msg) && /(short|least|weak)/i.test(msg)) return 'Choose a stronger password (at least 8 characters).';
  return msg || 'Something went wrong. Please try again.';
}

const fail = (error) => ({ data: null, error: { code: error?.code || 'error', message: friendly(error) } });

export async function signUp({ name, businessName, email, password }) {
  if (!supabase) return notConnected;
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { full_name: name.trim(), business_name: (businessName || '').trim(), ...(pendingRef() && { ref: pendingRef() }) },
      emailRedirectTo: appUrl('/app'),
    },
  });
  if (error) return fail(error);
  return { data: { session: data.session, needsConfirmation: !data.session }, error: null };
}

export async function signIn({ email, password }) {
  if (!supabase) return notConnected;
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return fail(error);
  return { data: { session: data.session }, error: null };
}

export async function requestPasswordReset({ email }) {
  if (!supabase) return notConnected;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: appUrl('/reset-password'),
  });
  if (error) return fail(error);
  return { data: { sent: true }, error: null };
}

export async function updatePassword({ password }) {
  if (!supabase) return notConnected;
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return fail(error);
  return { data: { updated: true }, error: null };
}

export async function signOut() {
  if (!supabase) return notConnected;
  const { error } = await supabase.auth.signOut();
  if (error) return fail(error);
  return { data: { signedOut: true }, error: null };
}
