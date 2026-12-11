import { useState } from 'react';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import NotLiveNotice from '../components/layout/NotLiveNotice.jsx';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import Notice from '../components/ui/Notice.jsx';
import { Link, useRouter } from '../lib/router.jsx';
import { isEmail } from '../lib/validators.js';
import { signIn } from '../services/auth.js';

export default function Login() {
  const { navigate, query } = useRouter();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const next = query.next && query.next.startsWith('/app') ? query.next : '/app';

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!isEmail(values.email)) found.email = 'Enter a valid email address, like name@example.com.';
    if (!values.password) found.password = 'Enter your password.';
    setErrors(found);
    if (Object.keys(found).length) return;

    setStatus('loading');
    setMessage('');
    const { error } = await signIn(values);
    if (!error) return navigate(next);
    if (error.code === 'not_connected') setStatus('not_live');
    else {
      setStatus('idle');
      setMessage(error.message);
    }
    return undefined;
  };

  return (
    <AuthLayout title="Log in" subtitle="Welcome back. Log in to your MarketPilot account.">
      {status === 'not_live' ? (
        <NotLiveNotice title="Login isn’t live yet">
          Accounts are not connected on this site, so there is nothing to log in to. Nothing you typed was saved or sent.
        </NotLiveNotice>
      ) : (
        <form onSubmit={submit} noValidate className="form">
          <Field id="email" label="Email" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} />
          <Field id="password" label="Password" type="password" autoComplete="current-password" value={values.password} onChange={set('password')} error={errors.password} />
          <p className="form__aside">
            <Link to="/forgot-password">Forgot password?</Link>
          </p>
          {message && <Notice tone="warning" role="alert">{message}</Notice>}
          <Button type="submit" block size="lg" disabled={status === 'loading'}>
            {status === 'loading' ? 'Logging in…' : 'Log in'}
          </Button>
        </form>
      )}
      <p className="auth__switch">
        New to MarketPilot? <Link to="/signup">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
