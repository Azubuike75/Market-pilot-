// Single source of truth for page titles and descriptions.
// Used at runtime (document title) and at build time (scripts/postbuild.mjs).
export const routeMeta = [
  {
    path: '/',
    title: 'MarketPilot — Your Business. Under Control.',
    description:
      'MarketPilot brings orders, payments, inventory and finances into one simple dashboard for small and medium-sized businesses in Nigeria.',
  },
  {
    path: '/features',
    title: 'Features — MarketPilot',
    description:
      'Order management, payment tracking, inventory, financial analytics, an AI assistant and online stores: MarketPilot tools for small businesses.',
  },
  {
    path: '/pricing',
    title: 'Pricing — MarketPilot',
    description:
      'Free, Starter ₦3,000, Business ₦7,500, Professional ₦15,000 and Enterprise ₦25,000. Each payment buys 30 days.',
  },
  {
    path: '/about',
    title: 'About — MarketPilot',
    description:
      'MarketPilot is a young business management platform, starting in Nigeria. See what we believe and where the product is headed.',
  },
  { path: '/contact', title: 'Contact — MarketPilot', description: 'Contact MarketPilot by WhatsApp, phone or email.' },
  { path: '/privacy', title: 'Privacy Policy — MarketPilot', description: 'What MarketPilot collects, why, and the choices you have.' },
  { path: '/terms', title: 'Terms of Service — MarketPilot', description: 'The rules for using MarketPilot.' },
  { path: '/refunds', title: 'Refund Policy — MarketPilot', description: 'When you can get your money back on a MarketPilot plan.' },
  {
    path: '/dashboard',
    title: 'Dashboard preview — MarketPilot',
    description:
      'Explore a demonstration MarketPilot dashboard with sales, orders, inventory, estimated profit, transactions and low-stock alerts. Demonstration data only.',
  },
  {
    path: '/login',
    title: 'Log in — MarketPilot',
    description: 'Log in to MarketPilot.',
    noindex: true,
  },
  {
    path: '/signup',
    title: 'Create account — MarketPilot',
    description: 'Create a free MarketPilot account.',
    noindex: true,
  },
  {
    path: '/forgot-password',
    title: 'Reset password — MarketPilot',
    description: 'Reset your MarketPilot password.',
    noindex: true,
  },
  { path: '/reset-password', title: 'Choose a new password — MarketPilot', description: 'Choose a new MarketPilot password.', noindex: true },
  { path: '/track', title: 'Track your delivery — MarketPilot', description: 'Check the progress of your delivery.', noindex: true },
  { path: '/market', title: 'Market — MarketPilot', description: 'Browse products from Nigerian sellers on MarketPilot and pay the seller directly.' },
  { path: '/promos', title: 'Promos and news — MarketPilot', description: 'Adverts from sellers in Nigeria and MarketPilot news. Chat with the seller on WhatsApp.' },
  { path: '/app/promos', title: 'My adverts — MarketPilot', description: 'Post and manage adverts.', noindex: true },
  { path: '/store', title: 'Online store — MarketPilot', description: 'Order from a MarketPilot seller.', noindex: true },
  { path: '/rider', title: 'Delivery job — MarketPilot', description: 'Update a delivery.', noindex: true },
  { path: '/app/branches', title: 'Branches — MarketPilot', description: 'Sales by branch.', noindex: true },
  { path: '/app/activity', title: 'Activity — MarketPilot', description: 'What changed in your business.', noindex: true },
  { path: '/app', title: 'Overview — MarketPilot', description: 'Your MarketPilot overview.', noindex: true },
  { path: '/app/insights', title: 'Insights — MarketPilot', description: 'Your business insights.', noindex: true },
  { path: '/app/assistant', title: 'Assistant — MarketPilot', description: 'Ask about your business.', noindex: true },
  { path: '/app/orders', title: 'Orders — MarketPilot', description: 'Your orders.', noindex: true },
  { path: '/app/deliveries', title: 'Deliveries — MarketPilot', description: 'Your deliveries and waybills.', noindex: true },
  { path: '/app/customers', title: 'Customers — MarketPilot', description: 'Your customers and what they owe.', noindex: true },
  { path: '/app/products', title: 'Products — MarketPilot', description: 'Your products and stock.', noindex: true },
  { path: '/app/payments', title: 'Payments — MarketPilot', description: 'Payments and expenses.', noindex: true },
  { path: '/app/billing', title: 'Billing — MarketPilot', description: 'Your plan and billing.', noindex: true },
  { path: '/app/settings', title: 'Settings — MarketPilot', description: 'Account and business settings.', noindex: true },
];

export const notFoundMeta = {
  title: 'Page not found — MarketPilot',
  description: 'This page does not exist.',
  noindex: true,
};
