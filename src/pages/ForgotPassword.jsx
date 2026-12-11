import { useState } from 'react';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import NotLiveNotice from '../components/layout/NotLiveNotice.jsx';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import { Link } from '../lib/router.jsx';
import { isEmail } from '../lib/validators.js';
import { requestPasswordReset } from '../services/auth.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('idle');

  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(email)) {
      setError('Enter a valid email address, like name@example.com.');
      return;
    }
    setError('');
    setStatus('loading');
    const { error: result } = await requestPasswordReset({ email });
    setStatus(result?.code === 'not_connected' ? 'not_live' : 'idle');
  };

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your email and we will send you a reset link once accounts are live.">
      {status === 'not_live' ? (
        <NotLiveNotice title="Password reset isn’t live yet">
          There are no accounts yet, so no email was sent. Nothing you typed was saved.
        </NotLiveNotice>
      ) : (
        <form onSubmit={submit} noValidate className="form">
          <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          <Button type="submit" block size="lg" disabled={status === 'loading'}>
            {status === 'loading' ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
      <p className="auth__switch">
        Remembered it? <Link to="/login">Back to log in</Link>
      </p>
    </AuthLayout>
  );
}
