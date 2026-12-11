import { useState } from 'react';
import Field from '../ui/Field.jsx';
import Button from '../ui/Button.jsx';
import Notice from '../ui/Notice.jsx';

const toForm = (p) => ({
  name: p?.name ?? '',
  price: p ? String(p.price) : '',
  cost: p ? String(p.cost_price) : '',
  stock: p ? String(p.stock) : '',
  reorder: p ? String(p.reorder_at) : '5',
});

const isWhole = (v) => /^\d+$/.test(v.trim());
const isMoney = (v) => v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= 0;

export default function ProductForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!values.name.trim()) next.name = 'Enter the product name.';
    if (!isMoney(values.price)) next.price = 'Enter a price, like 2500.';
    if (values.cost.trim() !== '' && !isMoney(values.cost)) next.cost = 'Enter a cost, like 1800, or leave it empty.';
    if (!isWhole(values.stock)) next.stock = 'Enter a whole number, like 20.';
    if (!isWhole(values.reorder)) next.reorder = 'Enter a whole number, like 5.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    setMessage('');
    const { error } = await onSubmit({
      name: values.name.trim(),
      price: Number(values.price),
      cost_price: values.cost.trim() === '' ? 0 : Number(values.cost),
      stock: Number(values.stock),
      reorder_at: Number(values.reorder),
    });
    setBusy(false);
    if (error) setMessage(error.message);
  };

  return (
    <form className="card panel form" onSubmit={submit} noValidate>
      <Field id="pname" label="Product name" value={values.name} onChange={set('name')} error={errors.name} />
      <div className="formgrid">
        <Field id="pprice" label="Selling price (₦)" inputMode="decimal" value={values.price} onChange={set('price')} error={errors.price} />
        <Field id="pcost" label="Cost price (₦)" optional inputMode="decimal" value={values.cost} onChange={set('cost')} error={errors.cost} />
        <Field id="pstock" label="In stock" inputMode="numeric" value={values.stock} onChange={set('stock')} error={errors.stock} />
        <Field id="preorder" label="Warn me at" inputMode="numeric" hint="Low-stock alert when stock reaches this number." value={values.reorder} onChange={set('reorder')} error={errors.reorder} />
      </div>
      {message && <Notice tone="warning" role="alert">{message}</Notice>}
      <div className="actions">
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : submitLabel}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
