// CSV export. Cells that start with = + - @ are prefixed with a quote so a spreadsheet never runs them as a formula.
const cell = (v) => {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (columns, rows) =>
  [columns.map((c) => cell(c.label)).join(','), ...rows.map((r) => columns.map((c) => cell(typeof c.value === 'function' ? c.value(r) : r[c.value])).join(','))].join('\r\n');

// The four files offered in Settings. Money is plain numbers (no symbols) so spreadsheets can add it up.
export function exportSets({ orders, products, payments, expenses, branches = [] }) {
  const bname = (id) => branches.find((b) => b.id === id)?.name || '';
  const paid = (o) => payments.filter((p) => p.order_id === o.id).reduce((s, p) => s + Number(p.amount), 0);
  return {
    orders: toCsv(
      [
        { label: 'Date', value: (o) => String(o.created_at).slice(0, 10) },
        { label: 'Customer', value: 'customer_name' },
        { label: 'Phone', value: 'customer_phone' },
        { label: 'Status', value: 'status' },
        { label: 'Source', value: (o) => o.source || 'manual' },
        { label: 'Branch', value: (o) => bname(o.branch_id) },
        { label: 'Total', value: 'total' },
        { label: 'Paid', value: paid },
        { label: 'Balance', value: (o) => (o.status === 'cancelled' ? 0 : Math.max(0, Number(o.total) - paid(o))) },
      ],
      orders,
    ),
    products: toCsv(
      [
        { label: 'Name', value: 'name' },
        { label: 'Category', value: 'category' },
        { label: 'Price', value: 'price' },
        { label: 'Cost price', value: 'cost_price' },
        { label: 'In stock', value: 'stock' },
        { label: 'Reorder at', value: 'reorder_at' },
      ],
      products,
    ),
    payments: toCsv(
      [
        { label: 'Date', value: (p) => String(p.paid_at).slice(0, 10) },
        { label: 'Order', value: (p) => (orders.find((o) => o.id === p.order_id)?.customer_name || '') },
        { label: 'Amount', value: 'amount' },
        { label: 'Method', value: 'method' },
        { label: 'Note', value: 'note' },
      ],
      payments,
    ),
    expenses: toCsv(
      [
        { label: 'Date', value: 'spent_on' },
        { label: 'Item', value: 'label' },
        { label: 'Amount', value: 'amount' },
      ],
      expenses,
    ),
  };
}
