// The one place the Supabase client is created.
// Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see .env.example and the README).
// Without them the site still works as a public preview and the app pages show a setup message.
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;
