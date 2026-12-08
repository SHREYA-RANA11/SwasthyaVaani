
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCachedGet } from '../useCachedGet';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import SampleTag from '../components/SampleTag';
import HealthContentManager from '../components/HealthContentManager';

const NAV = [
  { id: 'review', label: 'Needs review' },
  { id: 'prescriptions', label: 'Recent prescriptions' },
  { id: 'patients', label: 'Patients' },
  { id: 'followups', label: 'Follow-ups' },
  { id: 'content', label: 'Health content' },
];

const FOLLOWUPS = [
  { id: 1, text: 'Check fever recovery', due: 'Tomorrow' },
  { id: 2, text: 'Review medicine adherence', due: 'In 3 days' },
  { id: 3, text: 'Prenatal check-up reminder', due: 'Next week' },
];

function RxTable({ rows, empty }) {
  return (
    <div className="worker-table-wrap">
      <table className="worker-table">
        <thead>
          <tr>
            <th>Patient</th>
            <th>Prescription</th>
            <th>Language</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="worker-patient-name">{r.patient_name}</td>
              <td>{r.title}</td>
              <td>{r.language}</td>
              <td>
                {r.status === 'failed' && (
                  <span className="badge off">Could not read</span>
                )}
                {r.status === 'processed' && r.needs_review && (
                  <span className="badge off">Needs review</span>
                )}
                {r.status === 'processed' &&
                  !r.needs_review &&
                  r.reviewed_at && (
                    <span className="badge ok">Verified</span>
                  )}
                {r.status === 'processed' &&
                  !r.needs_review &&
                  !r.reviewed_at && (
                    <span className="badge">AI only</span>
                  )}
              </td>
              <td>
                <Link
                  className="btn btn-ghost worker-open-btn"
                  to={`/prescriptions/${r.id}`}
                >
                  Open
                </Link>
              </td>
            </tr>
          ))}

          {rows.length === 0 && (
            <tr>
              <td colSpan="5" className="worker-empty">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function WorkerDashboard() {
  const patients = useCachedGet('/users/patients');

  const queue = useCachedGet('/prescriptions', {
    params: { needs_review: true },
    cacheKey: 'rx-review',
  });

  const recent = useCachedGet('/prescriptions', {
    cacheKey: 'rx-all',
  });

  const [query, setQuery] = useState('');

  const list = useMemo(
    () => patients.data || [],
    [patients.data]
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();

    return q
      ? list.filter((p) =>
          [p.full_name, p.email].some((value) =>
            String(value || '').toLowerCase().includes(q)
          )
        )
      : list;
  }, [list, query]);

  return (
    <Layout nav={NAV} title="Healthcare Worker Dashboard">
      <div className="worker-dashboard">

        {/* Dashboard statistics */}
        <section className="worker-stats">
          <StatCard
            label="Registered patients"
            value={patients.data ? list.length : '…'}
          />
          <StatCard
            label="Awaiting your review"
            value={queue.data ? queue.data.length : '…'}
          />
          <StatCard
            label="Prescriptions uploaded"
            value={recent.data ? recent.data.length : '…'}
          />
          <StatCard
            label="Pending follow-ups"
            value={FOLLOWUPS.length}
            hint="sample"
          />
        </section>

        {/* Prescriptions requiring review */}
        <section id="review" className="card worker-section">
          <div className="worker-section-heading">
            <div>
              <h2>Needs review</h2>
              <p className="muted">
                Compare uncertain AI readings with the original
                prescription and verify them carefully.
              </p>
            </div>
            <span className="worker-section-count">
              {queue.data?.length ?? '…'} pending
            </span>
          </div>

          {queue.error && (
            <div className="alert alert-err">{queue.error}</div>
          )}

          <RxTable
            rows={queue.data || []}
            empty="Nothing waiting for review."
          />
        </section>

        {/* Recent prescriptions */}
        <section
          id="prescriptions"
          className="card worker-section"
        >
          <div className="worker-section-heading">
            <div>
              <h2>Recent prescriptions</h2>
              <p className="muted">
                Monitor recently uploaded patient prescriptions.
              </p>
            </div>
            <span className="worker-section-count">
              {recent.data?.length ?? '…'} total
            </span>
          </div>

          {recent.error && (
            <div className="alert alert-err">{recent.error}</div>
          )}

          <RxTable
            rows={(recent.data || []).slice(0, 20)}
            empty="No prescriptions uploaded yet."
          />
        </section>

        {/* Patient directory */}
        <section id="patients" className="card worker-section">
          <div className="worker-section-heading worker-patient-heading">
            <div>
              <h2>Patient directory</h2>
              <p className="muted">
                Find registered patients and view their details.
              </p>
            </div>

            <span className="worker-section-count">
              {list.length} patients
            </span>
          </div>

          <input
            className="search worker-search"
            placeholder="Search by patient name or email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          {patients.error && (
            <div className="alert alert-err">{patients.error}</div>
          )}

          <div className="worker-table-wrap">
            <table className="worker-table">
              <thead>
                <tr>
                  <th>Patient name</th>
                  <th>Email address</th>
                  <th>Phone</th>
                  <th>Preferred language</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id}>
                    <td className="worker-patient-name">
                      {p.full_name}
                    </td>
                    <td>{p.email}</td>
                    <td>{p.phone || '—'}</td>
                    <td>{p.preferred_language || '—'}</td>
                  </tr>
                ))}

                {shown.length === 0 && (
                  <tr>
                    <td colSpan="4" className="worker-empty">
                      No patients found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Follow-ups */}
        <section id="followups" className="card worker-section">
          <div className="worker-section-heading">
            <div>
              <h2>Patient follow-ups</h2>
              <p className="muted">
                Example follow-up reminders for the dashboard.
              </p>
            </div>
            <SampleTag />
          </div>

          <div className="worker-followup-grid">
            {FOLLOWUPS.map((item, index) => (
              <article
                className="worker-followup-item"
                key={item.id}
              >
                <span className="worker-followup-number">
                  0{index + 1}
                </span>
                <div>
                  <h3>{item.text}</h3>
                  <span className="worker-followup-due">
                    {item.due}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Healthcare content management */}
        <section id="content" className="card worker-section">
          <div className="worker-section-heading">
            <div>
              <h2>Healthcare content management</h2>
              <p className="muted">
                Create and manage educational articles in English,
                Hindi and Gujarati. Review medical information
                before publishing.
              </p>
            </div>
          </div>

          <HealthContentManager />
        </section>

      </div>
    </Layout>
  );
}
