import { useState } from 'react';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import { Link } from '../../lib/router.jsx';

const KEY = 'mp-start-dismissed';
const read = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

export function startSteps(data) {
  return [
    { id: 'profile', label: 'Add your business phone and address (printed on waybills)', to: '/app/settings', done: Boolean(data.business?.phone && data.business?.address) },
    { id: 'product', label: 'Add your first product', to: '/app/products', done: data.products.length > 0 },
    { id: 'store', label: 'Open your online store and share the link', to: '/app/settings', done: Boolean(data.business?.store_enabled && data.business?.store_slug) },
    { id: 'order', label: 'Record your first order', to: '/app/orders', done: data.orders.length > 0 },
    { id: 'payment', label: 'Record a payment on an order', to: '/app/payments', done: data.payments.length > 0 },
  ];
}

// Shown on the Overview until every step is done or the owner hides it.
export default function GettingStarted({ data }) {
  const [hidden, setHidden] = useState(read);
  const steps = startSteps(data);
  const left = steps.filter((s) => !s.done).length;
  if (hidden || left === 0) return null;

  const hide = () => {
    try {
      localStorage.setItem(KEY, '1');
    } catch { /* hiding for this visit only */ }
    setHidden(true);
  };

  return (
    <section className="card panel start" aria-labelledby="start-title">
      <div className="start__head">
        <h2 id="start-title" className="panel__title">Get started ({steps.length - left} of {steps.length} done)</h2>
        <Button variant="ghost" size="sm" onClick={hide}>Hide</Button>
      </div>
      <ul className="start__list">
        {steps.map((s) => (
          <li key={s.id} className={`start__item ${s.done ? 'is-done' : ''}`.trim()}>
            <span className="start__dot">{s.done && <Icon name="check" size={14} />}</span>
            <span>{s.label}</span>
            {!s.done && <Link to={s.to} className="linkbtn">Open</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}
