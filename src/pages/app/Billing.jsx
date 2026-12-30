import { useCallback, useEffect, useRef, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useRouter } from '../../lib/router.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { plans } from '../../data/content.js';
import { formatDate, formatNaira } from '../../lib/format.js';
import { PAID_PLANS, PLAN_NAMES, buttonLabel, describeBilling } from '../../lib/billing.js';
import { getBilling, startCheckout, verifyPayments } from '../../services/billing.js';

function Meter({ label, u }) {
  return (
    <div className="usage">
      <div className="usage__row">
        <span>{label}</span>
        <strong>{u.unlimited ? `${u.used} · unlimited` : `${u.used} of ${u.limit}`}</strong>
      </div>
      {!u.unlimited && (
        <div className="usage__bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={u.percent}>
          <span className={u.full ? 'is-full' : u.near ? 'is-near' : ''} style={{ width: `${u.percent}%` }} />
        </div>
      )}
      {u.full && <p className="delivery__note">Limit reached. Upgrade to add more.</p>}
    </div>
  );
}

function BillingInner() {
  const { query, navigate } = useRouter();
  const [state, setState] = useState({ loading: true, error: null, billing: null });
  const [mode, setMode] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState('');
  const checked = useRef(false);

  const load = useCallback(async () => {
    const { data, error } = await getBilling();
    setState({ loading: false, error, billing: data });
  }, []);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    (async () => {
      await load();
      // Confirms any payment made in the last 3 days, including one just completed on Paystack.
      const ref = query.reference || query.trxref;
      const res = await verifyPayments(ref);
      if (res.error) {
        if (ref) setNotice({ tone: 'warning', text: res.error.message });
        return;
      }
      setMode(res.data.mode);
      if (res.data.activated?.length) {
        setNotice({ tone: 'info', text: `Payment received. Your ${PLAN_NAMES[res.data.activated[0]]} plan is active.` });
        await load();
      } else if (ref) {
        setNotice({ tone: 'warning', text: 'We could not confirm that payment yet. If you were charged, wait a minute and use “Check my payment”.' });
      }
      if (ref) navigate('/app/billing', { replace: true });
    })();
  }, [load, navigate, query.reference, query.trxref]);

  const pay = async (plan) => {
    setBusy(plan);
    setNotice(null);
    const res = await startCheckout(plan);
    if (res.error) {
      setBusy('');
      setNotice({ tone: 'warning', text: res.error.message });
      return;
    }
    window.location.assign(res.data.url);
  };

  const recheck = async () => {
    setBusy('check');
    const res = await verifyPayments();
    setBusy('');
    if (res.error) return setNotice({ tone: 'warning', text: res.error.message });
    if (res.data.activated?.length) {
      setNotice({ tone: 'info', text: `Payment received. Your ${PLAN_NAMES[res.data.activated[0]]} plan is active.` });
      await load();
    } else setNotice({ tone: 'info', text: 'No new confirmed payments found.' });
  };

  const view = describeBilling(state.billing);

  return (
    <>
      <PageTitle title="Billing" subtitle="Your plan, what you have used, and upgrades." />
      <LoadState loading={state.loading} error={state.error}>
        {mode === 'test' && (
          <Notice title="Test mode">Payments here use Paystack test mode, so no real money is charged. Use Paystack’s test card details.</Notice>
        )}
        {notice && <Notice tone={notice.tone} role={notice.tone === 'warning' ? 'alert' : 'status'}>{notice.text}</Notice>}

        {view && (
          <section className="card panel billing__current">
            <div className="delivery__head">
              <h2 className="panel__title">Current plan</h2>
              <Badge tone={view.paid ? 'green' : 'neutral'}>{view.name}</Badge>
            </div>
            <p className="panel__text">
              {view.paid
                ? `Active until ${formatDate(view.endsOn)} (${view.daysLeft} ${view.daysLeft === 1 ? 'day' : 'days'} left). It does not renew by itself.`
                : 'You are on the Free plan.'}
            </p>
            <Meter label="Products" u={view.products} />
            <Meter label="Orders this month" u={view.orders} />
            {view.pending > 0 && (
              <div>
                <p className="delivery__note">You have a payment that is not confirmed yet.</p>
                <Button variant="secondary" size="sm" onClick={recheck} disabled={busy === 'check'}>Check my payment</Button>
              </div>
            )}
          </section>
        )}

        <div className="plans plans--billing">
          {plans.filter((p) => PAID_PLANS.includes(p.id)).map((p) => (
            <article key={p.id} className={`card plan ${view?.plan === p.id ? 'plan--current' : ''}`.trim()}>
              <h3>{p.name}</h3>
              <p className="plan__price"><strong>{formatNaira(p.price)}</strong> <span>/ 30 days</span></p>
              <ul className="bullets">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
              <Button onClick={() => pay(p.id)} disabled={Boolean(busy)}>
                {busy === p.id ? 'Opening Paystack…' : buttonLabel(view?.plan, p.id, p.price)}
              </Button>
            </article>
          ))}
        </div>
        <p className="delivery__note">
          Each payment gives 30 days and does not renew automatically. Paying for a different plan starts 30 days from today; days left
          on the old plan are not carried over. Each plan has a number of logins for your team (Settings > Team): Free 1, Starter 2, Business 5, Professional 15, Enterprise unlimited. Branches: Professional 3, Enterprise unlimited. Payments are handled by Paystack.
        </p>
      </LoadState>
    </>
  );
}

export default function Billing() {
  const { user } = useAuth();
  const { data } = useWorkspaceContext();
  if (data?.business && user && data.business.owner_id !== user.id) {
    return (
      <>
        <PageTitle title="Billing" />
        <Notice>Only the owner of the business manages billing.</Notice>
      </>
    );
  }
  return <BillingInner />;
}
