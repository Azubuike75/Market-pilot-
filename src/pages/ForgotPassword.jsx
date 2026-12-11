import { useState } from 'react';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import NotLiveNotice from '../components/layout/NotLiveNotice.jsx';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import Notice from '../components/ui/Notice.jsx';
import { Link } from '../lib/router.jsx';
import { isEmail } from '../lib/validators.js';
import { requestPasswordReset } from '../services/auth.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(email)) {
      setError('Enter a valid email address, like name@example.com.');
      return;
    }
    setError('');
    setStatus('loading');
    setMessage('');
    const { error: result } = await requestPasswordReset({ email });
    if (!result) setStatus('sent');
    else if (result.code === 'not_connected') setStatus('not_live');
    else {
      setStatus('idle');
      setMessage(result.message);
    }
  };

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your email and we will send you a reset link once accounts are live.">
      {status === 'sent' ? (
        <Notice title="Check your email">
          If an account exists for <strong>{email}</strong>, a link to choose a new password is on its way.
        </Notice>
      ) : status === 'not_live' ? (
        <NotLiveNotice title="Password reset isn’t live yet">
          Accounts are not connected on this site, so no email was sent. Nothing you typed was saved.
        </NotLiveNotice>
      ) : (
        <form onSubmit={submit} noValidate className="form">
          <Field id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          {message && <Notice tone="warning" role="alert">{message}</Notice>}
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
