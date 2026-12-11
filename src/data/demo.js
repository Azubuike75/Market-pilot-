// DEMONSTRATION DATA ONLY. Nothing here comes from a real business.
// Names, amounts and products are invented to show how the dashboard will look.

export const DEMO_NOTICE = 'Demonstration data';
export const DEMO_BUSINESS = 'Demo Provisions Store';

const WEEK = [
  { label: 'Mon', value: 142500 },
  { label: 'Tue', value: 168000 },
  { label: 'Wed', value: 151200 },
  { label: 'Thu', value: 189400 },
  { label: 'Fri', value: 236800 },
  { label: 'Sat', value: 274300 },
  { label: 'Sun', value: 118900 },
];

const MONTH = Array.from({ length: 30 }, (_, i) => {
  const wave = Math.sin(i * 0.9) * 22000 + Math.cos(i * 0.37) * 14000;
  const trend = i * 1900;
  const weekend = i % 7 === 5 || i % 7 === 6 ? 38000 : 0;
  return { label: String(i + 1), value: Math.round((118000 + trend + wave + weekend) / 100) * 100 };
});

const YEAR = [
  ['Jan', 3120000],
  ['Feb', 3380000],
  ['Mar', 3650000],
  ['Apr', 3510000],
  ['May', 3940000],
  ['Jun', 4120000],
  ['Jul', 3980000],
  ['Aug', 4410000],
  ['Sep', 4560000],
  ['Oct', 4720000],
  ['Nov', 4980000],
  ['Dec', 5240000],
].map(([label, value]) => ({ label, value }));

// A dashed "previous period" comparison line, generated deterministically.
const withPrevious = (series) =>
  series.map((point, i) => ({
    ...point,
    previous: Math.round((point.value * (0.8 + 0.07 * Math.sin(i * 1.3))) / 100) * 100,
  }));

const INVENTORY = [
  { name: 'Peak milk tin 400g', stock: 6, reorderAt: 24 },
  { name: 'Golden Penny spaghetti, carton', stock: 3, reorderAt: 10 },
  { name: 'Ankara print, 6 yards', stock: 9, reorderAt: 15 },
  { name: 'Type-C phone charger', stock: 5, reorderAt: 20 },
  { name: 'Dettol liquid 500ml', stock: 14, reorderAt: 12 },
  { name: 'Indomie noodles, carton', stock: 164, reorderAt: 20 },
  { name: 'Bottled water 75cl, pack', stock: 480, reorderAt: 40 },
  { name: 'Vegetable oil 5L', stock: 22, reorderAt: 15 },
  { name: 'Rice 50kg bag', stock: 17, reorderAt: 10 },
  { name: 'Toothpaste 120g', stock: 212, reorderAt: 30 },
];

const TRANSACTIONS = [
  { id: 'MP-1042', customer: 'Adaeze Okafor', method: 'Bank transfer', amount: 48500, status: 'Paid', when: 'Today, 10:42' },
  { id: 'MP-1041', customer: 'Tunde Bakare', method: 'POS', amount: 12800, status: 'Paid', when: 'Today, 09:15' },
  { id: 'MP-1040', customer: 'Ngozi Eze', method: 'Bank transfer', amount: 96000, status: 'Pending', when: 'Yesterday' },
  { id: 'MP-1039', customer: 'Ibrahim Musa', method: 'Cash', amount: 7400, status: 'Paid', when: 'Yesterday' },
  { id: 'MP-1038', customer: 'Funke Adeyemi', method: 'Card', amount: 23150, status: 'Paid', when: 'Yesterday' },
  { id: 'MP-1037', customer: 'Chinedu Obi', method: 'Card', amount: 31900, status: 'Failed', when: '2 days ago' },
  { id: 'MP-1036', customer: 'Amina Bello', method: 'Cash', amount: 15600, status: 'Paid', when: '2 days ago' },
];

export function getDemoData() {
  const series = {
    week: withPrevious(WEEK),
    month: withPrevious(MONTH),
    year: withPrevious(YEAR),
  };

  const totalSales = MONTH.reduce((sum, p) => sum + p.value, 0);
  const totalOrders = MONTH.reduce((sum, p) => sum + Math.round(p.value / 15500), 0);
  const estimatedProfit = Math.round(totalSales * 0.24);
  const availableUnits = INVENTORY.reduce((sum, item) => sum + item.stock, 0);

  const lowStock = INVENTORY.filter((item) => item.stock <= item.reorderAt).sort(
    (a, b) => a.stock / a.reorderAt - b.stock / b.reorderAt,
  );

  return {
    business: DEMO_BUSINESS,
    stats: {
      totalSales: { value: totalSales, delta: 12.4 },
      totalOrders: { value: totalOrders, delta: 8.1 },
      inventory: { value: availableUnits, products: INVENTORY.length, delta: -3.2 },
      estimatedProfit: { value: estimatedProfit, delta: 9.6 },
    },
    series,
    transactions: TRANSACTIONS,
    inventory: INVENTORY,
    lowStock,
  };
}
