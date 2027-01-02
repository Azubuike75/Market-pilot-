import { useEffect, useState } from 'react';
import Button from '../ui/Button.jsx';
import Notice from '../ui/Notice.jsx';
import { BASE } from '../../lib/router.jsx';
import { progress, referralLink } from '../../lib/referral.js';
import { shareLink } from '../../lib/promos.js';
import { myReferrals } from '../../services/referral.js';

// Owner only. Shows the seller's link and how close they are to a free Starter month.
export default function ReferralSection({ onChanged }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    myReferrals().then((res) => {
      if (!live) return;
      if (res.error) setError(res.error.message);
      else {
        setInfo(res.data);
        if (res.data?.granted_now > 0) onChanged?.();
      }
    });
    return () => { live = false; };
  }, []);

  if (error) return <section className="card panel"><h2 style={{ fontSize: '1.1rem' }}>Refer and earn</h2><Notice tone="warning">{error}</Notice></section>;
  if (!info || !info.enabled) return null;

  const link = referralLink(info.code, window.location.origin, BASE);
  const p = progress(info);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.prompt('Copy this link', link); }
  };

  return (
    <section className="card panel" aria-label="Refer and earn">
      <h2 style={{ fontSize: '1.1rem' }}>Refer and earn</h2>
      <p className="delivery__note">Every {info.needed} shops you bring that are really using MarketPilot earns you {info.reward_days} days of the Starter plan, free.</p>
      <div className="rowcard__actions">
        <Button variant="secondary" size="sm" onClick={copy}>{copied ? 'Copied' : 'Copy my link'}</Button>
        <a className="linkbtn" href={shareLink(`Run your business with MarketPilot: ${link}`)} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
      </div>
      <p className="rowcard__sub" style={{ wordBreak: 'break-all' }}>{link}</p>
      <p><strong>{p.done} of {p.needed}</strong> toward your next free month. {info.rewards > 0 ? `Free months earned so far: ${info.rewards}.` : ''}</p>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={p.needed} aria-valuenow={p.done} aria-label="Referral progress" style={{ height: 8, borderRadius: 4, background: 'var(--border, #e5e7eb)', overflow: 'hidden' }}>
        <div style={{ width: `${p.percent}%`, height: '100%', background: 'var(--primary, #4f46e5)' }} />
      </div>
      {info.waiting && <Notice tone="info">You have a free month waiting. It starts when your Free or Starter plan is active, so it is not wasted on a higher plan.</Notice>}
      {info.granted_now > 0 && <Notice tone="success">You earned {info.granted_now} free Starter {info.granted_now === 1 ? 'month' : 'months'}.</Notice>}
      <p className="delivery__note">A shop counts when its owner has confirmed their email and has added at least 3 products and 3 orders. {info.joined} joined with your link, {info.qualified} counted.</p>
      {info.referrals.length > 0 && (
        <ul className="rows">
          {info.referrals.map((r, i) => (
            <li key={i} className="rowcard__sub">
              Shop {i + 1}: {r.qualified ? 'counted' : `not counted yet. Still needs: ${r.missing.join(', ')}.`}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
