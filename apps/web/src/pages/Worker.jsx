import { useEffect, useState } from 'react';
import { api } from '../api';
import Shell from '../components/Shell';
import { Icon, Avatar, Field, Toast, Skeleton, Empty, timeAgo } from '../components/ui';
import { FREQ } from '../constants';
import AuthImage from '../components/AuthImage';

const TABS = [
  ['queue', 'Review queue', 'file'],
  ['patients', 'My patients', 'users'],
  ['calls', 'Call requests', 'phone'],
  ['followups', 'Follow-ups', 'inbox'],
];
const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function Worker() {
  const [tab, setTab] = useState('queue');
  const [toast, setToast] = useState('');
  const notify = (m) => { setToast(m); setTimeout(() => setToast(''), 2800); };

  return (
    <Shell tabs={TABS} tab={tab} setTab={setTab} roleLabel="Healthcare worker" title={TABS.find((t) => t[0] === tab)[1]}>
      {tab === 'queue' && <Queue notify={notify} />}
      {tab === 'patients' && <Patients notify={notify} />}
      {tab === 'calls' && <CallRequests notify={notify} />}
      {tab === 'followups' && <FollowUps notify={notify} />}
      <Toast message={toast} />
    </Shell>
  );
}

/* ---------------- Review queue ---------------- */

function Queue({ notify }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => { api('/worker/prescriptions').then(setRows); }, []);

  if (open)
    return (
      <ReviewPanel rx={open} onBack={() => setOpen(null)}
        onDone={() => { setRows((r) => r.filter((x) => x.id !== open.id)); setOpen(null); notify('Prescription verified'); }} />
    );

  if (!rows) return <div className="space-y-3"><Skeleton /><Skeleton /></div>;
  if (rows.length === 0)
    return <Empty icon="check" title="Nothing to review" hint="Prescriptions the scanner is unsure about will appear here." />;

  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id} className="bg-white rounded-2xl border border-ink/10 p-4 sm:p-5 flex flex-wrap items-center gap-4">
          <Avatar name={r.patient.name} />
          <div className="flex-1 min-w-48">
            <p className="font-semibold text-lg leading-tight">{r.patient.name}</p>
            <p className="text-sm text-ink/60">Uploaded {timeAgo(r.createdAt)}</p>
          </div>
          {r.confidence != null && (
            <span className="rounded-full bg-turmeric-soft text-[#7a5200] px-3 py-1 text-sm font-medium">{Math.round(r.confidence * 100)}% sure</span>
          )}
          <button onClick={() => setOpen(r)} className="btn-primary">Review</button>
        </li>
      ))}
    </ul>
  );
}

const blank = () => ({ name: '', dose: '', frequency: '', times: [], days: '', uncertain: true });

function ReviewPanel({ rx, onBack, onDone }) {
  // Pre-fill from the OCR output: an array of { name, dose, frequency, days? }
  const [meds, setMeds] = useState(() =>
    Array.isArray(rx.extracted) && rx.extracted.length
      ? rx.extracted.map((m, sourceIndex) => {
          const frequency = FREQ[m.frequency] ? m.frequency : '';
          const suppliedDays = m.days != null && Number.isInteger(Number(m.days)) && Number(m.days) >= 1 && Number(m.days) <= 90 ? Number(m.days) : '';
          return {
            name: m.name || '',
            dose: m.dose || '',
            frequency,
            sourceIndex,
            // App reminder times are generated from the worker-confirmed frequency,
            // not copied from potentially unreliable OCR output.
            times: frequency ? FREQ[frequency] : [],
            days: suppliedDays,
            uncertain: !!m.uncertain,
          };
        })
      : [blank()]
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const edit = (i, patch) => setMeds((list) => list.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  async function verify() {
    setBusy(true); setError('');
    try {
      await api(`/worker/prescriptions/${rx.id}/verify`, {
        method: 'POST',
        body: { medicines: meds.map((m) => ({ ...m, days: Number(m.days) })) },
      });
      onDone();
    } catch (e) { setError(e.message); setBusy(false); }
  }

  return (
    <>
      <button onClick={onBack} className="text-ink/70 underline underline-offset-4 mb-5 cursor-pointer">← Back to queue</button>
      <p className="text-ink/65 mb-5">Compare every field with the original prescription. Do not guess unclear details; ask the patient or prescriber for clarification before creating a schedule. Patient: <b className="text-ink">{rx.patient.name}</b></p>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <section className="bg-white rounded-3xl border border-ink/10 p-4">
          <AuthImage src={`/api/prescriptions/${rx.id}/image`} alt="Uploaded prescription" className="w-full rounded-2xl" />
          {rx.ocrText && (
            <details className="mt-4">
              <summary className="font-semibold cursor-pointer">Text the scanner read</summary>
              <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-mist p-3 text-sm">{rx.ocrText}</pre>
            </details>
          )}
        </section>

        <section className="space-y-4">
          {meds.map((m, i) => (
            <div key={i} className="bg-white rounded-3xl border border-ink/10 p-5 grid grid-cols-2 gap-4">
              <div className="col-span-2 flex items-center justify-between">
                <span className="font-semibold">Medicine {i + 1}{m.uncertain && <span className="ml-2 rounded-full bg-clay-soft text-clay px-2.5 py-0.5 text-sm font-medium">Please double-check</span>}</span>
                {m.sourceIndex === undefined && meds.length > 1 && (
  <button
    onClick={() => setMeds(meds.filter((_, j) => j !== i))}
    className="text-ink/50 hover:text-clay cursor-pointer"
    aria-label="Remove medicine"
  >
    <Icon name="x" size={18} />
  </button>
)}
              </div>
              <Field label="Name"><input className="input" value={m.name} onChange={(e) => edit(i, { name: e.target.value })} /></Field>
              <Field label="Dose"><input className="input" value={m.dose} onChange={(e) => edit(i, { dose: e.target.value })} /></Field>
              <Field label="How often (confirm from prescription)">
                <select className="input" value={m.frequency} onChange={(e) => edit(i, { frequency: e.target.value, times: FREQ[e.target.value] || [] })}>
                  <option value="">Select frequency</option>
                  {Object.keys(FREQ).map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </Field>
              <Field label="Duration (confirm from prescription)">
                <select className="input" value={m.days} onChange={(e) => edit(i, { days: e.target.value })}>
                  <option value="">Select duration</option>
                  {[1, 2, 3, 5, 7, 10, 14, 21, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
                </select>
              </Field>
              <p className="col-span-2 text-sm text-ink/60">Reminder times: {m.times.length ? m.times.join(', ') : 'Select a frequency to set reminder times.'} These are app reminder times, not a replacement for the doctor's written instructions.</p>
            </div>
          ))}
          <button onClick={() => { setMeds([...meds, blank()]); setConfirmed(false); }} className="btn-ghost w-full">+ Add another medicine</button>
          <label className="flex items-start gap-3 rounded-xl border border-ink/15 bg-mist p-4 text-sm">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />
            <span>I have compared every medicine name, dose, frequency and duration above with the original prescription. I have not guessed any unclear instruction.</span>
          </label>
          {error && <p role="alert" className="rounded-xl bg-clay-soft text-clay px-4 py-3 text-sm font-medium">{error}</p>}
          <button onClick={verify} disabled={busy || !confirmed || meds.length === 0 || meds.some((m) => !m.name.trim() || !m.dose.trim() || !m.frequency || !m.times.length || !m.days || Number(m.days) < 1 || Number(m.days) > 90)} className="btn-primary w-full py-3">
            <Icon name="check" size={18} /> {busy ? 'Verifying…' : 'Verify and create schedule'}
          </button>
        </section>
      </div>
    </>
  );
}

/* ---------------- Patients ---------------- */

function Patients({ notify }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  useEffect(() => { api('/worker/patients').then(setRows); }, []);

  if (openId) return <PatientDetail id={openId} onBack={() => setOpenId(null)} notify={notify} />;
  if (!rows) return <div className="space-y-3"><Skeleton /><Skeleton /></div>;

  const shown = rows.filter((p) => (p.name + p.email).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="relative mb-5 max-w-md">
        <Icon name="search" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/45" />
        <input className="input pl-10" placeholder="Search patients" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search patients" />
      </div>
      {shown.length === 0 ? <Empty icon="users" title="No patients found" hint="Patients the admin assigns to you will appear here." /> : (
        <ul className="space-y-3">
          {shown.map((p) => (
            <li key={p.id}>
              <button onClick={() => setOpenId(p.id)} className="w-full text-left bg-white rounded-2xl border border-ink/10 p-4 sm:p-5 flex items-center gap-4 hover:border-leaf transition-colors cursor-pointer">
                <Avatar name={p.name} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-lg leading-tight">{p.name}</p>
                  <p className="text-sm text-ink/60">{p.region || 'No region'} · {p._count.medications} medicine{p._count.medications === 1 ? '' : 's'}</p>
                </div>
                <span className="text-ink/40">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function PatientDetail({ id, onBack, notify }) {
  const [p, setP] = useState(null);
  const [note, setNote] = useState({ note: '', date: '' });
  const [tip, setTip] = useState('');
  const load = () => api(`/worker/patients/${id}`).then(setP);
  useEffect(() => { load(); }, [id]);

  async function saveNote(e) {
    e.preventDefault();
    const body = { note: note.note };
    if (note.date) body.nextFollowUpAt = new Date(note.date).toISOString();
    try { await api(`/worker/patients/${id}/notes`, { method: 'POST', body }); setNote({ note: '', date: '' }); notify('Note saved'); load(); }
    catch (err) { notify(err.message); }
  }
  async function sendTip(e) {
    e.preventDefault();
    try { await api(`/worker/patients/${id}/tips`, { method: 'POST', body: { content: tip } }); setTip(''); notify('Tip sent to patient'); load(); }
    catch (err) { notify(err.message); }
  }

  if (!p) return <Skeleton className="h-64" />;

  return (
    <>
      <button onClick={onBack} className="text-ink/70 underline underline-offset-4 mb-5 cursor-pointer">← All patients</button>
      <div className="flex items-center gap-4 mb-8">
        <Avatar name={p.name} />
        <div>
          <p className="font-display text-2xl leading-tight">{p.name}</p>
          <p className="text-ink/60">{[p.phone, p.email, p.region].filter(Boolean).join(' · ')}</p>
        </div>
        {p.phone && <a href={`tel:${p.phone}`} className="btn-ghost ml-auto"><Icon name="phone" size={18} /> Call</a>}
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-6">
          <section className="bg-white rounded-3xl border border-ink/10 p-6">
            <h2 className="font-display text-xl mb-3">Current medicines</h2>
            {p.medications.length === 0 ? <p className="text-ink/60">None yet.</p> : (
              <ul className="divide-y divide-ink/10">
                {p.medications.map((m) => (
                  <li key={m.id} className="py-3">
                    <p className="font-semibold">{m.name} <span className="font-normal text-ink/60">· {m.dose}</span></p>
                    <p className="text-sm text-ink/60">{m.frequency} · {m.times.join(', ')}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white rounded-3xl border border-ink/10 p-6">
            <h2 className="font-display text-xl mb-3">Send a health tip</h2>
            <form onSubmit={sendTip} className="space-y-3">
              <textarea className="input min-h-24" required minLength={3} maxLength={500} placeholder="e.g. Drink plenty of water and take Metformin after meals."
                value={tip} onChange={(e) => setTip(e.target.value)} aria-label="Health tip" />
              <button className="btn-primary">Send tip</button>
            </form>
            {p.tipsReceived.length > 0 && (
              <ul className="mt-5 space-y-2">
                {p.tipsReceived.map((t) => <li key={t.id} className="rounded-xl bg-leaf-soft px-4 py-2.5">{t.content}<span className="block text-sm text-ink/55">{shortDate(t.createdAt)}</span></li>)}
              </ul>
            )}
          </section>
        </div>

        <section className="bg-white rounded-3xl border border-ink/10 p-6">
          <h2 className="font-display text-xl mb-3">Follow-up notes</h2>
          <form onSubmit={saveNote} className="space-y-3">
            <textarea className="input min-h-24" required minLength={2} maxLength={1000} placeholder="What did you discuss or notice?"
              value={note.note} onChange={(e) => setNote({ ...note, note: e.target.value })} aria-label="Note" />
            <Field label="Next follow-up (optional)">
              <input type="date" className="input" value={note.date} onChange={(e) => setNote({ ...note, date: e.target.value })} />
            </Field>
            <button className="btn-primary">Save note</button>
          </form>
          {p.notesReceived.length > 0 && (
            <ol className="relative border-l-2 border-leaf-soft ml-2 mt-6 space-y-5">
              {p.notesReceived.map((n) => (
                <li key={n.id} className="pl-5 relative">
                  <span className="absolute -left-[7px] top-1.5 size-3 rounded-full bg-leaf ring-4 ring-white" />
                  <p>{n.note}</p>
                  <p className="text-sm text-ink/60">{n.hcw.name} · {shortDate(n.createdAt)}{n.nextFollowUpAt && ` · follow up ${shortDate(n.nextFollowUpAt)}`}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}

/* ---------------- Follow-ups ---------------- */

function FollowUps({ notify }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { api('/worker/follow-ups').then(setRows); }, []);

  async function done(f) {
    await api(`/worker/follow-ups/${f.id}/done`, { method: 'PATCH' });
    setRows((r) => r.filter((x) => x.id !== f.id));
    notify(`Follow-up with ${f.patient.name} done`);
  }

  if (!rows) return <Skeleton className="h-40" />;
  if (rows.length === 0) return <Empty icon="inbox" title="No follow-ups scheduled" hint="Add a follow-up date when you write a patient note." />;

  return (
    <ul className="space-y-3">
      {rows.map((f) => {
        const overdue = new Date(f.nextFollowUpAt) < new Date(new Date().toDateString());
        return (
          <li key={f.id} className="bg-white rounded-2xl border border-ink/10 p-4 sm:p-5 flex flex-wrap items-center gap-4">
            <div className={`w-16 text-center rounded-xl py-2 ${overdue ? 'bg-clay-soft text-clay' : 'bg-leaf-soft'}`}>
              <p className="font-display text-xl leading-none">{new Date(f.nextFollowUpAt).getDate()}</p>
              <p className="text-sm">{new Date(f.nextFollowUpAt).toLocaleDateString('en-IN', { month: 'short' })}</p>
            </div>
            <div className="flex-1 min-w-48">
              <p className="font-semibold">{f.patient.name}{overdue && <span className="ml-2 text-sm text-clay">Overdue</span>}</p>
              <p className="text-ink/65 text-sm">{f.note}</p>
            </div>
            <button onClick={() => done(f)} className="btn-ghost"><Icon name="check" size={18} /> Done</button>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------- Call back requests ---------------- */

function CallRequests({ notify }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { api('/worker/call-requests').then(setRows); }, []);

  async function done(r) {
    await api(`/worker/call-requests/${r.id}/done`, { method: 'PATCH' });
    setRows((list) => list.filter((x) => x.id !== r.id));
    notify(`Call with ${r.patient.name} marked done`);
  }

  if (!rows) return <Skeleton className="h-40" />;
  if (rows.length === 0) return <Empty icon="phone" title="No call back requests" hint="When one of your patients asks for a call, it will show up here." />;

  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id} className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center gap-4 ${r.urgency === 'URGENT' ? 'bg-clay-soft border-clay/30' : 'bg-white border-ink/10'}`}>
          <Avatar name={r.patient.name} />
          <div className="flex-1 min-w-48">
            <p className="font-semibold text-lg leading-tight">{r.patient.name}{r.urgency === 'URGENT' && <span className="ml-2 text-sm font-semibold text-clay">Urgent</span>}</p>
            <p className="text-ink/75">{r.reason}</p>
            <p className="text-sm text-ink/55 mt-0.5">{timeAgo(r.createdAt)}</p>
          </div>
          {r.patient.phone && <a href={`tel:${r.patient.phone}`} className="btn-primary"><Icon name="phone" size={18} /> Call</a>}
          <button onClick={() => done(r)} className="btn-ghost"><Icon name="check" size={18} /> Done</button>
        </li>
      ))}
    </ul>
  );
}
