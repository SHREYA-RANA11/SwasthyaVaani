import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Field } from '../components/ui';
import AuthShell from './AuthShell';

// Shown when a healthcare worker signs in with the temporary password
export default function ChangePassword() {
  const { refresh } = useAuth();
  const nav = useNavigate();
  const [pw, setPw] = useState({ next: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (pw.next !== pw.confirm) return setError('The two passwords do not match.');
    setBusy(true); setError('');
    try {
      await api('/auth/change-password', { method: 'POST', body: { newPassword: pw.next } });
      await refresh();
      nav('/');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell title="Choose a new password" subtitle="You signed in with a temporary password. Set your own to continue.">
      <form onSubmit={submit} className="space-y-5">
        <Field label="New password">
          <input className="input" type="password" minLength={8} required autoComplete="new-password" placeholder="At least 8 characters"
            value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
        </Field>
        <Field label="Confirm password">
          <input className="input" type="password" required autoComplete="new-password"
            value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
        </Field>
        {error && <p role="alert" className="rounded-xl bg-clay-soft text-clay px-4 py-3 text-sm font-medium">{error}</p>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button>
      </form>
    </AuthShell>
  );
}
