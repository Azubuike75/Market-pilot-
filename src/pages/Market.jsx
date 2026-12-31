// The Market: anyone can browse shops that chose to be listed. No sign-in. Checkout happens inside each seller's own shop,
// and the customer pays that seller directly.
import { useEffect, useMemo, useState } from 'react';
import { Link, withBase } from '../lib/router.jsx';
import Notice from '../components/ui/Notice.jsx';
import Thumb from '../components/ui/Thumb.jsx';
import VerifiedBadge from '../components/ui/VerifiedBadge.jsx';
import { formatNaira } from '../lib/format.js';
import { CATEGORIES, filterProducts, hotProducts } from '../lib/store.js';
import { getMarket } from '../services/store.js';
import { isSupabaseConfigured } from '../lib/supabase.js';

const shopHref = (slug) => withBase(`/store?s=${slug}`);

export default function Market() {
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [state, setState] = useState({ loading: true, data: null, error: null });

  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    getMarket('', cat).then(({ data, error }) => live && setState({ loading: false, data, error }));
    return () => {
      live = false;
    };
  }, [cat]);

  const { loading, data, error } = state;
  const products = data?.products || [];
  const stores = data?.stores || [];
  const shown = useMemo(() => filterProducts(products, { q }), [products, q]);
  const hot = useMemo(() => hotProducts(products), [products]);
  const searching = Boolean(q.trim());

  return (
    <div className="container market">
      <section className="marketbanner">
        <h1>MarketPilot Market</h1>
        <p>Shop from Nigerian sellers. You pay the seller directly.</p>
      </section>

      <input type="search" className="input" placeholder="Search products" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips" role="group" aria-label="Categories">
        <button type="button" className={`chip ${cat === '' ? 'is-on' : ''}`} onClick={() => setCat('')}>All</button>
        {CATEGORIES.map((c) => <button key={c} type="button" className={`chip ${cat === c ? 'is-on' : ''}`} onClick={() => setCat(cat === c ? '' : c)}>{c}</button>)}
      </div>

      {!isSupabaseConfigured && <Notice tone="warning">The Market is not available right now.</Notice>}
      {error && <Notice tone="warning" title="The Market is unavailable">{error.message}</Notice>}
      {loading && isSupabaseConfigured && <div className="skeleton" style={{ height: 160 }} />}

      {!loading && !error && products.length === 0 && cat && <Notice title={`Nothing in ${cat} yet`}>Try another category.</Notice>}
      {!loading && !error && products.length === 0 && !cat && (
        <Notice title="No products here yet">Shops appear here when sellers turn on “List my shop in the Market”. Are you a seller? <Link to="/signup">Open your shop</Link>.</Notice>
      )}

      {!loading && !searching && !cat && hot.length > 0 && (
        <section aria-label="Hot ranking">
          <h2 className="shopsec">Hot ranking <small>This month</small></h2>
          <ol className="hotgrid">
            {hot.map((p, i) => (
              <li key={p.id}>
                <a className="hot" href={shopHref(p.store_slug)}>
                  <span className="hot__rank">{i + 1}</span>
                  <Thumb src={p.image} name={p.name} className="hot__img" />
                  <span className="hot__txt"><strong>{p.name}</strong><span>{formatNaira(p.price)}</span><small>{p.store_name}</small></span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      {!loading && !searching && !cat && stores.length > 0 && (
        <section aria-label="Shops">
          <h2 className="shopsec">Shops</h2>
          <ul className="shoprow">
            {stores.map((s) => (
              <li key={s.slug}>
                <a className="card shopcard" href={shopHref(s.slug)}>
                  <span className="shopcard__cover" style={s.banner ? { backgroundImage: `url(${s.banner})` } : undefined}><b>{s.name[0]?.toUpperCase()}</b></span>
                  <strong>{s.name}</strong>
                  {s.verified && <VerifiedBadge />}
                  <span className="rowcard__sub">{s.count} product{s.count === 1 ? '' : 's'}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!loading && products.length > 0 && (
        <section aria-label="Products">
          <h2 className="shopsec">{searching || cat ? `Results (${shown.length})` : 'Popular products'}</h2>
          {shown.length === 0 && <Notice>Nothing matches. Try another word.</Notice>}
          <ul className="pgrid">
            {shown.map((p) => (
              <li key={p.id} className="card pcard">
                <a className="pcard__link" href={shopHref(p.store_slug)}>
                  <Thumb src={p.image} name={p.name} className="pcard__img" />
                  <div className="pcard__body">
                    <strong>{p.name}</strong>
                    <span className="pcard__price">{formatNaira(p.price)}</span>
                    <span className="rowcard__sub">{p.store_name}{p.verified ? ' ✓' : ''}</span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="rowcard__sub">Sellers are independent businesses. MarketPilot does not handle payments or deliveries and cannot vouch for any seller. Pay only after you are happy with who you are buying from. Every shop page has a “Report this shop” button.</p>
    </div>
  );
}
