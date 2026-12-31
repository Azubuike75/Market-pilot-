import { useState } from 'react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import Field from '../ui/Field.jsx';
import Select from '../ui/Select.jsx';
import Notice from '../ui/Notice.jsx';
import DeliverySection from './DeliverySection.jsx';
import { statusLabel as deliveryLabel, statusTone as deliveryTone } from '../../lib/delivery.js';
import { orderMessageLink } from '../../lib/promos.js';
import { useAsync } from '../../hooks/useAsync.js';
import { orderPayment } from '../../lib/analytics.js';
import { formatNaira, formatWhen, methodLabel, METHODS, orderRef, formatDate } from '../../lib/format.js';
import { setOrderBranch } from '../../services/branches.js';
import { acceptStoreOrder, deletePayment, listOrderItems, recordPayment, setOrderStatus } from '../../services/data.js';

const statusTone = { new: 'purple', packed: 'amber', delivered: 'green', cancelled: 'neutral' };
const statusLabel = { new: 'New', packed: 'Packed', delivered: 'Delivered', cancelled: 'Cancelled' };
const payTone = { Paid: 'green', 'Part-paid': 'amber', Unpaid: 'red', Cancelled: 'neutral' };

export default function OrderCard({ order, payments, branches = [], canAssign = false, delivery = null, business = null, deliveryError = null, onChanged, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const [message, setMessage] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('bank_transfer');
  const [amountError, setAmountError] = useState('');
  const [busy, setBusy] = useState(false);

  const mine = payments.filter((p) => p.order_id === order.id);
  const info = orderPayment(order, payments);
  const items = useAsync(() => (open ? listOrderItems(order.id) : Promise.resolve({ data: null, error: null })), `${order.id}-${open}`);

  const run = async (promise) => {
    setBusy(true);
    setMessage('');
    const { error } = await promise;
    setBusy(false);
    if (error) setMessage(error.message);
    else await onChanged();
    return !error;
  };

  const changeStatus = async (e) => {
    const next = e.target.value;
    if (next === 'cancelled' && !window.confirm('Cancel this order? The stock goes back to your products. This cannot be undone.')) return;
    await run(setOrderStatus(order.id, next));
  };

  const pay = async (e) => {
    e.preventDefault();
    const value = Number(amount === '' ? info.balance : amount);
    if (!Number.isFinite(value) || value <= 0) {
      setAmountError('Enter an amount above 0.');
      return;
    }
    if (value > info.balance) {
      setAmountError(`The balance is only ${formatNaira(info.balance)}.`);
      return;
    }
    setAmountError('');
    const ok = await run(recordPayment({ orderId: order.id, amount: value, method }));
    if (ok) setAmount('');
  };

  return (
    <li className="card order" id={`order-${order.id}`}>
      <button type="button" className="order__head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="order__who">
          <strong>{order.customer_name}</strong>
          <span>{orderRef(order.id)} · {formatWhen(order.created_at)}</span>
        </span>
        <span className="order__sum">
          <strong>{formatNaira(order.total)}</strong>
          <span className="order__badges">
            {order.source === 'store' && <Badge tone="purple">Online store</Badge>}
            {order.stock_held === false && order.status !== 'cancelled' && <Badge tone="amber">Waiting for you</Badge>}
            {order.branch_id && branches.find((b) => b.id === order.branch_id) && <Badge tone="neutral">{branches.find((b) => b.id === order.branch_id).name}</Badge>}
            <Badge tone={statusTone[order.status]}>{statusLabel[order.status]}</Badge>
            <Badge tone={payTone[info.status]}>{info.status}</Badge>
            {delivery && delivery.status !== 'draft' && <Badge tone={deliveryTone(delivery.status)}>{deliveryLabel(delivery.status)}</Badge>}
          </span>
        </span>
      </button>

      {open && (
        <div className="order__body">
          {message && <Notice tone="warning" role="alert">{message}</Notice>}

          {order.stock_held === false && order.status !== 'cancelled' && (
            <Notice title="New store order">
              Stock is not taken yet. Call the customer, then accept. To reject it, choose “Cancel this order” below.
              <div><Button onClick={() => run(acceptStoreOrder(order.id))} disabled={busy}>Accept order</Button></div>
            </Notice>
          )}

          {branches.length > 0 && canAssign && (
            <Select id={`branch-${order.id}`} label="Branch" value={order.branch_id || ''} onChange={(e) => run(setOrderBranch(order.id, e.target.value))}>
              <option value="">No branch</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          )}

          <section aria-label="Items">
            <h3 className="order__h">Items</h3>
            {items.loading ? (
              <div className="skeleton" style={{ height: 48 }} />
            ) : (
              <ul className="kv">
                {(items.data ?? []).map((it) => (
                  <li key={it.id}>
                    <span>{it.qty} × {it.name}</span>
                    <strong>{formatNaira(it.qty * it.unit_price)}</strong>
                  </li>
                ))}
              </ul>
            )}
            {order.customer_phone && (
              <p className="order__phone">Phone: <a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a></p>
            )}
            {order.status !== 'cancelled' && items.data && orderMessageLink('receipt', { order, info, ref: orderRef(order.id), business, items: items.data }) && (
              <div className="actions">
                <a className="btn btn--secondary" target="_blank" rel="noopener noreferrer" href={orderMessageLink('receipt', { order, info, ref: orderRef(order.id), business, items: items.data })}>WhatsApp receipt</a>
                {info.balance > 0 && order.stock_held !== false && (
                  <a className="btn btn--secondary" target="_blank" rel="noopener noreferrer" href={orderMessageLink('reminder', { order, info, ref: orderRef(order.id), business })}>Debt reminder</a>
                )}
              </div>
            )}
          </section>

          <section aria-label="Payments">
            <h3 className="order__h">Payments</h3>
            <ul className="kv">
              {mine.length === 0 && <li><span>No payments recorded yet.</span></li>}
              {mine.map((p) => (
                <li key={p.id}>
                  <span>{methodLabel(p.method)} · {formatDate(p.paid_at)}</span>
                  <span className="kv__end">
                    <strong>{formatNaira(p.amount)}</strong>
                    <button type="button" className="linkbtn" onClick={() => window.confirm('Remove this payment record?') && run(deletePayment(p.id))}>Remove</button>
                  </span>
                </li>
              ))}
              <li className="kv__total"><span>Balance</span><strong>{formatNaira(info.balance)}</strong></li>
            </ul>

            {order.status !== 'cancelled' && info.balance > 0 && (
              <form className="formgrid formgrid--pay" onSubmit={pay} noValidate>
                <Field id={`pay-${order.id}`} label="Amount received (₦)" inputMode="decimal" placeholder={String(info.balance)} value={amount} onChange={(e) => setAmount(e.target.value)} error={amountError} />
                <Select id={`method-${order.id}`} label="Method" value={method} onChange={(e) => setMethod(e.target.value)}>
                  {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
                <div className="formgrid__btn"><Button type="submit" disabled={busy}>Record payment</Button></div>
              </form>
            )}
          </section>

          <DeliverySection order={order} delivery={delivery} business={business} items={items.data} onChanged={onChanged} setupError={Boolean(deliveryError)} />

          {order.status !== 'cancelled' && (
            <Select id={`status-${order.id}`} label="Order status" value={order.status} onChange={changeStatus} disabled={busy}>
              <option value="new">New</option>
              <option value="packed">Packed</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancel this order</option>
            </Select>
          )}
        </div>
      )}
    </li>
  );
}
