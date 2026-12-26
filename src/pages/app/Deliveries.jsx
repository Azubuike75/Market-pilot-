import { useMemo, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { Link } from '../../lib/router.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { formatDate, formatNaira, orderRef } from '../../lib/format.js';
import { DELIVERY_PERIODS, DELIVERY_STATUSES, periodRange, statusLabel, statusTone, summarizeDeliveries } from '../../lib/delivery.js';

export default function Deliveries() {
  const { data, loading, error } = useWorkspaceContext();
  const [period, setPeriod] = useState('this_month');
  const [filter, setFilter] = useState('all');

  const orders = data?.orders ?? [];
  const deliveries = data?.deliveries ?? [];
  const orderById = useMemo(() => Object.fromEntries(orders.map((o) => [o.id, o])), [orders]);
  const sum = useMemo(() => summarizeDeliveries(deliveries, orders, periodRange(period)), [deliveries, orders, period]);

  const list = deliveries.filter((d) => {
    const o = orderById[d.order_id];
    if (!o) return false;
    if (filter === 'all') return true;
    if (filter === 'draft') return d.status === 'draft';
    return d.status === filter;
  });

  return (
    <>
      <PageTitle title="Deliveries" subtitle="Waybills, delivery status and delivery money, kept apart from product sales." />
      <LoadState loading={loading} error={error}>
        {data?.deliveryError ? (
          <Notice tone="warning" title="Delivery is not set up yet">
            In Supabase, open SQL Editor, paste <code>supabase/phase2_5_delivery.sql</code> and run it once. Nothing else changes.
          </Notice>
        ) : (
          <>
            <div className="chips" role="group" aria-label="Period">
              {DELIVERY_PERIODS.map((p) => (
                <button key={p.id} type="button" className={`chip ${period === p.id ? 'is-active' : ''}`.trim()} aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</button>
              ))}
            </div>

            <div className="stats stats--two">
              <article className="stat">
                <p className="stat__label">Delivery charged</p>
                <p className="stat__value">{formatNaira(sum.charged)}</p>
                <p className="stat__hint">{formatNaira(sum.collected)} received · {formatNaira(sum.not_collected)} not yet</p>
              </article>
              <article className="stat">
                <p className="stat__label">Rider payments</p>
                <p className="stat__value">{formatNaira(sum.rider_cost)}</p>
                <p className="stat__hint">{formatNaira(sum.rider_unpaid)} still to pay</p>
              </article>
              <article className="stat">
                <p className="stat__label">Delivery margin</p>
                <p className="stat__value">{formatNaira(sum.margin)}</p>
                <p className="stat__hint">{sum.margin_incomplete_count > 0 ? `${sum.margin_incomplete_count} with no rider payment entered yet` : 'Charged minus rider payment'}</p>
              </article>
              <article className="stat">
                <p className="stat__label">Deliveries</p>
                <p className="stat__value">{sum.count}</p>
                <p className="stat__hint">{sum.failed_or_returned} failed or returned</p>
              </article>
            </div>
            <p className="delivery__note">Counted by the day each order was confirmed for delivery, in Lagos time. Cancelled orders are left out. These figures are separate from product sales and product profit in Insights.</p>

            {deliveries.length === 0 ? (
              <section className="card panel empty">
                <h2>No deliveries yet</h2>
                <p>Open an order and choose “Add delivery details”. Confirming it creates the waybill.</p>
                <div><Link to="/app/orders" className="btn btn--primary">Go to orders</Link></div>
              </section>
            ) : (
              <>
                <div className="chips" role="group" aria-label="Filter by status">
                  {[['all', 'All'], ['draft', 'Not confirmed'], ...DELIVERY_STATUSES.map((s) => [s.id, s.label])].map(([id, label]) => (
                    <button key={id} type="button" className={`chip ${filter === id ? 'is-active' : ''}`.trim()} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
                  ))}
                </div>
                {list.length === 0 ? (
                  <p className="empty-note">No deliveries with this status.</p>
                ) : (
                  <ul className="rows">
                    {list.map((d) => {
                      const o = orderById[d.order_id];
                      return (
                        <li key={d.id} className="card rowcard">
                          <div className="order__head" style={{ padding: 0 }}>
                            <span className="order__who">
                              <strong>{d.recipient_name}</strong>
                              <span>{orderRef(o.id)} · {[d.city, d.state].filter(Boolean).join(', ') || 'No city'}</span>
                            </span>
                            <span className="order__sum">
                              <Badge tone={statusTone(d.status)}>{statusLabel(d.status)}</Badge>
                              <span className="rowcard__sub">{d.waybill_no || 'No waybill yet'}</span>
                            </span>
                          </div>
                          <div className="rowcard__side">
                            <span className="rowcard__sub">Charged {formatNaira(d.delivery_fee)}{d.expected_date ? ` · expected ${formatDate(d.expected_date)}` : ''}</span>
                            <Link to={`/app/orders#order-${o.id}`} className="linkbtn">Open order</Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </LoadState>
    </>
  );
}
