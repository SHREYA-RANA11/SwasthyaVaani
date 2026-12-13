import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Field, Icon } from '../components/ui';
import AuthShell from './AuthShell';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', region: '', language: 'en' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await api('/auth/register', { method: 'POST', body: form }); setDone(true); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (done)
    return (
      <AuthShell title="Request sent" subtitle="An admin will review your registration. You can sign in once it is approved.">
        <span className="grid size-14 place-items-center rounded-full bg-leaf-soft text-leaf mb-6"><Icon name="check" size={28} /></span>
        <Link to="/login" className="btn-primary w-full py-3">Back to sign in</Link>
      </AuthShell>
    );

  return (
    <AuthShell title="Create your account" subtitle="An admin approves every new patient before first sign-in.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name"><input className="input" required autoComplete="name" value={form.name} onChange={set('name')} /></Field>
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={form.email} onChange={set('email')} /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Phone"><input className="input" autoComplete="tel" value={form.phone} onChange={set('phone')} /></Field>
          <Field label="City or region"><input className="input" value={form.region} onChange={set('region')} /></Field>
        </div>
        <Field label="Preferred language">
          <select className="input" value={form.language} onChange={set('language')}>
            <option value="en">English</option><option value="hi">हिन्दी</option><option value="gu">ગુજરાતી</option>
          </select>
        </Field>
        <Field label="Password"><input className="input" type="password" minLength={8} required autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={set('password')} /></Field>
        {error && <p role="alert" className="rounded-xl bg-clay-soft text-clay px-4 py-3 text-sm font-medium">{error}</p>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Sending…' : 'Request access'}</button>
      </form>
      <p className="mt-6 text-center text-ink/70">Already registered? <Link to="/login" className="font-semibold text-ink underline underline-offset-4">Sign in</Link></p>
    </AuthShell>
  );
}
