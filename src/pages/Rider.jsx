// Rider page: opened from a secret link, no sign-in. Shows only what is needed to deliver (no prices).
import { useEffect, useState } from 'react';
import { useRouter } from '../lib/router.jsx';
import Notice from '../components/ui/Notice.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import { statusLabel, statusTone } from '../lib/delivery.js';
import { RIDER_ACTIONS } from '../lib/store.js';
import { riderUpdate, riderView } from '../services/store.js';
import { isSupabaseConfigured } from '../lib/supabase.js';

export default function Rider() {
  const { query } = useRouter();
  const token = (query.t || '').trim();
  const [state, setState] = useState({ loading: true, info: null, error: null });
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let live = true;
    if (!token) {
      setState({ loading: false, info: null, error: null });
      return undefined;
    }
    riderView(token).then(({ data, error }) => live && setState({ loading: false, info: data || null, error }));
    return () => {
      live = false;
    };
  }, [token]);

  const { loading, info, error } = state;
  const closed = info && (info.status === 'delivered' || info.status === 'returned');

  const tap = async (status) => {
    if (status === 'failed' && !note.trim()) {
      setMessage('Please write the reason first, for example “customer not picking calls”.');
      return;
    }
    if (status === 'delivered' && !window.confirm('Confirm the customer received the order?')) return;
    setBusy(true);
    setMessage('');
    const { data, error: err } = await riderUpdate(token, status, note.trim());
    setBusy(false);
    if (err) setMessage(err.message);
    else {
      setState({ loading: false, info: data, error: null });
      setNote('');
    }
  };

  return (
    <div className="track rider" id="main" tabIndex={-1}>
      <h1 className="page-title" style={{ fontSize: '1.5rem' }}>Delivery job</h1>
      {!isSupabaseConfigured && <Notice tone="warning">This page is not available right now.</Notice>}
      {loading && isSupabaseConfigured && token && <div className="skeleton" style={{ height: 180 }} />}
      {!token && <Notice>Open the link the seller sent you.</Notice>}
      {!loading && token && !info && !error && <Notice tone="warning" title="This link is not valid">Ask the seller to send the link again.</Notice>}
      {error && <Notice tone="warning" title="Unavailable">{error.message}</Notice>}

      {info && (
        <section className="card track__card" aria-live="polite">
          <div>
            <p className="rowcard__sub">From {info.business}</p>
            <h2 style={{ fontSize: '1.2rem' }}>{info.recipient_name}</h2>
            <p className="rowcard__sub">Waybill <span className="mono">{info.waybill_no}</span></p>
          </div>
          <div><Badge tone={statusTone(info.status)}>{statusLabel(info.status)}</Badge></div>

          <ul className="kv">
            <li><span>Address</span><strong className="kv__right">{[info.address, info.city, info.state].filter(Boolean).join(', ')}</strong></li>
            <li><span>Customer phone</span><a href={`tel:${info.recipient_phone}`}>{info.recipient_phone}</a></li>
            {info.business_phone && <li><span>Seller phone</span><a href={`tel:${info.business_phone}`}>{info.business_phone}</a></li>}
            {info.instructions && <li><span>Instructions</span><strong className="kv__right">{info.instructions}</strong></li>}
          </ul>

          <div>
            <h3 className="order__h">Items to deliver</h3>
            <ul className="kv">
              {info.items.map((i, n) => <li key={n}><span>{i.name}</span><strong>× {i.qty}</strong></li>)}
            </ul>
          </div>

          {message && <Notice tone="warning" role="alert">{message}</Notice>}

          {closed ? (
            <Notice tone="info">This delivery is closed. Thank you.</Notice>
          ) : (
            <>
              <Field2 note={note} setNote={setNote} />
              <div className="rider__actions">
                {RIDER_ACTIONS.map((a) => (
                  <Button key={a.id} variant={a.id === 'failed' ? 'secondary' : 'primary'} disabled={busy || info.status === a.id} onClick={() => tap(a.id)}>{a.label}</Button>
                ))}
              </div>
            </>
          )}
        </section>
      )}
      <p className="rowcard__sub">Each tap updates the seller and the customer’s tracking page.</p>
    </div>
  );
}

function Field2({ note, setNote }) {
  return (
    <div className="field">
      <label htmlFor="rd-note" className="field__label">Note<span className="field__optional"> (required if you could not deliver)</span></label>
      <textarea id="rd-note" className="input input--area" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
    </div>
  );
}
