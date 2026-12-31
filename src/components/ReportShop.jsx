// A buyer reports a shop. No sign-in. The report is saved for the MarketPilot owner to review.
import { useState } from 'react';
import Button from './ui/Button.jsx';
import Field from './ui/Field.jsx';
import Select from './ui/Select.jsx';
import Notice from './ui/Notice.jsx';
import { REPORT_REASONS, validateReport } from '../lib/store.js';
import { reportShop } from '../services/store.js';
import { notifyReport } from '../services/team.js';

export default function ReportShop({ slug, orderRef = '' }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ reason: '', message: '', contact: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const found = validateReport(f);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setProblem('');
    const { data, error } = await reportShop(slug, f, orderRef);
    setBusy(false);
    if (error) setProblem(error.message);
    else {
      setSent(true);
      if (data) notifyReport(data);
    }
  };

  if (sent) return <Notice tone="success" role="status">Thank you. We received your report and will look into it.</Notice>;
  if (!open) return <p><button type="button" className="linkbtn" onClick={() => setOpen(true)}>Report this shop</button></p>;

  return (
    <form className="card track__card formgrid" onSubmit={submit} noValidate>
      <h2 style={{ fontSize: '1.05rem' }}>Report this shop</h2>
      <Select id="rp-reason" label="What went wrong?" value={f.reason} onChange={set('reason')} error={errors.reason}>
        <option value="">Choose one</option>
        {REPORT_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
      </Select>
      <Field id="rp-msg" label="What happened" value={f.message} onChange={set('message')} error={errors.message} />
      <Field id="rp-contact" label="Your phone or email" value={f.contact} onChange={set('contact')} error={errors.contact} optional hint="So we can reach you. The shop does not see it." />
      {problem && <Notice tone="warning" role="alert">{problem}</Notice>}
      <div className="rowcard__actions">
        <Button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</Button>
        <button type="button" className="linkbtn" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
