import { useState } from 'react';
import { useToast } from '../context/ToastContext';
import api, { parseError } from '../services/api';
import Field from '../components/Field';
import useResource from '../hooks/useResource';
import { Result } from '../components/FestivalUI';

const empty = { name: '', email: '', password: '', role: 'organizer' };

export default function AdminUsers() {
  const toast = useToast();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [search,setSearch]=useState('');
  const [role,setRole]=useState('');
  const users=useResource('/admin/users?'+new URLSearchParams({search,role}));

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrors({});
    setFormError('');
    try {
      const r = await api.post('/admin/users', form);
      toast.success(r.data.message);
      users.reload();
      setForm(empty);
    } catch (err) {
      const p = parseError(err);
      setFormError(p.message);
      setErrors(p.fields);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="wrap page">
      <h1>Users</h1>
      <div className="two-col">
        <form className="panel form" onSubmit={submit} noValidate>
          <h2>Create User</h2>
          <p className="muted">Create an organizer or judge account. Participants register themselves.</p>
          {formError && <p className="notice notice-error" role="alert">{formError}</p>}
          <Field label="Name" id="u-name" error={errors.name}>
            <input id="u-name" value={form.name} onChange={set('name')} aria-invalid={!!errors.name} />
          </Field>
          <Field label="Email" id="u-email" error={errors.email}>
            <input id="u-email" type="email" value={form.email} onChange={set('email')} aria-invalid={!!errors.email} />
          </Field>
          <Field label="Password" id="u-password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
            <input id="u-password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} aria-invalid={!!errors.password} />
          </Field>
          <Field label="Role" id="u-role" error={errors.role}>
            <select id="u-role" value={form.role} onChange={set('role')}>
              <option value="organizer">Organizer</option>
              <option value="judge">Judge</option>
            </select>
          </Field>
          <button className="btn btn-primary" disabled={submitting}>{submitting ? 'Creating…' : 'Create User'}</button>
        </form>

        <div className="panel form">
          <h2>Account directory</h2>
          <Field label="Search by name or email" id="user-search"><input id="user-search" type="search" value={search} onChange={e=>setSearch(e.target.value)}/></Field>
          <Field label="Filter by role" id="user-filter"><select id="user-filter" value={role} onChange={e=>setRole(e.target.value)}><option value="">All roles</option>{['participant','organizer','administrator','judge'].map(r=><option key={r} value={r}>{r[0].toUpperCase()+r.slice(1)}</option>)}</select></Field>
          <Result resource={users}>{d=><><p className="muted">{d.total} matching accounts</p><ul className="plain-list user-list">{d.users.map(u=><li key={u.id}><div className="card-top"><strong>{u.name}</strong><span className={'badge badge-'+u.role}>{u.role}</span></div><span className="muted">{u.email}</span>{u.university&&<div>{u.university}</div>}</li>)}</ul>{!d.users.length&&<p>No matching accounts.</p>}</>}</Result>
        </div>
      </div>
    </section>
  );
}
