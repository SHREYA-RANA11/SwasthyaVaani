import { useEffect, useRef, useState } from 'react';
import { api, upload } from '../api';
import { useAuth } from '../auth';
import { Icon, Avatar, Skeleton, Empty, Field, Toast, timeAgo } from '../components/ui';
import { FREQ } from '../constants';
import VoiceAssistant from '../components/VoiceAssistant';
const fmt = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function Ring({ done, total }) {
  const r = 34, c = 2 * Math.PI * r, pct = total ? done / total : 0;
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 80 80" className="-rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="8" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="#e3a72f" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className="transition-all duration-500" />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-2xl">{done}/{total}</span>
    </div>
  );
}

export default function PatientHome() {
  const { user } = useAuth();
  const [doses, setDoses] = useState(null);
  const [meds, setMeds] = useState(null);
  const [tips, setTips] = useState([]);
  const [scans, setScans] = useState([]);
  const [care, setCare] = useState(null);
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [toast, setToast] = useState('');
  const fileRef = useRef(null);
  const notify = (m) => { setToast(m); setTimeout(() => setToast(''), 4500); };

  const load = () => {
    api('/medications/today').then(setDoses);
    api('/medications').then(setMeds);
    api('/patient/tips').then(setTips);
    api('/patient/prescriptions').then(setScans);
    api('/patient/care-team').then(setCare);
  };
  useEffect(load, []);

  async function take(d) {
    setDoses((list) => list.map((x) => (x.id === d.id ? { ...x, status: 'TAKEN' } : x)));
    try { await api(`/medications/reminders/${d.id}/taken`, { method: 'PATCH' }); notify(`${d.medication.name} marked as taken`); }
    catch { load(); notify('Could not save. Please try again.'); }
  }

  async function remove(m) {
    await api(`/medications/${m.id}`, { method: 'DELETE' });
    notify(`${m.name} removed`);
    load();
  }

  async function onFile(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setScanning(true);
    const body = new FormData();
    body.append('image', file);
    try { const r = await upload('/prescriptions', body); notify(r.message); load(); }
    catch (err) { notify(err.message); }
    finally { setScanning(false); }
  }

  const done = doses?.filter((d) => d.status === 'TAKEN').length ?? 0;
  const nextId = doses?.find((d) => d.status !== 'TAKEN')?.id;
  const allDone = doses?.length > 0 && done === doses.length;

  return (
    <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 pb-24">
      <p className="text-ink/60">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>



{/* Welcome section */}
<section className="mb-7">
  <h1 className="font-display text-3xl sm:text-4xl mt-2 text-ink">
    {new Date().getHours() < 12
      ? 'Good morning'
      : new Date().getHours() < 17
      ? 'Good afternoon'
      : 'Good evening'}, {user.name.split(' ')[0]}!
    <span className="ml-2">👋</span>
  </h1>

  <p className="mt-2 text-ink/60">
    Your health matters. Let's keep you on track today.
  </p>
</section>

{/* Health summary */}
<section className="relative overflow-hidden mt-5 rounded-3xl bg-ink text-white p-6 sm:p-8 shadow-sm">
  <div className="absolute -right-12 -top-16 size-48 rounded-full bg-white/5" />
  <div className="absolute right-20 -bottom-24 size-44 rounded-full bg-white/5" />

  <div className="relative flex flex-col sm:flex-row items-center gap-6">
    {doses ? (
      <Ring done={done} total={doses.length} />
    ) : (
      <Skeleton className="size-24 rounded-full" />
    )}

    <div className="flex-1 text-center sm:text-left">
      <p className="text-sm text-white/65 font-medium">
        YOUR DAILY HEALTH SUMMARY
      </p>

      <h2 className="font-display text-2xl sm:text-3xl mt-1">
        {!doses?.length
          ? 'A fresh start today'
          : allDone
          ? 'Wonderful work!'
          : 'Keep going!'}
      </h2>

      <p className="text-white/75 mt-2">
        {!doses?.length
          ? 'No medicines scheduled today. Add a medicine or scan a prescription to get started.'
          : allDone
          ? 'You have completed all your scheduled doses today.'
          : `You have ${doses.length - done} dose${doses.length - done === 1 ? '' : 's'} remaining today.`}
      </p>

      {doses && doses.length > 0 && (
        <div className="mt-5 flex flex-wrap justify-center sm:justify-start gap-3">
          <span className="rounded-full bg-white/15 px-4 py-2 text-sm">
            ✓ {done} taken
          </span>
          <span className="rounded-full bg-[#e3a72f]/20 text-[#ffe3a0] px-4 py-2 text-sm">
            ◷ {doses.length - done} remaining
          </span>
        </div>
      )}
    </div>
  </div>
</section>


      {/* Home healthcare worker */}
      <CareTeam care={care} notify={notify} reload={load} />

      {/* Quick actions */}
      <section className="mt-4 grid grid-cols-3 gap-3">
        <button onClick={() => fileRef.current.click()} disabled={scanning}
          className="rounded-2xl bg-white border border-ink/10 p-4 flex flex-col items-center gap-2 font-semibold hover:bg-leaf-soft transition-colors cursor-pointer disabled:opacity-60">
          <Icon name="file" className="text-leaf" size={26} /> {scanning ? 'Reading…' : 'Scan prescription'}
        </button>
        <button onClick={() => setAdding((v) => !v)} className="rounded-2xl bg-white border border-ink/10 p-4 flex flex-col items-center gap-2 font-semibold hover:bg-leaf-soft transition-colors cursor-pointer">
          <Icon name="pill" className="text-leaf" size={26} /> Add medicine
        </button>
        <button disabled title="Coming soon" className="rounded-2xl bg-white/60 border border-dashed border-ink/20 p-4 flex flex-col items-center gap-2 font-semibold text-ink/45 cursor-not-allowed">
          <Icon name="mic" size={26} /> Ask by voice
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} aria-label="Choose prescription photo" />
      </section>

      {scanning && (
        <p role="status" className="mt-4 rounded-2xl bg-turmeric-soft px-5 py-4 font-medium">Reading your prescription. This takes a few seconds…</p>
      )}

      {adding && <AddMedicine onDone={() => { setAdding(false); load(); notify('Medicine added'); }} />}


{/* Today's medicine schedule */}
<section className="mt-10">
  <div className="flex items-center justify-between mb-5">
    <div>
      <h2 className="font-display text-2xl text-ink">
        Today's medicines
      </h2>
      <p className="text-sm text-ink/60 mt-1">
        Follow your schedule and stay healthy.
      </p>
    </div>
    <span className="rounded-full bg-leaf-soft text-leaf px-3 py-1 text-xs font-semibold">
      {doses?.length || 0} doses
    </span>
  </div>

  {!doses ? (
    <div className="space-y-3">
      <Skeleton className="h-24" />
      <Skeleton className="h-24" />
    </div>
  ) : doses.length === 0 ? (
    <Empty
      icon="pill"
      title="Nothing scheduled"
      hint="Scan your prescription or add a medicine to build today's schedule."
    />
  ) : (
    <ul className="space-y-4">
      {doses.map((d) => {
        const taken = d.status === 'TAKEN';
        const next = d.id === nextId;
        const overdue = !taken && new Date(d.scheduledAt) < new Date();

        return (
          <li
            key={d.id}
            className={`rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4 border shadow-sm transition-all ${
              taken
                ? 'bg-white border-ink/10 opacity-75'
                : overdue
                ? 'bg-clay/5 border-clay/30'
                : next
                ? 'bg-turmeric-soft border-turmeric/50'
                : 'bg-white border-leaf/15 hover:border-leaf/40'
            }`}
          >
            <div className="flex items-center gap-4 flex-1 min-w-0">
              <div className="size-12 shrink-0 rounded-xl bg-leaf-soft text-leaf grid place-items-center">
                <Icon name="pill" />
              </div>

              <div className="min-w-0">
                <p className={`font-display text-xl ${taken ? 'line-through text-ink/50' : 'text-ink'}`}>
                  {d.medication.name}
                </p>
                <p className="text-sm text-ink/60 mt-1">
                  {d.medication.dose}
                </p>
                <p className="text-sm font-semibold text-ink/70 mt-1">
                  {fmt(d.scheduledAt)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              {taken ? (
                <span className="inline-flex items-center gap-2 rounded-full bg-leaf-soft text-leaf px-4 py-2 text-sm font-semibold">
                  <Icon name="check" />
                  Taken
                </span>
              ) : (
                <>
                  {overdue ? (
                    <span className="text-sm font-semibold text-clay">
                      Overdue
                    </span>
                  ) : next ? (
                    <span className="text-sm font-semibold text-[#795600]">
                      Up next
                    </span>
                  ) : null}

                  <button
                    onClick={() => take(d)}
                    className="btn-primary px-6 py-3 text-sm font-semibold rounded-xl"
                  >
                    Mark as taken
                  </button>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  )}
</section>


      {/* My medicines */}
      {meds?.length > 0 && (
        <>
          <h2 className="font-display text-2xl mt-10 mb-4">My medicines</h2>
          <ul className="bg-white rounded-3xl border border-ink/10 divide-y divide-ink/10">
            {meds.map((m) => (
              <li key={m.id} className="p-4 sm:p-5 flex items-center gap-4">
                <span className="grid size-10 place-items-center rounded-full bg-leaf-soft text-leaf"><Icon name="pill" size={20} /></span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{m.name} <span className="font-normal text-ink/60">· {m.dose}</span></p>
                  <p className="text-sm text-ink/60">{m.frequency} · {m.times.join(', ')}</p>
                </div>
                <button onClick={() => remove(m)} className="text-ink/50 hover:text-clay p-2 cursor-pointer" aria-label={`Remove ${m.name}`}><Icon name="x" size={18} /></button>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Tips from the care team */}
      {tips.length > 0 && (
        <>
          <h2 className="font-display text-2xl mt-10 mb-4">From your care team</h2>
          <ul className="space-y-3">
            {tips.map((t) => (
              <li key={t.id} className="rounded-3xl bg-leaf-soft p-5">
                <p className="text-lg">{t.content}</p>
                <p className="text-sm text-ink/60 mt-2">{t.hcw.name} · {shortDate(t.createdAt)}</p>
              </li>
            ))}
          </ul>
        </>
      )}


      {/* My prescriptions */}
      {/* My prescriptions */}
<section className="mt-10">
  <div className="flex items-center justify-between mb-5">
    <div>
      <h2 className="font-display text-2xl text-ink">
        My prescriptions
      </h2>
      <p className="text-sm text-ink/60 mt-1">
        Understand your prescription in simple language.
      </p>
    </div>

    <span className="rounded-full bg-turmeric-soft text-[#795600] px-3 py-1 text-xs font-semibold">
      {scans.length} uploaded
    </span>
  </div>

  {scans.length === 0 ? (
    <Empty
      icon="file"
      title="No prescriptions yet"
      hint="Upload a prescription photo to see its details here."
    />
  ) : (
    <ul className="space-y-4">
      {scans.map((r) => (
        <PrescriptionCard key={r.id} prescription={r} />
      ))}
    </ul>
  )}
</section>

          <VoiceAssistant />

      <Toast message={toast} />
    </main>
  );
}

/* ---------- "Your healthcare worker" card ---------- */

const REASONS = ['I have a question about my medicine', 'I feel unwell or have a side effect', 'I need help using the app', 'Something else'];

function CareTeam({ care, notify, reload }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ reason: REASONS[0], details: '', urgency: 'NORMAL' });
  const [busy, setBusy] = useState(false);

  if (!care) return <Skeleton className="h-32 mt-4" />;
  const w = care.worker;

  if (!w)
    return (
      <section className="mt-4 rounded-3xl bg-white border border-dashed border-ink/20 p-5 flex items-center gap-4">
        <span className="grid size-12 place-items-center rounded-full bg-leaf-soft text-leaf"><Icon name="users" /></span>
        <div>
          <p className="font-semibold">Your healthcare worker</p>
          <p className="text-ink/65">A healthcare worker will be assigned to you soon.</p>
        </div>
      </section>
    );

  // Normalize the assigned worker's phone number for Call and WhatsApp.
  const phone = String(w?.workPhone || '').trim();
  const digitsOnly = phone.replace(/\D/g, '');
  const digits = digitsOnly
    ? digitsOnly.length === 10
      ? `91${digitsOnly}`
      : digitsOnly.startsWith('0') && digitsOnly.length === 11
      ? `91${digitsOnly.slice(1)}`
      : digitsOnly
    : '';
  const callNumber = phone.replace(/[^\d+]/g, '');

  async function request(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const reason = form.details.trim() ? `${form.reason}. ${form.details.trim()}` : form.reason;
      await api('/patient/call-requests', { method: 'POST', body: { reason, urgency: form.urgency } });
      notify(`${w.name} will call you back`);
      setOpen(false); reload();
    } catch (err) { notify(err.message); }
    finally { setBusy(false); }
  }

  return (
    <section className="mt-4 rounded-3xl bg-white border border-ink/10 p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <Avatar name={w.name} />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-ink/60">Your healthcare worker</p>
          <p className="font-display text-xl leading-tight">{w.name}</p>
          {w.availability && <p className="text-sm text-ink/65">{w.availability}</p>}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {callNumber && (
          <a href={`tel:${callNumber}`} className="btn-primary">
            <Icon name="phone" size={18} /> Call
          </a>
        )}
        {digits && (
          <a
            href={`https://wa.me/${digits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost"
          >
            <Icon name="chat" size={18} /> WhatsApp
          </a>
        )}
        {!callNumber && (
          <p className="w-full text-sm text-ink/55">
            Your healthcare worker's phone number is not available yet.
          </p>
        )}
        {!care.pendingRequest && <button onClick={() => setOpen((v) => !v)} className="btn-ghost">Request a call back</button>}
      </div>

      {care.pendingRequest && (
        <p className="mt-4 rounded-xl bg-turmeric-soft px-4 py-3 text-sm">
          <b>Call back requested</b> {timeAgo(care.pendingRequest.createdAt)}. {w.name.split(' ')[0]} will call you.
        </p>
      )}

      {open && (
        <form onSubmit={request} className="mt-4 space-y-4 border-t border-ink/10 pt-4">
          <Field label="What is it about?">
            <select className="input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}>
              {REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="Anything to add? (optional)">
            <textarea className="input min-h-20" maxLength={200} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} />
          </Field>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" className="size-5 accent-[#0f3d3e]" checked={form.urgency === 'URGENT'} onChange={(e) => setForm({ ...form, urgency: e.target.checked ? 'URGENT' : 'NORMAL' })} />
            <span>This is urgent</span>
          </label>
          <button className="btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>
        </form>
      )}
      <p className="mt-4 text-sm text-ink/55">For a medical emergency, call 108. This is not an emergency line.</p>
    </section>
  );
}

function AddMedicine({ onDone }) {
  const [form, setForm] = useState({ name: '', dose: '', frequency: 'Once a day', times: FREQ['Once a day'], days: 7 });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const setFreq = (f) => setForm({ ...form, frequency: f, times: FREQ[f] });
  const setTime = (i, v) => setForm({ ...form, times: form.times.map((t, j) => (j === i ? v : t)) });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await api('/medications', { method: 'POST', body: { ...form, days: Number(form.days) } }); onDone(); }
    catch (err) { setError(err.message); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="mt-4 bg-white rounded-3xl border border-ink/10 p-6 grid sm:grid-cols-2 gap-5">
      <Field label="Medicine name"><input className="input" required placeholder="e.g. Metformin" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
      <Field label="Dose"><input className="input" required placeholder="e.g. 500 mg, 1 tablet" value={form.dose} onChange={(e) => setForm({ ...form, dose: e.target.value })} /></Field>
      <Field label="How often">
        <select className="input" value={form.frequency} onChange={(e) => setFreq(e.target.value)}>
          {Object.keys(FREQ).map((f) => <option key={f}>{f}</option>)}
        </select>
      </Field>
      <Field label="For how long">
        <select className="input" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })}>
          {[3, 5, 7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <span className="text-sm font-semibold">Reminder times</span>
        <div className="mt-1.5 flex flex-wrap gap-3">
          {form.times.map((t, i) => <input key={i} type="time" required className="input w-auto" value={t} onChange={(e) => setTime(i, e.target.value)} aria-label={`Time ${i + 1}`} />)}
        </div>
      </div>
      {error && <p role="alert" className="sm:col-span-2 rounded-xl bg-clay-soft text-clay px-4 py-3 text-sm font-medium">{error}</p>}
      <div className="sm:col-span-2"><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save medicine'}</button></div>
    </form>
  );
}
function PrescriptionCard({ prescription: r }) {
  const [expanded, setExpanded] = useState(false);

  const verified = r.status === 'VERIFIED';
  const warnings = Array.isArray(r.warnings) ? r.warnings : [];
  const medicines = Array.isArray(r.extracted) ? r.extracted : [];

  const statusLabel = verified
    ? 'Worker verified'
    : r.status === 'FLAGGED'
    ? 'Needs review'
    : 'Pending review';

  const statusStyle = verified
    ? 'bg-leaf-soft text-leaf'
    : r.status === 'FLAGGED'
    ? 'bg-clay-soft text-clay'
    : 'bg-turmeric-soft text-[#795600]';

  return (
    <li className="rounded-2xl bg-white border border-ink/10 p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-turmeric-soft text-[#795600]">
          <Icon name="file" size={26} />
        </span>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-lg text-ink">
              Prescription
            </p>

            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle}`}>
              {statusLabel}
            </span>
          </div>

          <p className="text-sm text-ink/60 mt-1">
            Uploaded on {shortDate(r.createdAt)}
          </p>

          <p className="text-sm text-ink/65 mt-2">
            {verified
              ? 'Your healthcare worker has checked this prescription.'
              : 'This prescription has not yet been verified by your healthcare worker.'}
          </p>

          {typeof r.confidence === 'number' && (
            <p className="text-xs text-ink/50 mt-2">
              Scan confidence: {Math.round(r.confidence * 100)}%
            </p>
          )}

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-4 btn-ghost"
          >
            {expanded ? 'Hide details' : 'View prescription details'}
            <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={17} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-5 border-t border-ink/10 pt-5 space-y-5">

          {/* AI explanation */}
          <div className="rounded-2xl bg-leaf-soft p-5">
            <h3 className="font-display text-xl text-ink">
              Understanding your prescription
            </h3>

            {r.patientMessage ? (
              <p className="mt-3 leading-relaxed text-ink">
                {r.patientMessage}
              </p>
            ) : (
              <p className="mt-3 text-ink/65">
                An explanation is not available yet. Your healthcare worker
                can help you understand this prescription.
              </p>
            )}
          </div>

          {/* Medicine details */}
          <div>
            <h3 className="font-semibold text-lg text-ink mb-3">
              Medicines found
            </h3>

            {medicines.length === 0 ? (
              <p className="text-sm text-ink/60">
                No medicine details could be extracted.
              </p>
            ) : (
              <div className="space-y-3">
                {medicines.map((m, index) => (
                  <div
                    key={`${m.name}-${index}`}
                    className="rounded-xl border border-ink/10 p-4"
                  >
                    <p className="font-semibold text-lg text-ink">
                      {index + 1}. {m.name}
                    </p>

                    <div className="mt-2 space-y-1 text-sm text-ink/70">
                      <p>
                        <strong>Dose:</strong> {m.dose || 'Not clear in prescription'}
                      </p>
                      <p>
                        <strong>Frequency:</strong> {m.frequency || 'Not clear in prescription'}
                      </p>
                      <p>
                        <strong>Duration:</strong> {m.days ? `${m.days} days` : 'Not clear in prescription'}
                      </p>
                      {m.instruction && (
                        <p>
                          <strong>Instruction:</strong> {m.instruction}
                        </p>
                      )}
                    </div>

                    {m.explanation && (
                      <p className="mt-3 rounded-xl bg-[#f8f5ed] p-3 text-sm leading-relaxed">
                        {m.explanation}
                      </p>
                    )}

                    {m.uncertain && (
                      <p className="mt-3 text-sm font-medium text-clay">
                        <Icon name="alert-triangle" inline size={16} />
                        This medicine's details need to be checked by your healthcare worker.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="rounded-xl border border-clay/30 bg-clay-soft p-4">
              <h3 className="font-semibold text-clay flex items-center gap-2">
                <Icon name="alert-triangle" />
                Important notes
              </h3>

              <ul className="mt-2 space-y-2 text-sm text-ink">
                {warnings.map((warning, index) => (
                  <li key={index}>• {warning}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Original OCR text */}
          <details className="rounded-xl border border-ink/10 p-4">
            <summary className="font-semibold cursor-pointer">
              View original extracted prescription text
            </summary>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink/75">
              {r.ocrText || 'No original text was extracted.'}
            </p>
          </details>

          <p className="text-xs text-ink/55 leading-relaxed">
            This explanation is generated from the uploaded prescription
            and may contain reading errors. It does not replace the doctor's
            instructions or a healthcare worker's verification. Do not
            change your medicine schedule based only on this explanation.
          </p>
        </div>
      )}
    </li>
  );
}