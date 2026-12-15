// Turns the figures from mp_insights() (supabase/phase2_analytics.sql) into plain-language
// reports and answers. No network, no React, no AI: every number comes from the database result.
const fmt = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 2 });

export const money = (v) => `${Number(v) < 0 ? '−' : ''}₦${fmt.format(Math.abs(Number(v)))}`;

export const PERIODS = {
  this_week: { label: 'This week', phrase: 'this week', versus: 'the same days last week' },
  this_month: { label: 'This month', phrase: 'this month', versus: 'the same days last month' },
  last_month: { label: 'Last month', phrase: 'last month', versus: 'the month before' },
  last_30: { label: 'Last 30 days', phrase: 'in the last 30 days', versus: 'the 30 days before' },
};

export const hasRecords = (data) => Boolean(data?.first_record);

const isEmpty = (t) => !t.sales && !t.expenses && !t.received;

// "up ₦500 (10%)", or null when there is nothing to compare with.
export function change(current, previous) {
  const diff = Math.round((current - previous) * 100) / 100;
  if (diff === 0) return 'unchanged';
  const pct = previous > 0 ? ` (${fmt.format(Math.round((Math.abs(diff) / previous) * 1000) / 10)}%)` : '';
  return `${diff > 0 ? 'up' : 'down'} ${money(Math.abs(diff))}${pct}`;
}

export const canCompare = (p) => !isEmpty(p.previous);

const sold = (data, key) =>
  data.products.map((p) => ({ ...p, ...p.periods[key] })).filter((p) => p.units > 0);

export function productRankings(data, key = 'last_30') {
  const items = sold(data, key);
  return {
    bestSelling: [...items].sort((a, b) => b.units - a.units),
    // Products without a cost price are left out: their profit is unknown.
    topProfit: items.filter((p) => p.profit !== 0 || p.uncosted === 0).sort((a, b) => b.profit - a.profit),
    slow: data.products.filter((p) => p.no_recent_sales),
    declining: data.products.filter((p) => p.declining),
    priceReview: data.products.filter((p) => p.price_flag),
  };
}

export const PRICE_FLAGS = {
  loss: 'Selling at or below cost price',
  thin: 'Margin under 10%',
  no_cost: 'No cost price, so profit is unknown',
};

export const restockList = (data) =>
  data.products
    .filter((p) => p.needs_restock)
    .sort((a, b) => (a.days_left ?? (a.stock === 0 ? 0 : 999)) - (b.days_left ?? (b.stock === 0 ? 0 : 999)));

const restockLine = (p) => {
  const qty = p.suggested_qty !== null ? `order about ${p.suggested_qty}` : 'not enough sales history to suggest a quantity';
  const days = p.days_left !== null ? `, about ${p.days_left} days left` : '';
  return `${p.name}: ${p.stock} in stock${days}; ${qty}.`;
};

// Why net profit moved: it is sales minus cost of goods minus expenses, so those three explain it fully.
export function profitDrivers(data, key) {
  const p = data.periods[key];
  const { current: c, previous: v } = p;
  const lines = [`Sales ${change(c.sales, v.sales)}.`, `Cost of goods sold ${change(c.cogs, v.cogs)}.`,
    `Operating expenses ${change(c.expenses, v.expenses)}.`];
  const expenseUp = p.expense_items.filter((e) => e.amount > e.previous)
    .sort((a, b) => b.amount - b.previous - (a.amount - a.previous)).slice(0, 3);
  expenseUp.forEach((e) => lines.push(`Expense “${e.label}” ${change(e.amount, e.previous)}.`));
  data.products
    .map((x) => ({ name: x.name, ...x.periods[key] }))
    .filter((x) => x.profit < x.prev_profit)
    .sort((a, b) => a.profit - a.prev_profit - (b.profit - b.prev_profit))
    .slice(0, 3)
    .forEach((x) => lines.push(`Gross profit from ${x.name} ${change(x.profit, x.prev_profit)}.`));
  return lines;
}

export function dataGaps(data, key) {
  const p = data.periods[key];
  const gaps = [];
  if (p.current.uncosted_sales > 0) {
    gaps.push(`${money(p.current.uncosted_sales)} of sales have no cost price, so profit is overstated. Add cost prices on the Products page (this affects new orders only).`);
  }
  if (!p.current.expenses) gaps.push(`No expenses are recorded ${PERIODS[key].phrase}, so net profit may be too high.`);
  if (!canCompare(p)) gaps.push(`There are no records for ${PERIODS[key].versus}, so no comparison is made.`);
  else if (data.first_record > p.previous.from) gaps.push('Your records start partway through the comparison period, so treat changes with care.');
  return gaps;
}

export function warnings(data, key) {
  const { current: c, previous: v } = data.periods[key];
  const out = [];
  if (c.net_profit < 0) out.push(`You made an estimated loss of ${money(-c.net_profit)} ${PERIODS[key].phrase}.`);
  if (canCompare(data.periods[key]) && c.net_profit < v.net_profit) out.push(`Estimated net profit is ${change(c.net_profit, v.net_profit)} against ${PERIODS[key].versus}.`);
  if (data.outstanding.total > 0) out.push(`Customers owe you ${money(data.outstanding.total)} in total.`);
  if (data.cancelled_with_payments > 0) out.push(`${money(data.cancelled_with_payments)} is recorded against cancelled orders. Refund it, or remove the payment record if it was a mistake.`);
  const out0 = data.products.filter((p) => p.active && p.stock === 0).length;
  if (out0) out.push(`${out0} ${out0 === 1 ? 'product is' : 'products are'} out of stock.`);
  const loss = data.products.filter((p) => p.price_flag === 'loss').map((p) => p.name);
  if (loss.length) out.push(`Priced at or below cost: ${loss.join(', ')}.`);
  return out;
}

export function opportunities(data) {
  const r = productRankings(data);
  const out = [];
  if (data.outstanding.customers[0]) {
    const d = data.outstanding.customers[0];
    out.push(`Follow up with ${d.name}, who owes ${money(d.balance)}.`);
  }
  const restock = restockList(data);
  if (restock.length) out.push(`Restock ${restock.slice(0, 3).map((p) => p.name).join(', ')} to avoid missed sales.`);
  if (r.topProfit[0]?.profit > 0) out.push(`${r.topProfit[0].name} earned the most gross profit in 30 days (${money(r.topProfit[0].profit)}). Keep it available.`);
  if (r.slow.length) out.push(`Not sold in 30 days: ${r.slow.slice(0, 4).map((p) => p.name).join(', ')}. Consider a promotion or buying less.`);
  const thin = data.products.filter((p) => p.price_flag === 'thin');
  if (thin.length) out.push(`Review prices for ${thin.slice(0, 4).map((p) => p.name).join(', ')}: margin is under 10%.`);
  return out;
}

export function buildReport(data, key) {
  if (!hasRecords(data)) {
    return [{ title: 'Not enough data yet', lines: ['Record some orders or expenses and your report will appear here.'] }];
  }
  const p = data.periods[key];
  const c = p.current;
  const { phrase, versus } = PERIODS[key];
  const cmp = canCompare(p);
  const top = productRankings(data, key).bestSelling.slice(0, 3);
  const expenses = p.expense_items.filter((e) => e.amount > 0);
  return [
    { title: 'Performance', lines: [
      `Sales ${phrase}: ${money(c.sales)} from ${c.orders} ${c.orders === 1 ? 'order' : 'orders'}.`,
      `Gross profit ${money(c.gross_profit)} (sales less ${money(c.cogs)} cost of goods).`,
      `Estimated net profit ${money(c.net_profit)} after ${money(c.expenses)} of expenses.`,
      `Payments received: ${money(c.received)}. This is cash recorded, not the same as sales.`,
    ] },
    cmp && { title: `Changes against ${versus}`, lines: [`Net profit ${change(c.net_profit, p.previous.net_profit)}.`, ...profitDrivers(data, key)] },
    { title: 'Expense patterns', lines: expenses.length
      ? expenses.slice(0, 5).map((e) => `${e.label}: ${money(e.amount)}${cmp ? `, ${change(e.amount, e.previous)}` : ''}.`)
      : ['No expenses recorded.'] },
    { title: 'Sales trends', lines: [
      cmp ? `Sales ${change(c.sales, p.previous.sales)} against ${versus}.` : 'No earlier period to compare yet.',
      ...top.map((t) => `${t.name}: ${t.units} sold, ${money(t.revenue)}.`),
    ] },
    { title: 'Potential problems', lines: warnings(data, key) },
    { title: 'Opportunities', lines: opportunities(data) },
    { title: 'Missing or limited data', lines: dataGaps(data, key) },
  ].filter((s) => s && s.lines.length);
}

export const SUGGESTED_QUESTIONS = [
  'How much profit did I make this month?',
  'What are my biggest expenses?',
  'Which products generate the most profit?',
  'Which customers owe me money?',
  'What should I restock?',
  'Why has my profit decreased?',
];

const periodFrom = (q) => {
  if (/last month/.test(q)) return 'last_month';
  if (/week/.test(q) && !/last week/.test(q)) return 'this_week';
  if (/30 days/.test(q)) return 'last_30';
  return 'this_month';
};

// The built-in assistant: recognises common questions. It never guesses a figure.
export function answerQuestion(question, data) {
  const q = question.toLowerCase();
  if (!hasRecords(data)) return ['There are no records yet. Add products, orders and expenses first.'];
  if (/today|yesterday|last week|last year|this year|quarter|january|february|march|april|\bmay \d|june|july|august|september|october|november|december/.test(q)) {
    return ['I can answer for this week, this month, last month or the last 30 days. Please ask about one of those.'];
  }
  const key = periodFrom(q);
  const p = data.periods[key];
  const { phrase, versus } = PERIODS[key];
  const r = productRankings(data, /week|month|30 days/.test(q) ? key : 'last_30');
  const span = /week|month|30 days/.test(q) ? phrase : 'in the last 30 days';
  const list = (rows, empty) => (rows.length ? rows : [empty]);

  if (/owe|owing|debt|outstanding|unpaid/.test(q)) {
    const d = data.outstanding.customers;
    return d.length
      ? [`Customers owe you ${money(data.outstanding.total)} as of today.`,
        ...d.slice(0, 10).map((x) => `${x.name}: ${money(x.balance)} (oldest order ${x.oldest}).`),
        ...(d.length > 10 ? [`Plus ${d.length - 10} more on the Payments page.`] : [])]
      : ['No customer owes you money on recorded orders.'];
  }
  if (/restock|re-stock|reorder|re-order|running (low|out)|buy more/.test(q)) {
    return list(restockList(data).map(restockLine), 'Nothing needs restocking right now.');
  }
  if (/why|decrease|drop|fall|fell|changed|went down|declin.*profit/.test(q) && /profit/.test(q)) {
    if (!canCompare(p)) return [`There are no records for ${versus}, so I cannot compare.`];
    const { current: c, previous: v } = p;
    const head = c.net_profit < v.net_profit
      ? `Net profit ${phrase} is ${money(c.net_profit)}, ${change(c.net_profit, v.net_profit)} against ${versus}.`
      : `Net profit has not decreased: it is ${money(c.net_profit)}, ${change(c.net_profit, v.net_profit)} against ${versus}.`;
    return [head, ...profitDrivers(data, key), ...dataGaps(data, key)];
  }
  if (/expense|spend|spent|cost me/.test(q)) {
    const e = p.expense_items.filter((x) => x.amount > 0);
    return e.length
      ? [`Expenses ${phrase} total ${money(p.current.expenses)}.`, ...e.slice(0, 5).map((x) => `${x.label}: ${money(x.amount)}.`)]
      : [`No expenses are recorded ${phrase}.`];
  }
  if (/price/.test(q)) return list(r.priceReview.map((x) => `${x.name}: ${PRICE_FLAGS[x.price_flag]}.`), 'No price problems found.');
  if (/declin|slowing/.test(q)) return list(r.declining.map((x) => `${x.name}: ${x.units_30} sold in 30 days, ${x.units_prev_30} in the 30 before.`), 'No product meets the declining-sales test. It needs 60 days of history.');
  if (/poor|worst|slow|not selling/.test(q)) return list(r.slow.map((x) => `${x.name}: no sales in 30 days, ${x.stock} in stock.`), 'Every established product in stock has sold in the last 30 days.');
  if (/best.?sell|sell(s|ing)? (the )?(most|best)|popular/.test(q)) {
    return list(r.bestSelling.slice(0, 5).map((x) => `${x.name}: ${x.units} sold ${span}, ${money(x.revenue)}.`), `No sales recorded ${span}.`);
  }
  if (/product|item/.test(q) && /profit/.test(q)) {
    return list(r.topProfit.slice(0, 5).map((x) => `${x.name}: ${money(x.profit)} gross profit ${span}.`), `No sales with a cost price ${span}.`);
  }
  if (/profit|loss/.test(q)) {
    const c = p.current;
    return [`Estimated net profit ${phrase}: ${money(c.net_profit)}.`,
      `Sales ${money(c.sales)}, less cost of goods ${money(c.cogs)}, gives gross profit ${money(c.gross_profit)}. Less expenses ${money(c.expenses)}.`,
      ...dataGaps(data, key)];
  }
  if (/received|collected|cash|paid me/.test(q)) return [`Payments received ${phrase}: ${money(p.current.received)}.`];
  if (/sales|sold|revenue/.test(q)) return [`Sales ${phrase}: ${money(p.current.sales)} from ${p.current.orders} orders.`];
  return ['I cannot answer that one yet. Try asking about profit, sales, expenses, payments received, who owes you, products or restocking.'];
}
