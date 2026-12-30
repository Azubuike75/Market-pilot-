import { useState } from 'react';
import Field from '../ui/Field.jsx';
import Button from '../ui/Button.jsx';
import Notice from '../ui/Notice.jsx';
import { addBranch, deleteBranch } from '../../services/branches.js';

// Owner only. Stock is shared by all branches.
export default function BranchesSection({ branches, onChanged }) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [msg, setMsg] = useState({ tone: '', text: '' });
  const [busy, setBusy] = useState(false);

  const act = async (promise, ok) => {
    setBusy(true);
    const { error } = await promise;
    setBusy(false);
    if (error) setMsg({ tone: 'warning', text: error.message });
    else { setMsg({ tone: 'info', text: ok }); onChanged(); }
    return !error;
  };
  const add = async (e) => {
    e.preventDefault();
    if (await act(addBranch(name, address), 'Branch added.')) { setName(''); setAddress(''); }
  };

  return (
    <section className="card panel form">
      <h2 className="panel__title">Branches</h2>
      <p className="panel__text">Put each shop or location here. Assign orders to a branch and limit staff to one branch. Stock is shared across branches. Professional allows 3 branches, Enterprise unlimited.</p>
      {branches.length > 0 && (
        <ul className="kv kv--lines">
          {branches.map((b) => (
            <li key={b.id}>
              <span><strong>{b.name}</strong>{b.address && <><br /><span className="rowcard__sub">{b.address}</span></>}</span>
              <button type="button" className="linkbtn" disabled={busy} onClick={() => { if (window.confirm(`Delete ${b.name}? Its orders stay, but become “No branch”.`)) act(deleteBranch(b.id), 'Branch deleted.'); }}>Delete</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="formgrid" noValidate>
        <Field id="brname" label="Branch name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        <Field id="braddr" label="Address" optional value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="off" />
        {msg.text && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div><Button type="submit" disabled={busy || !name.trim()}>Add branch</Button></div>
      </form>
    </section>
  );
}
