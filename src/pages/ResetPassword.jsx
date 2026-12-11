import { useState } from 'react';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import NotLiveNotice from '../components/layout/NotLiveNotice.jsx';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import Notice from '../components/ui/Notice.jsx';
import { Link, useRouter } from '../lib/router.jsx';
import { useAuth } from '../lib/auth.jsx';
import { passwordProblem } from '../lib/validators.js';
import { updatePassword } from '../services/auth.js';

export default function ResetPassword() {
  const { session, loading, configured } = useAuth();
  const { navigate } = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const problem = passwordProblem(password);
    setError(problem);
    if (problem) return;
    setBusy(true);
    setMessage('');
    const { error: err } = await updatePassword({ password });
    setBusy(false);
    if (err) setMessage(err.message);
    else navigate('/app');
  };

  let body;
  if (!configured) {
    body = <NotLiveNotice title="Password reset isn’t live yet">Accounts are not connected on this site.</NotLiveNotice>;
  } else if (loading) {
    body = <div className="skeleton" style={{ height: 120 }} />;
  } else if (!session) {
    body = (
      <Notice tone="warning" title="This reset link has expired or was already used" role="alert">
        Ask for a new one on the <Link to="/forgot-password">forgot password</Link> page.
      </Notice>
    );
  } else {
    body = (
      <form onSubmit={submit} noValidate className="form">
        <Field id="password" label="New password" type="password" autoComplete="new-password" hint="At least 8 characters." value={password} onChange={(e) => setPassword(e.target.value)} error={error} />
        {message && <Notice tone="warning" role="alert">{message}</Notice>}
        <Button type="submit" block size="lg" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</Button>
      </form>
    );
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="Pick a password you have not used before.">
      {body}
    </AuthLayout>
  );
}
