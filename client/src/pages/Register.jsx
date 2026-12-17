import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth, ROLE_HOME } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { parseError } from '../services/api';
import Field from '../components/Field';
import Spinner from '../components/Spinner';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Register() {
  const { user, loading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', university: '', academicDivision: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <Spinner full label="Loading" />;
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Quick feedback only - the server re-validates everything.
  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required.';
    if (!form.email.trim()) e.email = 'Email is required.';
    else if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (!form.password) e.password = 'Password is required.';
    else if (form.password.length < 8) e.password = 'Password must be at least 8 characters.';
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) e.password = 'Password must contain at least one letter and one number.';
    if (!form.university.trim()) e.university = 'University is required.';
    if (!form.academicDivision) e.academicDivision = 'Choose your academic division.';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (submitting) return;
    const errs = validate();
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      await api.post('/auth/register', form);
      toast.success('Registration successful. Please sign in.');
      navigate('/signin', { replace: true, state: { registered: true } });
    } catch (err) {
      const p = parseError(err);
      setFormError(p.message);
      setErrors(p.fields);
      setSubmitting(false);
    }
  };

  return (
    <section className="wrap page auth">
      <h1>Register</h1>
      <p className="muted">Create a participant account to join the festival.</p>
      <form className="panel form" onSubmit={submit} noValidate>
        {formError && <p className="notice notice-error" role="alert">{formError}</p>}
        <Field label="Name" id="name" error={errors.name}>
          <input id="name" autoComplete="name" value={form.name} onChange={set('name')} aria-invalid={!!errors.name} />
        </Field>
        <Field label="Email" id="email" error={errors.email}>
          <input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} aria-invalid={!!errors.email} />
        </Field>
        <Field label="Password" id="password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
          <input id="password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} aria-invalid={!!errors.password} />
        </Field>
        <Field label="University" id="university" error={errors.university}>
          <input id="university" autoComplete="organization" value={form.university} onChange={set('university')} aria-invalid={!!errors.university} />
        </Field>
        <Field label="Academic Division" id="academicDivision" error={errors.academicDivision}>
          <select id="academicDivision" value={form.academicDivision} onChange={set('academicDivision')} aria-invalid={!!errors.academicDivision}>
            <option value="">Select a division</option>
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
          </select>
        </Field>
        <button className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Registering…' : 'Register'}
        </button>
        <p className="muted center">Already registered? <Link to="/signin">Sign In</Link></p>
      </form>
    </section>
  );
}
