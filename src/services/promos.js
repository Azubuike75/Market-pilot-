// Adverts and news. Every call goes through a database function (supabase/phase8_safety_promos.sql).
import { supabase } from '../lib/supabase.js';

const rpc = async (name, args) => {
  if (!supabase) return { data: null, error: { message: 'The backend is not connected.' } };
  const { data, error } = await supabase.rpc(name, args);
  if (!error) return { data, error: null };
  const missing = error.code === 'PGRST202' || /schema cache|does not exist/i.test(error.message);
  return { data: null, error: { message: missing ? 'Promos is not set up yet. Run supabase/phase8_safety_promos.sql.' : error.message } };
};

export const getPromos = () => rpc('get_promos');
export const myPromos = () => rpc('my_promos');
export const submitPromo = (v) =>
  rpc('submit_promo', {
    p_title: v.title,
    p_body: v.body,
    p_price: v.price === '' ? null : Number(v.price),
    p_image: v.image || '',
    p_video: v.video,
    p_whatsapp: v.whatsapp,
    p_location: v.location,
  });
export const myFreeFeatures = () => rpc('my_free_features');
export const featureFree = (id) => rpc('feature_free', { p_id: id });
export const deletePromo = (id) => rpc('delete_promo', { p_id: id });
export const reportPromo = (id, reason) => rpc('report_promo', { p_id: id, p_reason: reason });
export const isAdmin = () => rpc('is_platform_admin');
export const adminPromos = () => rpc('admin_promos');
export const adminReview = (id, approve, reason = '') => rpc('admin_review', { p_id: id, p_approve: approve, p_reason: reason });
export const adminPostNews = (title, body) => rpc('admin_post_news', { p_title: title, p_body: body });
