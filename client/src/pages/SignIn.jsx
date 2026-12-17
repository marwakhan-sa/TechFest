import { useState } from 'react';
import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useAuth, ROLE_HOME } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { parseError } from '../services/api';
import Field from '../components/Field';
import Spinner from '../components/Spinner';

export default function SignIn() {
  const { user, loading, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <Spinner full label="Loading" />;
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const errs = {};
    if (!form.email.trim()) errs.email = 'Enter your email.';
    if (!form.password) errs.password = 'Enter your password.';
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      const u = await login(form.email, form.password);
      toast.success(`Welcome back, ${u.name}.`);
      navigate(ROLE_HOME[u.role], { replace: true });
    } catch (err) {
      const p = parseError(err);
      setFormError(p.message);
      setErrors(p.status === 400 ? p.fields : {});
      setSubmitting(false);
    }
  };

  return (
    <section className="wrap page auth">
      <h1>Sign In</h1>
      {location.state?.registered && (
        <p className="notice notice-success" role="status">Registration complete. Sign in with your new account.</p>
      )}
      <form className="panel form" onSubmit={submit} noValidate>
        {formError && <p className="notice notice-error" role="alert">{formError}</p>}
        <Field label="Email" id="email" error={errors.email}>
          <input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} aria-invalid={!!errors.email} />
        </Field>
        <Field label="Password" id="password" error={errors.password}>
          <input id="password" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} aria-invalid={!!errors.password} />
        </Field>
        <button className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign In'}
        </button>
        <p className="muted center">New here? <Link to="/register">Register as a participant</Link></p>
      </form>
    </section>
  );
}
