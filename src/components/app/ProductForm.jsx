import { useState } from 'react';
import Field from '../ui/Field.jsx';
import Button from '../ui/Button.jsx';
import Notice from '../ui/Notice.jsx';
import Select from '../ui/Select.jsx';
import { compressImage } from '../../lib/image.js';
import { CATEGORIES } from '../../lib/store.js';
import { uploadShopImage } from '../../services/store.js';

const toForm = (p) => ({
  name: p?.name ?? '',
  price: p ? String(p.price) : '',
  cost: p ? String(p.cost_price) : '',
  stock: p ? String(p.stock) : '',
  reorder: p ? String(p.reorder_at) : '5',
  category: p?.category ?? '',
  description: p?.description ?? '',
  image_url: p?.image_url ?? '',
});

const isWhole = (v) => /^\d+$/.test(v.trim());
const isMoney = (v) => v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= 0;

export default function ProductForm({ businessId, initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => toForm(initial));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setMessage('');
    try {
      const blob = await compressImage(file);
      const { data, error } = await uploadShopImage(businessId, blob);
      if (error) setMessage(error.message);
      else setValues((v) => ({ ...v, image_url: data }));
    } catch (err) {
      setMessage(err.message);
    }
    setPhotoBusy(false);
  };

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
      category: values.category || null,
      description: values.description.trim() || null,
      image_url: values.image_url || null,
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
      <div className="photo">
        {values.image_url ? <img src={values.image_url} alt="" className="photo__img" /> : <span className="photo__img photo__img--empty" aria-hidden="true">📷</span>}
        <div>
          <label className="btn btn--secondary btn--sm photo__pick">
            {photoBusy ? 'Uploading…' : values.image_url ? 'Change photo' : 'Add photo'}
            <input type="file" accept="image/*" onChange={pickPhoto} disabled={photoBusy} hidden />
          </label>
          {values.image_url && <button type="button" className="linkbtn" onClick={() => setValues((v) => ({ ...v, image_url: '' }))}>Remove</button>}
          <p className="rowcard__sub">Shown in your online store and the Market.</p>
        </div>
      </div>
      <div className="formgrid">
        <Select id="pcat" label="Category" value={values.category} onChange={set('category')}>
          <option value="">No category</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Field id="pdesc" label="Short description" optional value={values.description} onChange={set('description')} />
      </div>
      {message && <Notice tone="warning" role="alert">{message}</Notice>}
      <div className="actions">
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : submitLabel}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
