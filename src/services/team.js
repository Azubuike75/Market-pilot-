// Team and activity. Only the owner can change the team; the database enforces it.
import { supabase } from '../lib/supabase.js';

const notConnected = { data: null, error: { code: 'not_connected', message: 'The backend is not connected.' } };
const SETUP = 'Team and activity are not set up yet. In Supabase, run supabase/phase6_team_audit.sql once.';
const done = ({ data, error }) => {
  if (!error) return { data, error: null };
  const missing = /list_team|invite_member|remove_member|cancel_invite|accept_invites|audit_log|team_members|schema cache|does not exist/i.test(error.message || '');
  return { data: null, error: { code: error.code || 'error', message: missing ? SETUP : error.message, setup: missing } };
};

export const listTeam = async () => (supabase ? done(await supabase.rpc('list_team')) : notConnected);
export const inviteMember = async (email, branchId = null) =>
  supabase ? done(await supabase.rpc('invite_member', branchId ? { p_email: email, p_branch: branchId } : { p_email: email })) : notConnected;
export const cancelInvite = async (id) => (supabase ? done(await supabase.rpc('cancel_invite', { p_invite: id })) : notConnected);
export const removeMember = async (userId) => (supabase ? done(await supabase.rpc('remove_member', { p_user: userId })) : notConnected);
export const listActivity = async () =>
  supabase ? done(await supabase.from('audit_log').select('*').order('at', { ascending: false }).limit(200)) : notConnected;

// Called once per sign-in: if this person was invited, they join that business. Errors are ignored on purpose.
let tried = null;
export async function acceptInvites(userId) {
  if (!supabase || tried === userId) return false;
  tried = userId;
  const { data, error } = await supabase.rpc('accept_invites');
  return !error && Boolean(data?.joined);
}

// Public: asks the notify-order function to email the seller. Fire and forget; the order is already saved.
export const notifySeller = (slug, orderRef) => {
  if (!supabase) return;
  supabase.functions.invoke('notify-order', { body: { slug, order_ref: orderRef } }).catch(() => {});
};

// Seller confirmed a delivery: the notify-order function emails the buyer the tracking link, once, only if they gave an email.
export const notifyTracking = (orderId) => {
  if (!supabase) return;
  supabase.functions.invoke('notify-order', { body: { type: 'tracking', order_id: orderId } }).catch(() => {});
};

// A buyer reported a shop: the same function emails the platform owner once.
export const notifyReport = (reportId) => {
  if (!supabase) return;
  supabase.functions.invoke('notify-order', { body: { type: 'report', report_id: reportId } }).catch(() => {});
};
