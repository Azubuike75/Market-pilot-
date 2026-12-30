import { useState } from 'react';
import Field from '../ui/Field.jsx';
import Select from '../ui/Select.jsx';
import Button from '../ui/Button.jsx';
import Notice from '../ui/Notice.jsx';
import { formatNaira } from '../../lib/format.js';
import { createOrder } from '../../services/data.js';
import { setOrderBranch } from '../../services/branches.js';

export default function OrderForm({ products, branches = [], restricted = false, onDone, onCancel }) {
  const [branch, setBranch] = useState('');
  const available = products.filter((p) => p.stock > 0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [lines, setLines] = useState([{ productId: '', qty: '1' }]);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const total = lines.reduce((s, l) => {
    const p = byId[l.productId];
    const q = Number(l.qty);
    return p && Number.isInteger(q) && q > 0 ? s + q * Number(p.price) : s;
  }, 0);

  const setLine = (i, key) => (e) =>
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, [key]: e.target.value } : l)));

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!customerName.trim()) next.customer = 'Enter the customer’s name.';
    lines.forEach((l, i) => {
      const p = byId[l.productId];
      const q = Number(l.qty);
      if (!p) next[`product${i}`] = 'Choose a product.';
      else if (!Number.isInteger(q) || q < 1) next[`qty${i}`] = 'Enter 1 or more.';
      else if (q > p.stock) next[`qty${i}`] = `Only ${p.stock} in stock.`;
    });
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    setMessage('');
    const { data: newId, error } = await createOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      items: lines.map((l) => ({ productId: l.productId, qty: Number(l.qty) })),
    });
    if (!error && branch && newId) {
      const res = await setOrderBranch(newId, branch);
      if (res.error) setMessage(`Order saved, but the branch could not be set: ${res.error.message}`);
    }
    setBusy(false);
    if (error) setMessage(error.message);
    else onDone();
  };

  if (available.length === 0) {
    return (
      <Notice tone="warning">
        You have no products in stock. Add a product on the Products page before recording an order.
      </Notice>
    );
  }

  return (
    <form className="card panel form" onSubmit={submit} noValidate>
      <h2 className="panel__title">New order</h2>
      <div className="formgrid">
        <Field id="ocustomer" label="Customer name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} error={errors.customer} autoComplete="off" />
        <Field id="ophone" label="Phone" optional type="tel" inputMode="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} autoComplete="off" />
      </div>
      {branches.length > 0 && !restricted && (
        <Select id="obranch" label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)}>
          <option value="">No branch</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select>
      )}
      <div className="lines">
        {lines.map((line, i) => (
          <div className="line" key={i}>
            <Select id={`oproduct${i}`} label={i === 0 ? 'Product' : `Product ${i + 1}`} value={line.productId} onChange={setLine(i, 'productId')} error={errors[`product${i}`]}>
              <option value="">Choose a product</option>
              {available.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({formatNaira(p.price)}, {p.stock} left)</option>
              ))}
            </Select>
            <Field id={`oqty${i}`} label="Quantity" inputMode="numeric" value={line.qty} onChange={setLine(i, 'qty')} error={errors[`qty${i}`]} />
            {lines.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} aria-label={`Remove product ${i + 1}`}>
                Remove
              </Button>
            )}
          </div>
        ))}
        <div>
          <Button size="sm" variant="secondary" onClick={() => setLines((ls) => [...ls, { productId: '', qty: '1' }])}>
            Add another product
          </Button>
        </div>
      </div>
      <p className="order-total">Order total <strong>{formatNaira(total)}</strong></p>
      {message && <Notice tone="warning" role="alert">{message}</Notice>}
      <div className="actions">
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save order'}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
