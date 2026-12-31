// All reads and writes for the signed-in business. Row Level Security in the database
// guarantees an account can only ever touch its own rows.
import { supabase } from '../lib/supabase.js';
import { acceptInvites } from './team.js';

const notConnected = { data: null, error: { code: 'not_connected', message: 'The backend is not connected.' } };

const done = ({ data, error }) =>
  error ? { data: null, error: { code: error.code || 'error', message: error.message } } : { data, error: null };

// Loads the most recent 1,000 orders and payments (the API's default page size).
export async function loadWorkspace() {
  if (!supabase) return notConnected;
  const { data: sess } = await supabase.auth.getSession();
  await acceptInvites(sess?.session?.user?.id);
  const [business, products, orders, payments, expenses, deliveries, branches, myBranch] = await Promise.all([
    supabase.from('businesses').select('*'),
    supabase.from('products').select('*').order('name', { ascending: true }),
    supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(1000),
    supabase.from('payments').select('*').order('paid_at', { ascending: false }).limit(1000),
    supabase.from('expenses').select('*').order('spent_on', { ascending: false }).limit(1000),
    // Delivery is optional: if its database script has not been run yet, everything else still loads.
    supabase.from('deliveries').select('*').order('created_at', { ascending: false }).limit(1000),
    // Branches are optional too (supabase/phase7_enterprise_branches.sql).
    supabase.from('branches').select('*').order('name', { ascending: true }),
    supabase.rpc('my_branch_id'),
  ]);
  const failed = [business, products, orders, payments, expenses].find((r) => r.error);
  if (failed) return done(failed);
  return {
    data: {
      business: business.data[0] || null,
      products: products.data,
      orders: orders.data,
      payments: payments.data,
      expenses: expenses.data,
      deliveries: deliveries.error ? [] : deliveries.data,
      deliveryError: deliveries.error ? deliveries.error.message : null,
      branches: branches.error ? [] : branches.data,
      myBranch: myBranch.error ? null : myBranch.data || null,
    },
    error: null,
  };
}

export const listOrderItems = async (orderId) =>
  supabase ? done(await supabase.from('order_items').select('*').eq('order_id', orderId)) : notConnected;

export const createProduct = async (values) =>
  supabase ? done(await supabase.from('products').insert(values).select().single()) : notConnected;

export const updateProduct = async (id, values) =>
  supabase ? done(await supabase.from('products').update(values).eq('id', id)) : notConnected;

export const deleteProduct = async (id) =>
  supabase ? done(await supabase.from('products').delete().eq('id', id)) : notConnected;

export const createOrder = async ({ customerName, customerPhone, items }) =>
  supabase
    ? done(
        await supabase.rpc('create_order', {
          p_customer_name: customerName,
          p_customer_phone: customerPhone || '',
          p_items: items.map((i) => ({ product_id: i.productId, qty: i.qty })),
        }),
      )
    : notConnected;

export const setOrderStatus = async (orderId, status) =>
  supabase ? done(await supabase.rpc('set_order_status', { p_order: orderId, p_status: status })) : notConnected;

export const acceptStoreOrder = async (orderId) =>
  supabase ? done(await supabase.rpc('accept_store_order', { p_order: orderId })) : notConnected;

export const recordPayment = async ({ orderId, amount, method, note }) =>
  supabase
    ? done(
        await supabase
          .from('payments')
          .insert({ order_id: orderId, amount, method, note: note || null })
          .select()
          .single(),
      )
    : notConnected;

export const deletePayment = async (id) =>
  supabase ? done(await supabase.from('payments').delete().eq('id', id)) : notConnected;

export const createExpense = async ({ label, amount, spentOn }) =>
  supabase ? done(await supabase.from('expenses').insert({ label, amount, spent_on: spentOn }).select().single()) : notConnected;

export const deleteExpense = async (id) =>
  supabase ? done(await supabase.from('expenses').delete().eq('id', id)) : notConnected;

export const updateBusinessName = async (id, name) =>
  supabase ? done(await supabase.from('businesses').update({ name }).eq('id', id)) : notConnected;

export const updateBusinessProfile = async (id, { name, phone, address }) =>
  supabase ? done(await supabase.from('businesses').update({ name, phone: phone || null, address: address || null }).eq('id', id)) : notConnected;
