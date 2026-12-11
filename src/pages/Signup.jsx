import { useState } from 'react';
import AuthLayout from '../components/layout/AuthLayout.jsx';
import NotLiveNotice from '../components/layout/NotLiveNotice.jsx';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import Notice from '../components/ui/Notice.jsx';
import { Link, useRouter } from '../lib/router.jsx';
import { isEmail, passwordProblem } from '../lib/validators.js';
import { signUp } from '../services/auth.js';
import { plans } from '../data/content.js';
import { formatNaira } from '../lib/format.js';

export default function Signup() {
  const { query } = useRouter();
  const plan = plans.find((p) => p.id === query.plan && p.price > 0);

  const [values, setValues] = useState({ name: '', businessName: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!values.name.trim()) next.name = 'Enter your full name.';
    if (!isEmail(values.email)) next.email = 'Enter a valid email address, like name@example.com.';
    const pw = passwordProblem(values.password);
    if (pw) next.password = pw;
    setErrors(next);
    if (Object.keys(next).length) return;

    setStatus('loading');
    const { error } = await signUp(values);
    setStatus(error?.code === 'not_connected' ? 'not_live' : 'idle');
  };

  return (
    <AuthLayout title="Create your account" subtitle="Start free. No payment details are asked for.">
      {plan && (
        <Notice title={`Interested in ${plan.name}?`}>
          {plan.name} is a proposed package at {formatNaira(plan.price)}/month. Billing is not active, so you would
          start on Free.
        </Notice>
      )}
      {status === 'not_live' ? (
        <NotLiveNotice title="Sign-up isn’t live yet">
          MarketPilot is an early preview, so no account was created. Nothing you typed was saved or sent.
        </NotLiveNotice>
      ) : (
        <form onSubmit={submit} noValidate className="form">
          <Field id="name" label="Full name" autoComplete="name" value={values.name} onChange={set('name')} error={errors.name} />
          <Field id="businessName" label="Business name" optional autoComplete="organization" value={values.businessName} onChange={set('businessName')} />
          <Field id="email" label="Email" type="email" autoComplete="email" value={values.email} onChange={set('email')} error={errors.email} />
          <Field id="password" label="Password" type="password" autoComplete="new-password" hint="At least 8 characters." value={values.password} onChange={set('password')} error={errors.password} />
          <Button type="submit" block size="lg" disabled={status === 'loading'}>
            {status === 'loading' ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
      )}
      <p className="auth__switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
