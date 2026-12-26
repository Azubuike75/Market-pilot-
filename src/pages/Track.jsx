// Public page for customers: no sign-in. Shows only what the database function track_delivery returns.
import { useEffect, useState } from 'react';
import { Link, useRouter } from '../lib/router.jsx';
import { LogoMark } from '../components/ui/Logo.jsx';
import Icon from '../components/ui/Icon.jsx';
import Notice from '../components/ui/Notice.jsx';
import Badge from '../components/ui/Badge.jsx';
import { PROGRESS_STEPS, statusLabel, statusTone, timelineFromLog } from '../lib/delivery.js';
import { trackDelivery } from '../services/delivery.js';
import { isSupabaseConfigured } from '../lib/supabase.js';

const when = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });

// Where the parcel is on the happy path. Dispatch-type states map onto the 4 steps.
const stepIndex = (status) => {
  if (status === 'delivered') return 3;
  if (status === 'in_transit') return 2;
  if (status === 'dispatched') return 1;
  return 0; // awaiting_dispatch, ready_for_pickup, failed, returned handled separately
};

export default function Track() {
  const { query } = useRouter();
  const code = (query.code || '').trim();
  const [state, setState] = useState({ loading: true, info: null, error: null });

  useEffect(() => {
    let live = true;
    if (!code) {
      setState({ loading: false, info: null, error: null });
      return undefined;
    }
    setState({ loading: true, info: null, error: null });
    trackDelivery(code).then(({ data, error }) => {
      if (live) setState({ loading: false, info: data || null, error });
    });
    return () => {
      live = false;
    };
  }, [code]);

  const { loading, info, error } = state;
  const bad = info && (info.status === 'failed' || info.status === 'returned');
  const idx = info ? stepIndex(info.status) : 0;
  const log = info ? timelineFromLog(info.log) : [];
  const atFor = (id) => log.find((l) => l.status === id)?.at;

  return (
    <div className="track" id="main" tabIndex={-1}>
      <Link to="/" className="logo" aria-label="MarketPilot home">
        <LogoMark size={32} />
        <span className="logo__word"><span>Market</span><span className="logo__pilot">Pilot</span></span>
      </Link>
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Track your delivery</h1>

      {!isSupabaseConfigured && <Notice tone="warning">Tracking is not available right now.</Notice>}
      {loading && isSupabaseConfigured && code && <div className="skeleton" style={{ height: 180 }} />}
      {!code && <Notice>Open the tracking link the seller sent you.</Notice>}
      {!loading && code && !info && !error && (
        <Notice tone="warning" title="We couldn’t find this delivery">Check that the whole link was copied, or ask the seller to send it again.</Notice>
      )}
      {error && <Notice tone="warning" title="Tracking is unavailable">Please try again in a moment.</Notice>}

      {info && (
        <section className="card track__card" aria-live="polite">
          <div>
            <p className="rowcard__sub">From {info.business}</p>
            <h2 style={{ fontSize: '1.25rem' }}>Hello {info.first_name || 'there'}</h2>
            <p className="rowcard__sub">Order {info.order_ref} · Waybill {info.waybill_no}</p>
          </div>
          <div><Badge tone={statusTone(info.status)}>{statusLabel(info.status)}</Badge></div>

          {bad ? (
            <Notice tone="warning" title={info.status === 'failed' ? 'The delivery did not go through' : 'This order was returned to the seller'}>
              Please contact {info.business} to arrange what happens next.
            </Notice>
          ) : (
            <ol className="track__steps">
              {PROGRESS_STEPS.map((s, i) => (
                <li key={s.id} className={`track__step ${i < idx || (i === idx && info.status === 'delivered') ? 'is-done' : ''} ${i === idx && info.status !== 'delivered' ? 'is-now' : ''}`.trim()}>
                  <span className="track__dot">{(i < idx || info.status === 'delivered') && <Icon name="check" size={14} />}</span>
                  <span>
                    {s.label}
                    {atFor(s.id) && <small>{when(atFor(s.id))}</small>}
                    {i === 0 && info.status === 'ready_for_pickup' && <small>Ready for pickup</small>}
                  </span>
                </li>
              ))}
            </ol>
          )}

          <ul className="kv">
            {(info.city || info.state) && <li><span>Delivering to</span><strong>{[info.city, info.state].filter(Boolean).join(', ')}</strong></li>}
            {info.courier && <li><span>Delivered by</span><strong>{info.courier}</strong></li>}
            {info.tracking_number && <li><span>Courier tracking no.</span><strong>{info.tracking_number}</strong></li>}
            {info.expected_date && info.status !== 'delivered' && (
              <li><span>Expected</span><strong>{new Date(info.expected_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</strong></li>
            )}
            {info.delivered_at && <li><span>Delivered</span><strong>{when(info.delivered_at)}</strong></li>}
          </ul>
        </section>
      )}
      <p className="rowcard__sub">Tracking is updated by the seller. MarketPilot is a record-keeping tool and is not the carrier.</p>
    </div>
  );
}
