// Branches. Only the owner can add or delete; the database enforces it and the plan limit.
import { supabase } from '../lib/supabase.js';

const notConnected = { data: null, error: { code: 'not_connected', message: 'The backend is not connected.' } };
const SETUP = 'Branches are not set up yet. In Supabase, run supabase/phase7_enterprise_branches.sql once.';
const done = ({ data, error }) => {
  if (!error) return { data, error: null };
  const missing = /add_branch|delete_branch|set_order_branch|branch_id|branches|schema cache|does not exist/i.test(error.message || '') && !/allows|available|already|Only the owner|Remove or move|Enter a branch/i.test(error.message || '');
  return { data: null, error: { code: error.code || 'error', message: missing ? SETUP : error.message, setup: missing } };
};

export const addBranch = async (name, address = '') => (supabase ? done(await supabase.rpc('add_branch', { p_name: name, p_address: address })) : notConnected);
export const deleteBranch = async (id) => (supabase ? done(await supabase.rpc('delete_branch', { p_branch: id })) : notConnected);
export const setOrderBranch = async (orderId, branchId) =>
  supabase ? done(await supabase.rpc('set_order_branch', { p_order: orderId, p_branch: branchId || null })) : notConnected;
