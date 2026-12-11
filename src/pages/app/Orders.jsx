import { useMemo, useState } from 'react';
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
  ['cancelled', 'Cancelled'],
];

export default function Orders() {
  const { data, loading, error, reload } = useWorkspaceContext();
  const { hash } = useRouter();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState('all');

  const orders = data?.orders ?? [];
  const payments = data?.payments ?? [];

  const shown = useMemo(
    () =>
      orders.filter((o) => {
        if (filter === 'all') return true;
        if (filter === 'unpaid') return o.status !== 'cancelled' && orderPayment(o, payments).balance > 0;
        return o.status === filter;
      }),
    [orders, payments, filter],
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
          onCancel={() => setAdding(false)}
          onDone={async () => {
            setAdding(false);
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
                  <OrderCard key={o.id} order={o} payments={payments} onChanged={reload} defaultOpen={hash === `#order-${o.id}`} />
                ))}
              </ul>
            )}
          </>
        )}
      </LoadState>
    </>
  );
}
