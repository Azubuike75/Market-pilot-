// Public online store: no sign-in. Customers pick products, send an order and pay the seller by bank transfer.
import { useEffect, useMemo, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { LogoMark } from '../components/ui/Logo.jsx';
import Notice from '../components/ui/Notice.jsx';
import Button from '../components/ui/Button.jsx';
import Field from '../components/ui/Field.jsx';
import Select from '../components/ui/Select.jsx';
import { NIGERIA_STATES } from '../lib/delivery.js';
import { formatNaira } from '../lib/format.js';
import { bankReady, cartCount, cartLines, cartTotal, maxQty, setQty, validateCheckout } from '../lib/store.js';
import { getStore, placeStoreOrder } from '../services/store.js';
import { isSupabaseConfigured } from '../lib/supabase.js';

export default function Store() {
  const { query } = useRouter();
  const slug = (query.s || '').trim().toLowerCase();
  const [state, setState] = useState({ loading: true, store: null, error: null });
  const [cart, setCart] = useState({});
  const [form, setForm] = useState({ name: '', phone: '', address: '', state: '', city: '', note: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [placed, setPlaced] = useState(null);

  useEffect(() => {
    let live = true;
    if (!slug) {
      setState({ loading: false, store: null, error: null });
      return undefined;
    }
    setState({ loading: true, store: null, error: null });
    getStore(slug).then(({ data, error }) => live && setState({ loading: false, store: data || null, error }));
    return () => {
      live = false;
    };
  }, [slug]);

  const { loading, store, error } = state;
  const products = store?.products || [];
  const lines = useMemo(() => cartLines(cart, products), [cart, products]);
  const total = cartTotal(cart, products);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const found = validateCheckout(form);
    setErrors(found);
    if (Object.keys(found).length || !lines.length) return;
    setBusy(true);
    setProblem('');
    const { data, error: err } = await placeStoreOrder(slug, form, lines.map((l) => ({ id: l.product.id, qty: l.qty })));
    setBusy(false);
    if (err) setProblem(err.message);
    else {
      setPlaced(data);
      setCart({});
    }
  };

  return (
    <div className="track store" id="main" tabIndex={-1}>
      <Link to="/" className="logo" aria-label="MarketPilot home">
        <LogoMark size={28} />
        <span className="logo__word"><span>Market</span><span className="logo__pilot">Pilot</span></span>
      </Link>

      {!isSupabaseConfigured && <Notice tone="warning">This store is not available right now.</Notice>}
      {loading && isSupabaseConfigured && slug && <div className="skeleton" style={{ height: 180 }} />}
      {!slug && <Notice>Open the store link the seller sent you.</Notice>}
      {!loading && slug && !store && !error && (
        <Notice tone="warning" title="This store is not open">Check the link, or ask the seller to send it again.</Notice>
      )}
      {error && <Notice tone="warning" title="The store is unavailable">Please try again in a moment.</Notice>}

      {store && placed && (
        <section className="card track__card" aria-live="polite">
          <h1 className="page-title" style={{ fontSize: '1.4rem' }}>Order sent. Thank you!</h1>
          <p className="rowcard__sub">Order {placed.order_ref} · {formatNaira(placed.total)}</p>
          {bankReady(placed) ? (
            <>
              <p>Pay <strong>{formatNaira(placed.total)}</strong> by bank transfer to:</p>
              <ul className="kv store__bank">
                <li><span>Bank</span><strong>{placed.bank_name}</strong></li>
                <li><span>Account name</span><strong>{placed.bank_account_name}</strong></li>
                <li><span>Account number</span><strong className="mono">{placed.bank_account_no}</strong></li>
              </ul>
              <p className="rowcard__sub">Use {placed.order_ref} as the transfer reference, then tell {placed.business} you have paid. The money goes straight to the seller.</p>
            </>
          ) : (
            <Notice>{placed.business} will contact you with payment details{placed.phone ? ` (${placed.phone})` : ''}.</Notice>
          )}
          <p className="rowcard__sub">Delivery fee, if there is one, is confirmed by the seller. You will be sent a tracking link.</p>
        </section>
      )}

      {store && !placed && (
        <>
          <div>
            <h1 className="page-title" style={{ fontSize: '1.6rem' }}>{store.name}</h1>
            {store.note && <p className="rowcard__sub">{store.note}</p>}
          </div>

          {products.length === 0 && <Notice>Nothing is in stock right now. Please check back later.</Notice>}

          <ul className="store__list">
            {products.map((p) => {
              const q = cart[p.id] || 0;
              return (
                <li key={p.id} className="card store__item">
                  <div>
                    <strong>{p.name}</strong>
                    <span className="rowcard__sub">{formatNaira(p.price)}{p.left <= 5 ? ` · only ${p.left} left` : ''}</span>
                  </div>
                  <div className="store__qty" role="group" aria-label={`Quantity of ${p.name}`}>
                    <button type="button" aria-label={`Remove one ${p.name}`} disabled={q === 0} onClick={() => setCart((c) => setQty(c, p, q - 1))}>−</button>
                    <span aria-live="polite">{q}</span>
                    <button type="button" aria-label={`Add one ${p.name}`} disabled={q >= maxQty(p)} onClick={() => setCart((c) => setQty(c, p, q + 1))}>+</button>
                  </div>
                </li>
              );
            })}
          </ul>

          {lines.length > 0 && (
            <form className="card track__card formgrid" onSubmit={submit} noValidate>
              <h2 style={{ fontSize: '1.1rem' }}>Your order ({cartCount(cart)})</h2>
              <ul className="kv">
                {lines.map((l) => <li key={l.product.id}><span>{l.qty} × {l.product.name}</span><strong>{formatNaira(l.line)}</strong></li>)}
                <li className="kv__total"><span>Total (delivery fee not included)</span><strong>{formatNaira(total)}</strong></li>
              </ul>
              <Field id="st-name" label="Your full name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
              <Field id="st-phone" label="Phone number" inputMode="tel" value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
              <Field id="st-addr" label="Delivery address" value={form.address} onChange={set('address')} error={errors.address} autoComplete="street-address" />
              <Select id="st-state" label="State" value={form.state} onChange={set('state')}>
                <option value="">Select a state</option>
                {NIGERIA_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
              <Field id="st-city" label="City or town" value={form.city} onChange={set('city')} optional />
              <Field id="st-note" label="Note for the seller" value={form.note} onChange={set('note')} optional />
              {problem && <Notice tone="warning" role="alert">{problem}</Notice>}
              <div><Button type="submit" disabled={busy}>{busy ? 'Sending…' : `Send order · ${formatNaira(total)}`}</Button></div>
              <p className="rowcard__sub">You pay the seller directly by bank transfer after sending the order.</p>
            </form>
          )}
        </>
      )}
      <p className="rowcard__sub">Orders are fulfilled by the seller. MarketPilot is a record-keeping tool and does not handle your money.</p>
    </div>
  );
}
