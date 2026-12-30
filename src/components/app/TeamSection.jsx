import { useCallback, useEffect, useState } from 'react';
import Field from '../ui/Field.jsx';
import Select from '../ui/Select.jsx';
import Button from '../ui/Button.jsx';
import Notice from '../ui/Notice.jsx';
import { cancelInvite, inviteMember, listTeam, removeMember } from '../../services/team.js';

export default function TeamSection({ branches = [] }) {
  const [branch, setBranch] = useState('');
  const bname = (id) => branches.find((b) => b.id === id)?.name;
  const [team, setTeam] = useState(null);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState({ tone: '', text: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: err } = await listTeam();
    if (err) setError(err.message);
    else { setTeam(data); setError(''); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (error) return <section className="card panel"><h2 className="panel__title">Team</h2><Notice tone="warning">{error}</Notice></section>;
  if (!team || !team.is_owner) return null;

  const used = 1 + team.members.length + team.invites.length;
  const act = async (promise, ok) => {
    setBusy(true);
    const { error: err } = await promise;
    setBusy(false);
    if (err) setMsg({ tone: 'warning', text: err.message });
    else { setMsg({ tone: 'info', text: ok }); load(); }
    return !err;
  };
  const invite = async (e) => {
    e.preventDefault();
    if (await act(inviteMember(email, branch || null), 'Invite saved. Ask them to sign up or log in with this email.')) { setEmail(''); setBranch(''); }
  };

  return (
    <section className="card panel form">
      <h2 className="panel__title">Team</h2>
      <p className="panel__text">{team.cap >= 1000 ? `Logins used: ${used} (unlimited on your plan).` : `Logins used: ${used} of ${team.cap}.`} Staff can use orders, products, payments and deliveries. Only you can change settings, billing and the team.</p>
      <ul className="kv kv--lines">
        <li><span>{team.owner_email}</span><strong>Owner</strong></li>
        {team.members.map((m) => (
          <li key={m.user_id}><span>{m.email}{m.branch_id && bname(m.branch_id) && <em className="rowcard__sub"> · {bname(m.branch_id)} only</em>}</span><button type="button" className="linkbtn" disabled={busy} onClick={() => { if (window.confirm(`Remove ${m.email}? They lose access straight away.`)) act(removeMember(m.user_id), 'Removed.'); }}>Remove</button></li>
        ))}
        {team.invites.map((i) => (
          <li key={i.id}><span>{i.email} <em className="rowcard__sub">(invited{i.branch_id && bname(i.branch_id) ? `, ${bname(i.branch_id)} only` : ''})</em></span><button type="button" className="linkbtn" disabled={busy} onClick={() => act(cancelInvite(i.id), 'Invite cancelled.')}>Cancel</button></li>
        ))}
      </ul>
      <form onSubmit={invite} className="formgrid" noValidate>
        <Field id="tinv" label="Invite by email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} hint="They create an account with this email, confirm it, and join your business." />
        {branches.length > 0 && (
          <Select id="tbranch" label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)}>
            <option value="">All branches</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name} only</option>)}
          </Select>
        )}
        {msg.text && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div><Button type="submit" disabled={busy || !email.trim()}>Send invite</Button></div>
      </form>
    </section>
  );
}
