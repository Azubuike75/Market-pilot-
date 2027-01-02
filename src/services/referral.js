import { supabase } from '../lib/supabase.js';

const notConnected = { data: null, error: { message: 'The backend is not connected.' } };
const done = ({ data, error }) => {
  if (!error) return { data, error: null };
  const missing = /my_referrals|claim_referral|schema cache|does not exist/i.test(error.message || '');
  return { data: null, error: { message: missing ? 'Referrals are not set up yet. In Supabase, run supabase/phase15_referrals.sql once.' : error.message } };
};

export const claimReferral = async (code) => (supabase ? done(await supabase.rpc('claim_referral', { p_code: code })) : notConnected);
export const myReferrals = async () => (supabase ? done(await supabase.rpc('my_referrals')) : notConnected);
