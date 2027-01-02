import { canCompare, change, money, PERIODS } from '../../lib/insights.js';

const CARDS = [
  ['sales', 'Order value', 'Booked orders, paid or not. Not cash.', true],
  ['cogs', 'Cost of goods sold', 'From cost price at time of sale', false],
  ['gross_profit', 'Gross profit', 'Order value less cost of goods', true],
  ['expenses', 'Operating expenses', 'What you recorded spending', false],
  ['net_profit', 'Estimated net profit', 'Gross profit less expenses', true],
  ['received', 'Cash received', 'Payments actually recorded', true],
];

export default function Summary({ data, period }) {
  const p = data.periods[period];
  const compare = canCompare(p);
  return (
    <div className="stats stats--insights">
      {CARDS.map(([key, title, hint, upIsGood]) => {
        const diff = p.current[key] - p.previous[key];
        return (
          <article className="stat" key={key}>
            <p className="stat__label">{title}</p>
            <p className="stat__value">{money(p.current[key])}</p>
            {compare && (
              <p className={`trendtext ${diff === 0 ? '' : diff > 0 === upIsGood ? 'trendtext--good' : 'trendtext--bad'}`}>
                {change(p.current[key], p.previous[key])}
              </p>
            )}
            <p className="stat__hint">{hint}</p>
          </article>
        );
      })}
      <article className="stat">
        <p className="stat__label">Outstanding from customers</p>
        <p className="stat__value">{money(data.outstanding.total)}</p>
        <p className="stat__hint">All unpaid balances as of today</p>
      </article>
      <p className="stat__hint stats__note">
        {PERIODS[period].label}: {p.current.from} to {p.current.to}
        {compare ? `, compared with ${p.previous.from} to ${p.previous.to}.` : '. No earlier records to compare.'}
      </p>
    </div>
  );
}
