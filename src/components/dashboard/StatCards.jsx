import Icon from '../ui/Icon.jsx';
import { formatNaira, formatNumber } from '../../lib/format.js';

function Delta({ value }) {
  if (value === null || value === undefined) return null;
  const up = value >= 0;
  return (
    <span className={`delta ${up ? 'delta--up' : 'delta--down'}`}>
      <Icon name={up ? 'trendUp' : 'trendDown'} size={14} />
      {up ? '+' : '−'}
      {Math.abs(value)}%
    </span>
  );
}

export default function StatCards({ stats }) {
  const items = stats
    ? [
        { icon: 'orders', label: 'Order value', value: formatNaira(stats.totalSales.value), delta: stats.totalSales.delta, hint: 'Last 30 days, paid or not' },
        ...(stats.cashReceived ? [{ icon: 'payments', label: 'Cash received', value: formatNaira(stats.cashReceived.value), delta: stats.cashReceived.delta, hint: 'Payments recorded, last 30 days' }] : []),
        { icon: 'orders', label: 'Total orders', value: formatNumber(stats.totalOrders.value), delta: stats.totalOrders.delta, hint: 'Last 30 days' },
        { icon: 'inventory', label: 'Available inventory', value: `${formatNumber(stats.inventory.value)} units`, delta: stats.inventory.delta, hint: `${stats.inventory.products} products` },
        { icon: 'analytics', label: 'Estimated profit', value: formatNaira(stats.estimatedProfit.value), delta: stats.estimatedProfit.delta, hint: '30-day estimate' },
      ]
    : null;

  return (
    <div className="stats">
      {(items || [0, 1, 2, 3, 4]).map((item, i) =>
        items ? (
          <article className="stat" key={item.label}>
            <div className="stat__top">
              <span className="stat__icon">
                <Icon name={item.icon} size={18} />
              </span>
              <Delta value={item.delta} />
            </div>
            <p className="stat__label">{item.label}</p>
            <p className="stat__value">{item.value}</p>
            <p className="stat__hint">{item.hint}</p>
          </article>
        ) : (
          <div className="stat skeleton" key={i} style={{ height: 132 }} />
        ),
      )}
    </div>
  );
}
