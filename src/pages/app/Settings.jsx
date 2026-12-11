import { useEffect, useState } from 'react';
import PageTitle from '../../components/app/PageTitle.jsx';
import LoadState from '../../components/app/LoadState.jsx';
import Field from '../../components/ui/Field.jsx';
import Button from '../../components/ui/Button.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { useRouter } from '../../lib/router.jsx';
import { useWorkspaceContext } from '../../hooks/WorkspaceContext.jsx';
import { updateBusinessName } from '../../services/data.js';
import { signOut } from '../../services/auth.js';

export default function Settings() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { data, loading, error, reload } = useWorkspaceContext();
  const [name, setName] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [status, setStatus] = useState({ tone: '', text: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data?.business) setName(data.business.name);
  }, [data?.business?.id]);

  const save = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setFieldError('Enter your business name.');
      return;
    }
    setFieldError('');
    setBusy(true);
    const { error: err } = await updateBusinessName(data.business.id, name.trim());
    setBusy(false);
    if (err) setStatus({ tone: 'warning', text: err.message });
    else {
      setStatus({ tone: 'info', text: 'Saved.' });
      await reload();
    }
  };

  return (
    <>
      <PageTitle title="Settings" />
      <LoadState loading={loading} error={error}>
        <form className="card panel form" onSubmit={save} noValidate>
          <h2 className="panel__title">Business</h2>
          <Field id="bname" label="Business name" value={name} onChange={(e) => setName(e.target.value)} error={fieldError} />
          {status.text && <Notice tone={status.tone}>{status.text}</Notice>}
          <div><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></div>
        </form>
        <section className="card panel">
          <h2 className="panel__title">Account</h2>
          <p className="panel__text">Signed in as <strong>{user?.email}</strong></p>
          <div>
            <Button variant="secondary" onClick={async () => { await signOut(); navigate('/'); }}>Sign out</Button>
          </div>
        </section>
      </LoadState>
    </>
  );
}
