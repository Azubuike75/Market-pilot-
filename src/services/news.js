import { supabase } from '../lib/supabase.js';

async function call(name, args) {
  if (!supabase) return { data: null, error: { message: 'The backend is not connected.' } };
  const { data, error } = await supabase.rpc(name, args);
  if (!error) return { data, error: null };
  const missing = error.code === 'PGRST202';
  return { data: null, error: { message: missing ? 'News posting is not set up yet: run supabase/phase9_news.sql.' : error.message } };
}

export const submitNews = (v) => call('submit_news', { p_title: v.title, p_body: v.body, p_group: v.group });
export const newsQueue = () => call('admin_news_queue');
export const reviewNews = (id, approve) => call('admin_review_news', { p_id: id, p_approve: approve });
