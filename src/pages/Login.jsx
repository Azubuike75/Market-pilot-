import { useState } from 'react';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import NotLiveNotice from '../components/layout/NotLiveNotice.jsx';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import { Link } from '../lib/router.jsx';
import { isEmail } from '../lib/validators.js';
import { signIn } from '../services/auth.js';

export default function Login() {
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!isEmail(values.email)) next.email = 'Enter a valid email address, like name@example.com.';
    if (!values.password) next.password = 'Enter your password.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setStatus('loading');
    const { error } = await signIn(values);
    setStatus(error?.code === 'not_connected' ? 'not_live' : 'idle');
  };

  return (
    <AuthLayout title="Log in" subtitle="Welcome back. Log in to your MarketPilot account.">
      {status === 'not_live' ? (
        <NotLiveNotice title="Login isn’t live yet">
          MarketPilot is an early preview, so there are no accounts to log in to. Nothing you typed was saved or sent.
        </NotLiveNotice>
      ) : (
        <form onSubmit={submit} noValidate className="form">
          <Field id="email" label="Email" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} />
          <Field id="password" label="Password" type="password" autoComplete="current-password" value={values.password} onChange={set('password')} error={errors.password} />
          <p className="form__aside">
            <Link to="/forgot-password">Forgot password?</Link>
          </p>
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
