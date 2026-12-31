import { useEffect, useMemo, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import OrderForm from '../../components/app/OrderForm.jsx';
import OrderCard from '../../components/app/OrderCard.jsx';
import Button from '../../components/ui/Button.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { useRouter } from '../../lib/router.jsx';
import { orderPayment } from '../../lib/analytics.js';

const FILTERS = [
  ['all', 'All'],
  ['new', 'New'],
  ['packed', 'Packed'],
  ['delivered', 'Delivered'],
  ['unpaid', 'Unpaid'],
  ['to_deliver', 'To deliver'],
  ['cancelled', 'Cancelled'],
];

export default function Orders() {
  const { data, loading, error, reload } = useWorkspaceContext();
  const { hash, navigate } = useRouter();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState('all');
  // The "+" button on phones opens the form through #new.
  useEffect(() => {
    if (hash === '#new') setAdding(true);
  }, [hash]);
  const close = () => {
    setAdding(false);
    if (hash === '#new') navigate('/app/orders', { replace: true });
  };

  const orders = data?.orders ?? [];
  const payments = data?.payments ?? [];
  const deliveryByOrder = useMemo(() => Object.fromEntries((data?.deliveries ?? []).map((d) => [d.order_id, d])), [data?.deliveries]);

  const shown = useMemo(
    () =>
      orders.filter((o) => {
        if (filter === 'all') return true;
        if (filter === 'to_deliver') {
          const d = deliveryByOrder[o.id];
          return o.status !== 'cancelled' && d && ['awaiting_dispatch', 'ready_for_pickup', 'dispatched', 'in_transit'].includes(d.status);
        }
        if (filter === 'unpaid') return o.status !== 'cancelled' && orderPayment(o, payments).balance > 0;
        return o.status === filter;
      }),
    [orders, payments, filter, deliveryByOrder],
  );

  return (
    <>
      <PageTitle
        title="Orders"
        subtitle="Record an order, then track who has paid."
        action={!adding && <Button onClick={() => setAdding(true)}>New order</Button>}
      />
      {adding && (
        <OrderForm
          products={data?.products ?? []}
          branches={data?.branches ?? []}
          restricted={Boolean(data?.myBranch)}
          onCancel={close}
          onDone={async () => {
            close();
            await reload();
          }}
        />
      )}
      <LoadState loading={loading} error={error}>
        {orders.length === 0 ? (
          !adding && (
            <section className="card panel empty">
              <h2>No orders yet</h2>
              <p>When you record an order, its stock is taken off automatically and you can track payment.</p>
              <div><Button onClick={() => setAdding(true)}>Record your first order</Button></div>
            </section>
          )
        ) : (
          <>
            <div className="chips" role="group" aria-label="Filter orders">
              {FILTERS.map(([id, label]) => (
                <button key={id} type="button" className={`chip ${filter === id ? 'is-active' : ''}`.trim()} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                  {label}
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <p className="empty-note">No orders match this filter.</p>
            ) : (
              <ul className="rows">
                {shown.map((o) => (
                  <OrderCard key={o.id} order={o} payments={payments} branches={data?.branches ?? []} canAssign={!data?.myBranch} delivery={deliveryByOrder[o.id] ?? null} business={data?.business} deliveryError={data?.deliveryError} onChanged={reload} defaultOpen={hash === `#order-${o.id}`} />
                ))}
              </ul>
            )}
          </>
        )}
      </LoadState>
    </>
  );
}
