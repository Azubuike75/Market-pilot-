// Supabase is not connected yet. This file is the one place to wire it up.
//
// To connect:
//   1. npm install @supabase/supabase-js
//   2. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local
//   3. Replace the `supabase = null` line below with:
//        import { createClient } from '@supabase/supabase-js';
//        export const supabase = isSupabaseConfigured ? createClient(url, anonKey) : null;
//
// The service files in src/services call this client. Until it exists they
// return a clear "not connected" result, so the UI never pretends to work.

const url = import.meta.env.VITE_SUPABASE_URL || '';
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(url && anonKey);
export const supabase = null;
