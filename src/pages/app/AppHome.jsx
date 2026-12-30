import { useMemo } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import StatCards from '../../components/dashboard/StatCards.jsx';
import SalesChartCard from '../../components/dashboard/SalesChartCard.jsx';
import TransactionsCard from '../../components/dashboard/TransactionsCard.jsx';
import LowStockCard from '../../components/dashboard/LowStockCard.jsx';
import Notice from '../../components/ui/Notice.jsx';
import Button from '../../components/ui/Button.jsx';
import GettingStarted from '../../components/app/GettingStarted.jsx';
import { withBase } from '../../lib/router.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { buildDashboard } from '../../lib/analytics.js';
import Attention from '../../components/app/Attention.jsx';
import { newStoreOrders } from '../../lib/exceptions.js';

export default function AppHome() {
  const { data, error } = useWorkspaceContext();
  const dash = useMemo(() => (data ? buildDashboard(data) : null), [data]);
  const fresh = data ? newStoreOrders(data.orders).length : 0;
  const isNew = data && data.products.length === 0 && data.orders.length === 0;

  return (
    <>
      <PageTitle title="Overview" subtitle={dash ? `${dash.business} · Last 30 days` : 'Loading…'} />
      {error && (
        <Notice tone="warning" title="We couldn’t load your data" role="alert">
          {error.message} If you have just set up the database, check that the schema was run in Supabase.
        </Notice>
      )}
      {fresh > 0 && (
        <Notice tone="info" title={`${fresh} new online-store order${fresh === 1 ? '' : 's'}`}>
          Customers were told to pay you by bank transfer. <a href={withBase('/app/orders')}>Open Orders</a>.
        </Notice>
      )}
      {data && <Attention data={data} />}
      {data && <GettingStarted data={data} />}
      {isNew && (
        <section className="card panel empty">
          <h2>Welcome to MarketPilot</h2>
          <p>Start by adding the products you sell. Then record orders and payments, and this page fills in with your real numbers.</p>
          <div className="actions">
            <Button to="/app/products">Add products</Button>
            <Button to="/app/orders" variant="secondary">Record an order</Button>
          </div>
        </section>
      )}
      {data && !isNew && (
        <section className="card panel panel--muted">
          <h2 className="panel__title">Business intelligence</h2>
          <p className="panel__text">See profit, reports, product performance and what to restock.</p>
          <div className="actions">
            <Button to="/app/insights" size="sm">Open insights</Button>
            <Button to="/app/assistant" size="sm" variant="secondary">Ask a question</Button>
          </div>
        </section>
      )}
      <StatCards stats={dash?.stats} />
      <SalesChartCard series={dash?.series} />
      <TransactionsCard transactions={dash?.transactions} />
      <LowStockCard items={dash?.lowStock} />
    </>
  );
}
