import Badge from '../ui/Badge.jsx';
import { money, PERIODS, PRICE_FLAGS, productRankings, restockList } from '../../lib/insights.js';

function List({ title, rows, empty, render }) {
  return (
    <section className="card panel" aria-label={title}>
      <h3 className="panel__title">{title}</h3>
      {rows.length === 0 ? (
        <p className="empty-note">{empty}</p>
      ) : (
        <ul className="kv kv--lines">
          {rows.slice(0, 10).map((p) => (
            <li key={p.key}>
              <span>
                <strong>{p.name}</strong>
                {!p.active && <span className="kv__sub">Deleted product</span>}
              </span>
              {render(p)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ProductInsights({ data, period }) {
  const r = productRankings(data, period);
  const span = PERIODS[period].phrase;
  return (
    <>
      <List title={`Best sellers ${span}`} rows={r.bestSelling} empty="No sales in this period." render={(p) => <span>{p.units} sold · {money(p.revenue)}</span>} />
      <List title={`Highest gross profit ${span}`} rows={r.topProfit} empty="No sales with a cost price in this period." render={(p) => <strong>{money(p.profit)}</strong>} />
      <List title="Declining sales (30 days vs the 30 before)" rows={r.declining} empty="None found. A product needs 60 days of history and 5 earlier sales." render={(p) => <span>{p.units_prev_30} → {p.units_30}</span>} />
      <List title="Poor performers: no sales in 30 days" rows={r.slow} empty="None found among products at least 30 days old." render={(p) => <span>{p.stock} in stock</span>} />
      <List title="Prices to review" rows={r.priceReview} empty="No price problems found." render={(p) => <Badge tone={p.price_flag === 'loss' ? 'red' : 'amber'}>{PRICE_FLAGS[p.price_flag]}</Badge>} />
    </>
  );
}

export function RestockList({ data }) {
  const rows = restockList(data);
  return (
    <section className="card panel" aria-label="Restock recommendations">
      <h3 className="panel__title">What to restock</h3>
      <p className="panel__text">
        Suggested quantity = 21 days of sales at your recent rate, plus your “Warn me at” level, minus current stock.
        It needs 14 days of history and 3 separate sales. Days spent out of stock can make the rate look low.
      </p>
      {rows.length === 0 ? (
        <p className="empty-note">Nothing needs restocking right now.</p>
      ) : (
        <ul className="kv kv--lines">
          {rows.map((p) => (
            <li key={p.key}>
              <span>
                <strong>{p.name}</strong>
                <span className="kv__sub">
                  {p.stock} in stock · reorder level {p.reorder_at}
                  {p.days_left !== null && ` · about ${p.days_left} days left`}
                </span>
              </span>
              {p.suggested_qty !== null ? <strong>Order {p.suggested_qty}</strong> : <Badge tone="amber">Not enough history</Badge>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
