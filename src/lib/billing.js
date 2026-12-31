// Plan rules shown in the app. The database enforces the same limits (supabase/phase3_billing.sql)
// and the Edge Function decides prices, so changing a number means changing it in all three places.

export const PLAN_ORDER = ['free', 'starter', 'business', 'professional', 'enterprise'];
export const PAID_PLANS = ['starter', 'business', 'professional', 'enterprise'];
export const PLAN_NAMES = { free: 'Free', starter: 'Starter', business: 'Business', professional: 'Professional', enterprise: 'Enterprise' };

export const usage = (used, limit) => ({
  used,
  limit, // null means unlimited
  unlimited: limit === null || limit === undefined,
  percent: limit ? Math.min(100, Math.round((used / limit) * 100)) : 0,
  full: Boolean(limit) && used >= limit,
  near: Boolean(limit) && used < limit && used / limit >= 0.8,
});

export const daysLeft = (iso, now = new Date()) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.max(1, Math.round(ms / 86400000));
};

export function describeBilling(b, now = new Date()) {
  if (!b) return null;
  return {
    plan: b.plan,
    name: PLAN_NAMES[b.plan] || b.plan,
    paid: b.plan !== 'free',
    endsOn: b.period_end || null,
    daysLeft: daysLeft(b.period_end, now),
    products: usage(Number(b.products_used) || 0, b.limits?.products ?? null),
    orders: usage(Number(b.orders_used) || 0, b.limits?.orders ?? null),
    pending: Number(b.pending) || 0,
  };
}

export const buttonLabel = (currentPlan, plan, price) =>
  currentPlan === plan ? `Renew for 30 days (₦${new Intl.NumberFormat('en-NG').format(price)})` : `Pay ₦${new Intl.NumberFormat('en-NG').format(price)} for 30 days`;

// What each plan sees in Insights. Unknown plan (billing not set up) locks nothing.
export const planAtLeast = (plan, needed) => !PLAN_ORDER.includes(plan) || PLAN_ORDER.indexOf(plan) >= PLAN_ORDER.indexOf(needed);
