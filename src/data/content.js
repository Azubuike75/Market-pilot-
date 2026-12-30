export const features = [
  {
    id: 'orders',
    icon: 'orders',
    title: 'Smart Order Management',
    summary: 'Record every order in one place, from walk-ins, calls and chats.',
    description:
      'Capture orders as they come in, follow each one from new to delivered, and see what needs your attention today.',
    points: [
      'Create an order in a few taps',
      'Track status from new to delivered',
      'See each customer’s order history',
    ],
    status: 'In development',
  },
  {
    id: 'payments',
    icon: 'payments',
    title: 'Payment Tracking',
    summary: 'Know who has paid and who still owes you.',
    description:
      'Record bank transfers, cash and card payments against each order and keep a clear list of outstanding balances. MarketPilot records payments you receive; it does not process payments.',
    points: [
      'Mark orders paid, part-paid or unpaid',
      'See outstanding balances at a glance',
      'Keep a payment history for every customer',
    ],
    status: 'In development',
  },
  {
    id: 'inventory',
    icon: 'inventory',
    title: 'Inventory Management',
    summary: 'Stay ahead of stock-outs with alerts you control.',
    description:
      'Keep stock counts current as you sell, and get a warning when an item falls below the level you set.',
    points: [
      'Stock goes down as orders are recorded',
      'Low-stock alerts with your own reorder levels',
      'Cost and selling price for every product',
    ],
    status: 'In development',
  },
  {
    id: 'analytics',
    icon: 'analytics',
    title: 'Financial Analytics',
    summary: 'See your profit, not just your sales.',
    description:
      'Turn sales, costs and expenses into simple reports, so you know which products and days actually make money.',
    points: [
      'Sales and estimated profit by day, week or month',
      'Your best-selling products',
      'Expense tracking next to your sales',
    ],
    status: 'In development',
  },
  {
    id: 'assistant',
    icon: 'sparkles',
    title: 'AI Business Assistant',
    summary: 'Ask questions about your business in plain language.',
    description:
      'We are designing an assistant that will answer questions using your own sales and stock records. It is not available yet, and you stay in charge of every decision.',
    points: [
      'Questions such as “Which items sold best this week?”',
      'Restocking suggestions based on your sales',
      'Plain-language summaries of your numbers',
    ],
    status: 'Planned',
  },
  {
    id: 'store',
    icon: 'store',
    title: 'Online Store Creation',
    summary: 'Share a store link customers can order from.',
    description:
      'Publish your products and prices as a simple online store, connected to your inventory, so new orders land in your dashboard.',
    points: [
      'Your products and prices, kept in sync with stock',
      'A link you can share on social media',
      'Orders arrive in your dashboard',
      'Customers pay you directly by bank transfer',
    ],
    status: 'Now',
  },
];

export const plans = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    blurb: 'To try MarketPilot with a small business.',
    cta: 'Get started free',
    features: ['1 login', 'Up to 25 products', 'Up to 50 orders a month', 'Basic dashboard', 'Online store and Market listing', 'Community support'],
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 3000,
    blurb: 'For a growing shop or solo seller.',
    cta: 'Start free, upgrade later',
    features: ['2 logins', 'Up to 200 products', 'Unlimited orders', 'Payment tracking', 'Basic reports', 'Email support'],
  },
  {
    id: 'business',
    name: 'Business',
    price: 7500,
    blurb: 'For teams that run on daily sales.',
    recommended: true,
    cta: 'Start free, upgrade later',
    features: [
      '5 logins',
      'Unlimited products',
      'Financial analytics',
      'Low-stock alerts',
      'Priority email support',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    price: 15000,
    blurb: 'For businesses with several staff.',
    cta: 'Start free, upgrade later',
    features: [
      '15 logins',
      'Up to 3 branches, staff limited per branch',
      'Advanced analytics',
      'Data export',
      'AI Business Assistant (planned)',
      'Onboarding help',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 25000,
    blurb: 'For larger businesses with many staff and branches.',
    cta: 'Start free, upgrade later',
    features: [
      'Unlimited logins',
      'Unlimited branches',
      'Everything in Professional',
      'Onboarding help',
    ],
  },
];

export const faqs = [
  {
    q: 'Can I use MarketPilot today?',
    a: 'Not yet. MarketPilot is an early preview. You can explore this website and the demonstration dashboard, but sign-up and login are not connected to a live service, so no accounts are created.',
  },
  {
    q: 'Does MarketPilot take payments for me?',
    a: 'No. Payment tracking is for recording payments you receive, such as bank transfers or cash. This is separate from MarketPilot’s own subscription, which is paid through Paystack.',
  },
  {
    q: 'Are the prices final?',
    a: 'No. Each payment buys 30 days and does not renew by itself. Prices may change.',
  },
  {
    q: 'Is the AI Business Assistant working?',
    a: 'No. It is planned and not available. We will only describe it as available when it really is.',
  },
  {
    q: 'Is the data on the dashboard real?',
    a: 'No. Everything on the dashboard preview is demonstration data, labelled as such, created to show how the product is meant to look.',
  },
  {
    q: 'Who is MarketPilot for?',
    a: 'Small and medium-sized businesses that sell products, such as shops, wholesalers and online sellers. We are starting in Nigeria and plan to support other countries later.',
  },
  {
    q: 'Does MarketPilot book deliveries for me?',
    a: 'No. You record the delivery details and your own rider or courier, and MarketPilot creates a waybill and a tracking page. It is not a logistics company and does not book couriers. Connections to providers such as GIG Logistics, Kwik or Sendbox may come later; none exist today.',
  },
  {
    q: 'Will it work on my phone?',
    a: 'Yes. The website and dashboard are designed for phones first, and also work on tablets and computers.',
  },
];

export const roadmap = [
  {
    title: 'Public preview',
    status: 'Now',
    text: 'This website, the demonstration dashboard and proposed pricing, shared so we can gather feedback.',
  },
  {
    title: 'Accounts and core tools',
    status: 'Next',
    text: 'Sign-up and login, then orders, products, stock levels and payment records.',
  },
  {
    title: 'Delivery and waybills',
    status: 'Now',
    text: 'Record delivery details on an order, print a waybill, update the delivery status and share a tracking link. Courier booking through GIG Logistics, Kwik or Sendbox may come later and is not available yet.',
  },
  {
    title: 'Subscriptions',
    status: 'Now',
    text: 'Paid plans are paid with Paystack, once per month (30 days per payment, no auto-renew).',
  },
  {
    title: 'Online store and rider link',
    status: 'Now',
    text: 'Share a store link. Customers order and pay you directly by bank transfer. Send a rider a link to update the delivery with no sign-in. Online card payment inside the store and courier booking are not available yet.',
  },
  {
    title: 'AI assistant and expansion',
    status: 'Later',
    text: 'The AI Business Assistant, plus support for more countries and currencies.',
  },
];
