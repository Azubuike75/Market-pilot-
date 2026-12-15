// Phase 2 reads. Figures come from the database; the AI text comes from the server-side function.
import { supabase } from '../lib/supabase.js';

export const isAiEnabled = import.meta.env.VITE_AI_ENABLED === 'true';

export async function fetchInsights() {
  if (!supabase) return { data: null, error: { message: 'The backend is not connected.' } };
  const { data, error } = await supabase.rpc('mp_insights');
  if (!error) return { data, error: null };
  const missing = error.code === 'PGRST202' || /mp_insights/.test(error.message);
  return {
    data: null,
    error: { message: missing ? 'Insights are not set up yet: run supabase/phase2_analytics.sql in the Supabase SQL Editor.' : error.message },
  };
}

export async function askAi(body) {
  const { data, error } = await supabase.functions.invoke('ai-assistant', { body });
  if (!error) return { text: data.text, error: null };
  const detail = await error.context?.json?.().catch(() => null);
  return { text: null, error: detail?.error || 'The AI service could not be reached.' };
}
