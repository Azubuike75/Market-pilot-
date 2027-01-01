import { useState } from 'react';
import Button from '../ui/Button.jsx';
import Field from '../ui/Field.jsx';
import Notice from '../ui/Notice.jsx';
import { workerUrl } from '../../data/site.js';
import { supabase } from '../../lib/supabase.js';
import { formatNaira } from '../../lib/format.js';
import { NIGERIA_STATES } from '../../lib/delivery.js';

export default function CourierQuotes({ order, delivery, business }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [f, setF] = useState({ address: business?.address || '', city: '', state: '', phone: business?.phone || '', weight: '1' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const id = (k) => `q-${order.id}-${k}`;
  if (!workerUrl) return null;
  if (!open) return <div><Button variant="secondary" size="sm" onClick={() => setOpen(true)}>Compare courier prices</Button></div>;

  const get = async (e) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(`${workerUrl}/quotes`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token}` },
        body: JSON.stringify({
          from: { name: business?.name || '', phone: f.phone, address: f.address, city: f.city, state: f.state },
          to: { name: delivery.recipient_name, phone: delivery.recipient_phone, address: delivery.address, city: delivery.city, state: delivery.state },
          weight: Number(f.weight),
          value: Number(order.total),
        }),
      });
      setResult(await res.json());
    } catch {
      setResult({ message: 'Could not get prices. Check your network and try again.' });
    }
    setBusy(false);
  };

  return (
    <form className="formgrid" onSubmit={get}>
      <h3>Compare courier prices</h3>
      <Field id={id('address')} label="Pickup address" value={f.address} onChange={set('address')} />
      <Field id={id('city')} label="Pickup city or town" value={f.city} onChange={set('city')} />
      <div className="field">
        <label className="field__label" htmlFor={id('state')}>Pickup state</label>
        <select id={id('state')} className="input" value={f.state} onChange={set('state')}>
          <option value="">Choose</option>
          {NIGERIA_STATES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <Field id={id('phone')} label="Pickup phone" value={f.phone} onChange={set('phone')} />
      <Field id={id('weight')} label="Parcel weight (kg)" inputMode="decimal" value={f.weight} onChange={set('weight')} hint="Prices assume a box about 20 × 20 × 10 cm." />
      <div><Button type="submit" disabled={busy}>{busy ? 'Getting prices…' : 'Get prices'}</Button></div>
      {result?.message && <Notice tone="warning">{result.message}</Notice>}
      {result?.test && <Notice tone="warning" title="Test prices">These are not real courier prices.</Notice>}
      {result?.problems?.map((p) => <p key={p} className="rowcard__sub">{p}</p>)}
      {result?.rates && result.rates.length === 0 && <p className="rowcard__sub">No courier returned a price for this route.</p>}
      <ul className="rows">
        {result?.rates?.map((r, i) => (
          <li key={i}>
            <strong>{formatNaira(r.price)}</strong> · {r.courier}
            <span className="rowcard__sub"> · {[r.time, r.dropoff && 'you drop it off', r.provider].filter(Boolean).join(' · ')}</span>
          </li>
        ))}
      </ul>
      {result?.rates?.length > 0 && <p className="rowcard__sub">Book with the courier yourself, then choose Courier above and enter the name, cost and reference.</p>}
    </form>
  );
}
