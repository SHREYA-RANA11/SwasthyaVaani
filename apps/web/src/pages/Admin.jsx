import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import Shell from '../components/Shell';
import { Icon, Avatar, Pill, Field, Toast, Skeleton, Empty, timeAgo } from '../components/ui';

const TABS = [
  ['overview', 'Overview', 'dashboard'],
  ['registrations', 'Registrations', 'inbox'],
  ['assignments', 'Assignments', 'userplus'],
  ['workers', 'Add worker', 'shield'],
  ['users', 'All users', 'users'],
];

export default function Admin() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [toast, setToast] = useState('');
  const notify = (m) => { setToast(m); setTimeout(() => setToast(''), 2800); };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const title = tab === 'overview' ? `${greeting}, ${user.name.split(' ')[0]}` : TABS.find((t) => t[0] === tab)[1];

  return (
    <Shell tabs={TABS} tab={tab} setTab={setTab} roleLabel="Administrator" title={title}>
      {tab === 'overview' && <Overview go={setTab} />}
      {tab === 'registrations' && <Registrations notify={notify} />}
      {tab === 'assignments' && <Assignments notify={notify} />}
      {tab === 'workers' && <Workers notify={notify} />}
      {tab === 'users' && <Users />}
      <Toast message={toast} />
    </Shell>
  );
}

const count = (rows, key, val) => rows?.find((r) => r[key] === val)?._count ?? 0;
const ACTIONS = {
  PATIENT_APPROVED: 'Approved a patient registration',
  PATIENT_REJECTED: 'Rejected a patient registration',
  HCW_CREATED: 'Added a healthcare worker',
  PATIENT_ASSIGNED: 'Assigned a healthcare worker to a patient',
  PATIENT_UNASSIGNED: 'Removed a patient\'s healthcare worker',
  PRESCRIPTION_VERIFIED: 'A prescription was verified',
};

function Overview({ go }) {
  const [s, setS] = useState(null);
  useEffect(() => { api('/admin/stats').then(setS); }, []);
  if (!s) return <div className="grid lg:grid-cols-5 gap-4"><Skeleton className="h-44 lg:col-span-3" /><Skeleton className="h-44 lg:col-span-2" /></div>;

  const pending = count(s.byStatus, 'status', 'PENDING');

  return (
    <div className="space-y-4">
      <section className="grid lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 rounded-3xl bg-ink text-white p-7 flex flex-col justify-between gap-6">
          <div>
            <p className="font-display text-6xl">{pending}</p>
            <p className="mt-2 text-lg text-white/80">
              {pending === 0 ? 'No patients are waiting for approval.' : `patient${pending > 1 ? 's are' : ' is'} waiting for approval.`}
            </p>
          </div>
          {pending > 0 && <button onClick={() => go('registrations')} className="btn-accent self-start">Review registrations</button>}
        </div>
        <div className="lg:col-span-2 rounded-3xl bg-turmeric-soft p-7 flex flex-col justify-between gap-6">
          <Icon name="file" size={28} className="text-[#7a5200]" />
          <div>
            <p className="font-display text-5xl">{s.flaggedPrescriptions}</p>
            <p className="mt-1 text-ink/75">prescriptions need a healthcare worker to verify</p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-white border border-ink/10 grid grid-cols-2 divide-x divide-ink/10">
        {[['Patients', count(s.byRole, 'role', 'PATIENT')], ['Healthcare workers', count(s.byRole, 'role', 'HEALTHCARE_WORKER')]].map(([l, n]) => (
          <div key={l} className="p-6"><p className="text-ink/65">{l}</p><p className="font-display text-4xl mt-1">{n}</p></div>
        ))}
      </section>

      <section className="rounded-3xl bg-white border border-ink/10 p-6">
        <h2 className="font-display text-xl mb-4">Recent activity</h2>
        {s.recentActivity.length === 0 ? (
          <p className="text-ink/65">Approvals and new accounts will show up here.</p>
        ) : (
          <ol className="relative border-l-2 border-leaf-soft ml-2 space-y-5">
            {s.recentActivity.map((a) => (
              <li key={a.id} className="pl-5 relative">
                <span className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-leaf ring-4 ring-white" />
                <p className="font-medium">{ACTIONS[a.action] || a.action.replaceAll('_', ' ').toLowerCase()}</p>
                <p className="text-sm text-ink/60">{timeAgo(a.createdAt)}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function WorkerSelect({ workers, value, onChange, empty = 'Assign later', ...rest }) {
  return (
    <select className="input w-auto max-w-64" value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
      <option value="">{empty}</option>
      {workers.map((w) => <option key={w.id} value={w.id}>{w.name} · {w._count.patients} patient{w._count.patients === 1 ? '' : 's'}</option>)}
    </select>
  );
}

function Registrations({ notify }) {
  const [rows, setRows] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [pick, setPick] = useState({});
  const [busyId, setBusyId] = useState(null);
  useEffect(() => { api('/admin/registrations').then(setRows); api('/admin/workers').then(setWorkers); }, []);

  async function decide(p, action) {
    setBusyId(p.id);
    try {
      await api(`/admin/registrations/${p.id}/${action}`, { method: 'PATCH', body: action === 'approve' ? { hcwId: pick[p.id] || undefined } : undefined });
      setRows((r) => r.filter((x) => x.id !== p.id));
      notify(action === 'approve' ? `${p.name} approved` : `${p.name} rejected`);
    } catch (e) { notify(e.message); }
    finally { setBusyId(null); }
  }

  if (!rows) return <div className="space-y-3"><Skeleton /><Skeleton /></div>;
  if (rows.length === 0)
    return <Empty icon="check" title="You're all caught up" hint="New patient sign-ups will appear here for your review." />;

  return (
    <ul className="space-y-3">
      {rows.map((p) => (
        <li key={p.id} className="bg-white rounded-2xl border border-ink/10 p-4 sm:p-5 flex flex-wrap items-center gap-4">
          <Avatar name={p.name} />
          <div className="flex-1 min-w-48">
            <p className="font-semibold text-lg leading-tight">{p.name}</p>
            <p className="text-ink/65 text-sm">{p.email}</p>
            <p className="text-ink/55 text-sm mt-0.5">{p.region ? `${p.region} · ` : ''}Requested {timeAgo(p.createdAt)}</p>
          </div>
          <WorkerSelect workers={workers} value={pick[p.id] || ''} onChange={(v) => setPick({ ...pick, [p.id]: v })} aria-label={`Healthcare worker for ${p.name}`} />
          <div className="flex gap-2">
            <button disabled={busyId === p.id} onClick={() => decide(p, 'reject')} className="btn-danger"><Icon name="x" size={18} /> Reject</button>
            <button disabled={busyId === p.id} onClick={() => decide(p, 'approve')} className="btn-primary"><Icon name="check" size={18} /> Approve</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Assignments({ notify }) {
  const [patients, setPatients] = useState(null);
  const [workers, setWorkers] = useState([]);
  const load = () => { api('/admin/assignments').then(setPatients); api('/admin/workers').then(setWorkers); };
  useEffect(load, []);

  async function assign(p, hcwId) {
    try {
      await api(`/admin/patients/${p.id}/assign`, { method: 'PATCH', body: { hcwId: hcwId || null } });
      notify(hcwId ? `${p.name} assigned` : `${p.name} is now unassigned`);
      load();
    } catch (e) { notify(e.message); }
  }

  if (!patients) return <div className="space-y-3"><Skeleton /><Skeleton /></div>;
  const waiting = patients.filter((p) => !p.assignedHcw).length;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="font-display text-xl mb-3">Healthcare workers</h2>
        {workers.length === 0 ? <p className="text-ink/65">No healthcare workers yet. Add one from the "Add worker" tab.</p> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {workers.map((w) => (
              <div key={w.id} className="bg-white rounded-2xl border border-ink/10 p-4 flex items-center gap-3">
                <Avatar name={w.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate">{w.name}</p>
                  <p className="text-sm text-ink/60 truncate">{w.workPhone || 'No work phone'}</p>
                </div>
                <span className="text-right"><span className="font-display text-2xl block leading-none">{w._count.patients}</span><span className="text-xs text-ink/55">patients</span></span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-display text-xl mb-3">Patients {waiting > 0 && <span className="ml-2 rounded-full bg-turmeric-soft text-[#7a5200] px-2.5 py-0.5 text-sm font-medium">{waiting} waiting</span>}</h2>
        {patients.length === 0 ? <Empty icon="users" title="No approved patients" hint="Approve registrations first, then assign a healthcare worker here." /> : (
          <ul className="space-y-3">
            {patients.map((p) => (
              <li key={p.id} className="bg-white rounded-2xl border border-ink/10 p-4 flex flex-wrap items-center gap-4">
                <Avatar name={p.name} size="sm" />
                <div className="flex-1 min-w-44">
                  <p className="font-semibold leading-tight">{p.name}</p>
                  <p className="text-sm text-ink/60">{p.region || p.email}</p>
                </div>
                <WorkerSelect workers={workers} value={p.assignedHcw?.id || ''} empty="Not assigned" onChange={(v) => assign(p, v)} aria-label={`Healthcare worker for ${p.name}`} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Workers({ notify }) {
  const empty = { name: '', email: '', phone: '', region: '', workPhone: '', availability: '' };
  const [form, setForm] = useState(empty);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(''); setCreated(null);
    try {
      setCreated(await api('/admin/healthcare-workers', { method: 'POST', body: Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim() !== '')) }));
      setForm(empty);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function copy() {
    await navigator.clipboard.writeText(created.tempPassword);
    notify('Password copied');
  }

  return (
    <div className="grid xl:grid-cols-[1fr_340px] gap-6 items-start">
      <form onSubmit={submit} className="bg-white rounded-3xl border border-ink/10 p-6 sm:p-8 grid sm:grid-cols-2 gap-5">
        <Field label="Full name"><input className="input" required value={form.name} onChange={set('name')} /></Field>
        <Field label="Email"><input className="input" type="email" required value={form.email} onChange={set('email')} /></Field>
        <Field label="Phone"><input className="input" value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Region"><input className="input" value={form.region} onChange={set('region')} /></Field>
        <Field label="Work phone (patients call this)"><input className="input" placeholder="+91 98765 43210" value={form.workPhone} onChange={set('workPhone')} /></Field>
        <Field label="Availability"><input className="input" placeholder="Mon to Sat, 9 am to 6 pm" value={form.availability} onChange={set('availability')} /></Field>
        {error && <p role="alert" className="sm:col-span-2 rounded-xl bg-clay-soft text-clay px-4 py-3 text-sm font-medium">{error}</p>}
        <div className="sm:col-span-2"><button className="btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button></div>
      </form>

      {created ? (
        <div className="rounded-3xl bg-turmeric-soft border border-turmeric/40 p-6">
          <p className="font-display text-xl">Account ready</p>
          <p className="mt-1 text-ink/75 break-words">{created.email}</p>
          <p className="mt-5 text-sm text-ink/70">Temporary password</p>
          <div className="mt-1 flex items-center gap-2">
            <code className="flex-1 rounded-xl bg-white px-3 py-2.5 font-semibold tracking-wide">{created.tempPassword}</code>
            <button onClick={copy} className="btn-ghost p-2.5" aria-label="Copy password"><Icon name="copy" size={18} /></button>
          </div>
          <p className="mt-4 text-sm text-ink/70">Share it securely. The worker must choose a new password at first sign-in.</p>
        </div>
      ) : (
        <div className="rounded-3xl bg-leaf-soft p-6">
          <p className="font-display text-xl">How it works</p>
          <p className="mt-2 text-ink/75">We create the account with a one-time password. The worker changes it the first time they sign in.</p>
        </div>
      )}
    </div>
  );
}

function Users() {
  const [rows, setRows] = useState(null);
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { setRows(null); api(`/admin/users${role ? `?role=${role}` : ''}`).then(setRows); }, [role]);

  const shown = rows?.filter((u) => (u.name + u.email).toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-56">
          <Icon name="search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/45" />
          <input className="input pl-10" placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
        </div>
        <select className="input w-auto" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
          <option value="">Every role</option><option value="PATIENT">Patients</option>
          <option value="HEALTHCARE_WORKER">Healthcare workers</option><option value="ADMIN">Admins</option>
        </select>
      </div>
      {!shown ? <Skeleton className="h-64" /> : shown.length === 0 ? (
        <Empty icon="users" title="No one found" hint="Try a different name or clear the role filter." />
      ) : (
        <div className="bg-white rounded-3xl border border-ink/10 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-sm text-ink/60 border-b border-ink/10">
              <tr><th className="px-5 py-3 font-medium">Person</th><th className="px-5 py-3 font-medium">Role</th><th className="px-5 py-3 font-medium">Status</th></tr>
            </thead>
            <tbody>
              {shown.map((u) => (
                <tr key={u.id} className="border-b border-ink/5 last:border-0 hover:bg-mist/60">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} size="sm" />
                      <div><p className="font-semibold leading-tight">{u.name}</p><p className="text-sm text-ink/60">{u.email}</p></div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5"><Pill value={u.role} /></td>
                  <td className="px-5 py-3.5"><Pill value={u.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
