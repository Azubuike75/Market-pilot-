import { useMemo, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { Link } from '../../lib/router.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { formatDate, formatNaira, orderRef } from '../../lib/format.js';
import { DELIVERY_PERIODS, DELIVERY_METHODS, PAY_STATE_LABEL, PAY_STATE_TONE, TRANSPORT_VIEWS, bookingLabel, bookingTone, courierBalance, courierPayState, deliveryFinancials, methodLabel, periodRange, providerTotals, statusLabel, statusTone, summarizeDeliveries } from '../../lib/delivery.js';

export default function Deliveries() {
  const { data, loading, error } = useWorkspaceContext();
  const [period, setPeriod] = useState('this_month');
  const [filter, setFilter] = useState('all');
  const [method, setMethod] = useState('');

  const orders = data?.orders ?? [];
  const deliveries = data?.deliveries ?? [];
  const orderById = useMemo(() => Object.fromEntries(orders.map((o) => [o.id, o])), [orders]);
  const sum = useMemo(() => summarizeDeliveries(deliveries, orders, periodRange(period)), [deliveries, orders, period]);

  const view = TRANSPORT_VIEWS.find((v) => v.id === filter);
  // Cancelled orders need no transport.
  const list = deliveries.filter((d) => {
    const o = orderById[d.order_id];
    return o && o.status !== 'cancelled' && view.match(d) && (!method || d.method === method);
  });

  return (
    <>
      <PageTitle title="Transport Centre" subtitle="Your riders, transport companies and couriers in one place. You book the courier yourself, then record it here. Nothing is booked or paid for you." />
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
                <p className="stat__label">Courier costs</p>
                <p className="stat__value">{formatNaira(sum.rider_cost)}</p>
                <p className="stat__hint">{formatNaira(sum.rider_paid)} paid · {formatNaira(sum.rider_unpaid)} still to pay</p>
              </article>
              <article className="stat">
                <p className="stat__label">Delivery margin</p>
                <p className="stat__value">{formatNaira(sum.margin)}</p>
                <p className="stat__hint">{sum.margin_incomplete_count > 0 ? `${sum.margin_incomplete_count} with no rider payment entered yet` : 'Charged minus rider payment'}</p>
              </article>
              <article className="stat">
                <p className="stat__label">Deliveries</p>
                <p className="stat__value">{sum.count}</p>
                <p className="stat__hint">{sum.failed_or_returned} failed or returned{sum.unbooked > 0 ? ` · ${sum.unbooked} not booked yet` : ''}</p>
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
                {providerTotals(deliveries, orders).length > 0 && (
                  <section className="card panel">
                    <h2 style={{ fontSize: '1.1rem' }}>Riders and companies (all time)</h2>
                    <ul className="rows">
                      {providerTotals(deliveries, orders).map((p) => (
                        <li key={p.name} className="rowcard__sub">
                          <strong>{p.name}</strong>: {p.jobs} job{p.jobs === 1 ? '' : 's'} · cost {formatNaira(p.cost)} · you owe {formatNaira(p.owed)}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <div className="chips" role="group" aria-label="Filter by status">
                  {TRANSPORT_VIEWS.map((v) => (
                    <button key={v.id} type="button" className={`chip ${filter === v.id ? 'is-active' : ''}`.trim()} aria-pressed={filter === v.id} onClick={() => setFilter(v.id)}>{v.label}</button>
                  ))}
                </div>
                <div className="chips" role="group" aria-label="Filter by method">
                  {[{ id: '', label: 'Any method' }, ...DELIVERY_METHODS].map((m) => (
                    <button key={m.id} type="button" className={`chip ${method === m.id ? 'is-active' : ''}`.trim()} aria-pressed={method === m.id} onClick={() => setMethod(m.id)}>{m.label}</button>
                  ))}
                </div>
                {list.length === 0 ? (
                  <p className="empty-note">No deliveries match these filters.</p>
                ) : (
                  <ul className="rows">
                    {list.map((d) => {
                      const o = orderById[d.order_id];
                      const fin = deliveryFinancials(d, o);
                      return (
                        <li key={d.id} className="card rowcard">
                          <div className="order__head" style={{ padding: 0 }}>
                            <span className="order__who">
                              <strong>{d.recipient_name}</strong>
                              <span>{orderRef(o.id)} · {[d.city, d.state].filter(Boolean).join(', ') || 'No city'}</span>
                            </span>
                            <span className="order__sum">
                              <Badge tone={statusTone(d.status)}>{statusLabel(d.status)}</Badge>
                              <Badge tone={bookingTone(d)}>{bookingLabel(d)}</Badge>
                              <Badge tone={PAY_STATE_TONE[courierPayState(d)]}>{PAY_STATE_LABEL[courierPayState(d)]}</Badge>
                              <span className="rowcard__sub">{d.waybill_no || 'No waybill yet'}</span>
                            </span>
                          </div>
                          <span className="rowcard__sub">
                            {[methodLabel(d.method), d.courier_name, d.courier_phone, d.driver_name && `Driver ${d.driver_name}`, d.driver_phone, d.booking_ref && `Booking ${d.booking_ref}`, d.tracking_number && `Tracking ${d.tracking_number}`].filter(Boolean).join(' · ')}
                          </span>
                          <span className="rowcard__sub">
                            {fin.rider_cost === null ? 'Cost not entered' : `Cost ${formatNaira(fin.rider_cost)} · paid ${formatNaira(fin.courier_paid)} · owed ${formatNaira(courierBalance(d))} · margin ${formatNaira(fin.delivery_margin)}`}
                          </span>
                          <span className="rowcard__sub">
                            {['From ' + (d.pickup_address || 'shop address'), 'To ' + ([d.address, d.city, d.state].filter(Boolean).join(', '))].join(' → ')}
                          </span>
                          {(d.courier_tracking_url && /^https?:\/\//i.test(d.courier_tracking_url)) && <a className="linkbtn" href={d.courier_tracking_url} target="_blank" rel="noreferrer noopener">Courier tracking</a>}
                          {d.waybill_file && <span className="rowcard__sub">Courier waybill attached</span>}
                          {(d.past_attempts ?? []).map((p) => (
                            <span key={p.replaced_at} className="rowcard__sub">
                              Earlier attempt: {p.courier}{p.reference ? ` · Ref ${p.reference}` : ''}{p.cost != null ? ` · ${formatNaira(p.cost)} ${p.paid_amount != null ? `(paid ${formatNaira(p.paid_amount)})` : p.paid ? '(paid)' : '(not paid)'}` : ''}
                            </span>
                          ))}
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
