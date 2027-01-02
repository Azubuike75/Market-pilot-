import { useMemo, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Field from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { Link } from '../../lib/router.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { orderPayment, reconcileRecords } from '../../lib/analytics.js';
import { formatDate, formatNaira, methodLabel, orderRef, todayISO } from '../../lib/format.js';
import { createExpense, deleteExpense } from '../../services/data.js';

export default function Payments() {
  const { data, loading, error, reload } = useWorkspaceContext();
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [spentOn, setSpentOn] = useState(todayISO());
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const orders = data?.orders ?? [];
  const payments = data?.payments ?? [];
  const expenses = data?.expenses ?? [];
  const byId = useMemo(() => Object.fromEntries(orders.map((o) => [o.id, o])), [orders]);

  const owing = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'cancelled')
        .map((o) => ({ order: o, ...orderPayment(o, payments) }))
        .filter((r) => r.balance > 0),
    [orders, payments],
  );
  const check = useMemo(() => reconcileRecords({ orders, payments }), [orders, payments]);
  const outstanding = owing.reduce((s, r) => s + r.balance, 0);
  const monthStart = new Date(Date.now() - 29 * 86400000);
  const received = payments.filter((p) => new Date(p.paid_at) >= monthStart).reduce((s, p) => s + Number(p.amount), 0);

  const addExpense = async (e) => {
    e.preventDefault();
    const next = {};
    if (!label.trim()) next.label = 'What was it for?';
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) next.amount = 'Enter an amount above 0.';
    if (!spentOn) next.spentOn = 'Choose a date.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setMessage('');
    const { error: err } = await createExpense({ label: label.trim(), amount: Number(amount), spentOn });
    setBusy(false);
    if (err) {
      setMessage(err.message);
      return;
    }
    setLabel('');
    setAmount('');
    await reload();
  };

  const removeExpense = async (id) => {
    if (!window.confirm('Remove this expense?')) return;
    const { error: err } = await deleteExpense(id);
    setMessage(err ? err.message : '');
    await reload();
  };

  return (
    <>
      <PageTitle title="Payments" subtitle="Money received, money owed, and what you spend. MarketPilot records payments; it does not process them." />
      <LoadState loading={loading} error={error}>
        {check.issues.length > 0 && (
          <Notice tone="warning" title="Some records do not add up">
            <ul>{check.issues.slice(0, 8).map((i, n) => <li key={n}>{i.message}</li>)}</ul>
            {check.issues.length > 8 && <p>And {check.issues.length - 8} more.</p>}
          </Notice>
        )}
        <div className="stats stats--two">
          <article className="stat">
            <p className="stat__label">Cash received, last 30 days</p>
            <p className="stat__value">{formatNaira(received)}</p>
          </article>
          <article className="stat">
            <p className="stat__label">Still owed to you</p>
            <p className="stat__value">{formatNaira(outstanding)}</p>
            <p className="stat__hint">{owing.length} unpaid {owing.length === 1 ? 'order' : 'orders'}</p>
          </article>
        </div>

        <section className="card panel" aria-label="Unpaid orders">
          <h2 className="panel__title">Unpaid orders</h2>
          {owing.length === 0 ? (
            <p className="empty-note">Nothing owed right now.</p>
          ) : (
            <ul className="kv kv--lines">
              {owing.map((r) => (
                <li key={r.order.id}>
                  <span>
                    <strong>{r.order.customer_name}</strong>
                    <span className="kv__sub">{orderRef(r.order.id)} · {r.status}</span>
                  </span>
                  <span className="kv__end">
                    <strong>{formatNaira(r.balance)}</strong>
                    <Link to={`/app/orders#order-${r.order.id}`} className="linkbtn">Open order</Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card panel" aria-label="Payment history">
          <h2 className="panel__title">Payment history</h2>
          {payments.length === 0 ? (
            <p className="empty-note">No payments recorded yet. Record one from an order.</p>
          ) : (
            <ul className="kv kv--lines">
              {payments.slice(0, 25).map((p) => (
                <li key={p.id}>
                  <span>
                    <strong>{byId[p.order_id]?.customer_name ?? 'Order'}</strong>
                    <span className="kv__sub">{methodLabel(p.method)} · {formatDate(p.paid_at)}</span>
                  </span>
                  <strong>{formatNaira(p.amount)}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card panel" aria-label="Expenses">
          <h2 className="panel__title">Expenses</h2>
          <p className="panel__text">Rent, transport, wages and other costs. They are taken off your estimated profit.</p>
          <form className="formgrid formgrid--pay" onSubmit={addExpense} noValidate>
            <Field id="elabel" label="What was it for?" value={label} onChange={(e) => setLabel(e.target.value)} error={errors.label} autoComplete="off" />
            <Field id="eamount" label="Amount (₦)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} />
            <Field id="edate" label="Date" type="date" value={spentOn} onChange={(e) => setSpentOn(e.target.value)} error={errors.spentOn} />
            <div className="formgrid__btn"><Button type="submit" disabled={busy}>Add expense</Button></div>
          </form>
          {message && <Notice tone="warning" role="alert">{message}</Notice>}
          {expenses.length > 0 && (
            <ul className="kv kv--lines">
              {expenses.slice(0, 25).map((x) => (
                <li key={x.id}>
                  <span>
                    <strong>{x.label}</strong>
                    <span className="kv__sub">{formatDate(`${x.spent_on}T00:00:00`)}</span>
                  </span>
                  <span className="kv__end">
                    <strong>{formatNaira(x.amount)}</strong>
                    <button type="button" className="linkbtn" onClick={() => removeExpense(x.id)}>Remove</button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </LoadState>
    </>
  );
}
