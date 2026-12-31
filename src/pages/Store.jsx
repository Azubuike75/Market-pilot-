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
import Thumb from '../components/ui/Thumb.jsx';
import VerifiedBadge from '../components/ui/VerifiedBadge.jsx';
import ReportShop from '../components/ReportShop.jsx';
import { bankReady, cartCount, cartLines, cartTotal, categoriesIn, filterProducts, hotProducts, maxQty, setQty, validateCheckout } from '../lib/store.js';
import { paidLink } from '../lib/promos.js';
import Turnstile from '../components/ui/Turnstile.jsx';
import { turnstileSiteKey } from '../data/site.js';
import { captchaOn, getStore, placeStoreOrder } from '../services/store.js';
import { notifySeller } from '../services/team.js';
import { isSupabaseConfigured } from '../lib/supabase.js';

export default function Store() {
  const { query } = useRouter();
  const slug = (query.s || '').trim().toLowerCase();
  const [state, setState] = useState({ loading: true, store: null, error: null });
  const [cart, setCart] = useState({});
  const [form, setForm] = useState({ name: '', phone: '', address: '', email: '', state: '', city: '', note: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [placed, setPlaced] = useState(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [copied, setCopied] = useState(false);
  const [token, setToken] = useState('');
  const [attempt, setAttempt] = useState(0); // each token works once
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt('Copy this number', text);
    }
  };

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
  const cats = useMemo(() => categoriesIn(products), [products]);
  const hot = useMemo(() => hotProducts(products), [products]);
  const shown = useMemo(() => filterProducts(products, { q, category: cat }), [products, q, cat]);
  const filtering = Boolean(q.trim() || cat);
  const lines = useMemo(() => cartLines(cart, products), [cart, products]);
  const total = cartTotal(cart, products);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const found = validateCheckout(form);
    setErrors(found);
    if (Object.keys(found).length || !lines.length) return;
    if (captchaOn && !token) {
      setProblem('Wait for the security check, then send again.');
      return;
    }
    setBusy(true);
    setProblem('');
    const { data, error: err } = await placeStoreOrder(slug, form, lines.map((l) => ({ id: l.product.id, qty: l.qty })), token);
    setToken('');
    setAttempt((n) => n + 1);
    setBusy(false);
    if (err) setProblem(err.message);
    else {
      setPlaced(data);
      notifySeller(slug, data.order_ref);
      setCart({});
    }
  };

  return (
    <div className="track store store--wide" id="main" tabIndex={-1}>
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
              <div className="actions">
                <Button variant="secondary" onClick={() => copy(placed.bank_account_no)}>{copied ? 'Copied' : 'Copy account number'}</Button>
                {paidLink(placed) && <a className="btn btn--primary" href={paidLink(placed)} target="_blank" rel="noopener noreferrer">I’ve paid, send on WhatsApp</a>}
              </div>
              <p className="rowcard__sub">Use {placed.order_ref} as the transfer reference, then send {placed.business} your receipt. The money goes straight to the seller.</p>
            </>
          ) : (
            <Notice>{placed.business} will contact you with payment details{placed.phone ? ` (${placed.phone})` : ''}.</Notice>
          )}
          <p className="rowcard__sub">Delivery fee, if there is one, is confirmed by the seller.</p>
          <ReportShop slug={slug} orderRef={placed.order_ref} />
        </section>
      )}

      {store && !placed && (
        <>
          <header className="shophead" style={store.banner ? { backgroundImage: `linear-gradient(180deg, rgba(20,16,60,.15), rgba(20,16,60,.75)), url(${store.banner})` } : undefined}>
            <h1>{store.name}{store.verified && <> <VerifiedBadge /></>}</h1>
            {store.note && <p>{store.note}</p>}
          </header>

          {products.length === 0 && <Notice>Nothing is in stock right now. Please check back later.</Notice>}

          {products.length > 0 && (
            <>
              <input type="search" className="input" placeholder="Search this shop" aria-label="Search this shop" value={q} onChange={(e) => setQ(e.target.value)} />
              {cats.length > 0 && (
                <div className="chips" role="group" aria-label="Categories">
                  <button type="button" className={`chip ${cat === '' ? 'is-on' : ''}`} onClick={() => setCat('')}>All</button>
                  {cats.map((c) => <button key={c} type="button" className={`chip ${cat === c ? 'is-on' : ''}`} onClick={() => setCat(cat === c ? '' : c)}>{c}</button>)}
                </div>
              )}
            </>
          )}

          {!filtering && hot.length > 0 && (
            <section aria-label="Hot this week">
              <h2 className="shopsec">Hot this week</h2>
              <ol className="hotgrid">
                {hot.map((p, i) => (
                  <li key={p.id} className="hot">
                    <span className="hot__rank">{i + 1}</span>
                    <Thumb src={p.image} name={p.name} className="hot__img" />
                    <span className="hot__txt"><strong>{p.name}</strong><span>{formatNaira(p.price)}</span></span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {products.length > 0 && (
            <section aria-label="Products">
              <h2 className="shopsec">{filtering ? `Results (${shown.length})` : 'All products'}</h2>
              {shown.length === 0 && <Notice>Nothing matches. Try another word or category.</Notice>}
              <ul className="pgrid">
                {shown.map((p) => {
                  const qty = cart[p.id] || 0;
                  return (
                    <li key={p.id} className="card pcard">
                      <Thumb src={p.image} name={p.name} className="pcard__img" />
                      <div className="pcard__body">
                        <strong>{p.name}</strong>
                        {p.description && <span className="rowcard__sub">{p.description}</span>}
                        <span className="pcard__price">{formatNaira(p.price)}{p.left <= 5 ? <em> · {p.left} left</em> : null}</span>
                      </div>
                      {qty === 0 ? (
                        <button type="button" className="pcard__add" aria-label={`Add one ${p.name}`} onClick={() => setCart((c) => setQty(c, p, 1))}>Add</button>
                      ) : (
                        <div className="store__qty" role="group" aria-label={`Quantity of ${p.name}`}>
                          <button type="button" aria-label={`Remove one ${p.name}`} onClick={() => setCart((c) => setQty(c, p, qty - 1))}>−</button>
                          <span aria-live="polite">{qty}</span>
                          <button type="button" aria-label={`Add one ${p.name}`} disabled={qty >= maxQty(p)} onClick={() => setCart((c) => setQty(c, p, qty + 1))}>+</button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {lines.length > 0 && (
            <form id="checkout" className="card track__card formgrid" onSubmit={submit} noValidate>
              <h2 style={{ fontSize: '1.1rem' }}>Your order ({cartCount(cart)})</h2>
              <ul className="kv">
                {lines.map((l) => <li key={l.product.id}><span>{l.qty} × {l.product.name}</span><strong>{formatNaira(l.line)}</strong></li>)}
                <li className="kv__total"><span>Total (delivery fee not included)</span><strong>{formatNaira(total)}</strong></li>
              </ul>
              <Field id="st-name" label="Your full name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
              <Field id="st-phone" label="Phone number" inputMode="tel" value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
              <Field id="st-addr" label="Delivery address" value={form.address} onChange={set('address')} error={errors.address} autoComplete="street-address" />
              <Field id="st-email" label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" optional hint="We email your tracking link here when the seller ships." />
              <Select id="st-state" label="State" value={form.state} onChange={set('state')}>
                <option value="">Select a state</option>
                {NIGERIA_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
              <Field id="st-city" label="City or town" value={form.city} onChange={set('city')} optional />
              <Field id="st-note" label="Note for the seller" value={form.note} onChange={set('note')} optional />
              {captchaOn && <Turnstile key={attempt} siteKey={turnstileSiteKey} onToken={setToken} />}
              {problem && <Notice tone="warning" role="alert">{problem}</Notice>}
              <div><Button type="submit" disabled={busy}>{busy ? 'Sending…' : `Send order · ${formatNaira(total)}`}</Button></div>
              <p className="rowcard__sub">You pay the seller directly by bank transfer after sending the order.</p>
            </form>
          )}
        </>
      )}
      {store && !placed && lines.length > 0 && (
        <a className="cartbar" href="#checkout">View order ({cartCount(cart)}) · {formatNaira(total)}</a>
      )}
      {store && !placed && <ReportShop slug={slug} />}
      <p className="rowcard__sub">Orders are fulfilled by the seller. MarketPilot is a record-keeping tool and does not handle your money.</p>
    </div>
  );
}
