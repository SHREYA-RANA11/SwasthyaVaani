
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getAdminStats,
  getAdminUsers,
  updateAdminUserStatus,
  getAdminPrescriptions,
  getBackendHealth,
  errorMessage,
} from '../api';
import { useAuth } from '../useAuth';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import HealthContentManager from '../components/HealthContentManager';

const NAV = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'Users' },
  { id: 'prescriptions', label: 'Prescriptions' },
  { id: 'content', label: 'Healthcare content' },
  { id: 'system', label: 'System status' },
];

const ROLE_LABEL = {
  patient: 'Patient',
  healthcare_worker: 'Healthcare Worker',
  admin: 'Administrator',
};

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

export default function AdminDashboard() {
  const { user: me } = useAuth();

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [role, setRole] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [rxSearch, setRxSearch] = useState('');
  const [rxFilter, setRxFilter] = useState('all');
  const [health, setHealth] = useState('Checking');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [version, setVersion] = useState(0);

  // Fetch dashboard data without directly updating React state.
  const loadDashboard = useCallback(async () => {
    const results = await Promise.allSettled([
      getAdminStats(),
      getAdminUsers(role),
      getAdminPrescriptions(),
      getBackendHealth(),
    ]);

    const errors = [];

    const dashboardData = {
      stats: null,
      users: [],
      prescriptions: [],
      health: 'Unreachable',
    };

    if (results[0].status === 'fulfilled') {
      dashboardData.stats = results[0].value;
    } else {
      errors.push(
        `Statistics: ${errorMessage(results[0].reason)}`
      );
    }

    if (results[1].status === 'fulfilled') {
      dashboardData.users = results[1].value;
    } else {
      errors.push(
        `Users: ${errorMessage(results[1].reason)}`
      );
    }

    if (results[2].status === 'fulfilled') {
      dashboardData.prescriptions = results[2].value;
    } else {
      errors.push(
        `Prescriptions: ${errorMessage(results[2].reason)}`
      );
    }

    if (results[3].status === 'fulfilled') {
      dashboardData.health =
        results[3].value?.status || 'Unknown';
    }

    return {
      dashboardData,
      errors,
    };
  }, [role]);

  // Update state after the asynchronous request completes.
  useEffect(() => {
    let cancelled = false;

    loadDashboard().then(({ dashboardData, errors }) => {
      if (cancelled) return;

      setStats(dashboardData.stats);
      setUsers(dashboardData.users);
      setPrescriptions(dashboardData.prescriptions);
      setHealth(dashboardData.health);
      setError(errors.join(' | '));
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [loadDashboard, version]);

  async function toggleActive(account) {
    const action = account.is_active ? 'deactivate' : 'activate';

    if (
      !window.confirm(
        `Are you sure you want to ${action} ${account.full_name}'s account?`
      )
    ) {
      return;
    }

    setUpdatingId(account.id);
    setError('');

    try {
      await updateAdminUserStatus(
        account.id,
        !account.is_active
      );

      setVersion((current) => current + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  }

  const filteredUsers = useMemo(() => {
    const term = userSearch.trim().toLowerCase();

    if (!term) return users;

    return users.filter((account) =>
      [account.full_name, account.email, account.phone]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term))
    );
  }, [users, userSearch]);

  const filteredPrescriptions = useMemo(() => {
    const term = rxSearch.trim().toLowerCase();

    return prescriptions.filter((rx) => {
      const matchesSearch = [
        rx.title,
        rx.patient_name,
        String(rx.id),
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term));

      const matchesStatus =
        rxFilter === 'all' ||
        (rxFilter === 'review' &&
          rx.needs_review &&
          rx.status === 'processed') ||
        (rxFilter === 'failed' && rx.status === 'failed') ||
        (rxFilter === 'processed' && rx.status === 'processed') ||
        (rxFilter === 'processing' && rx.status === 'processing');

      return matchesSearch && matchesStatus;
    });
  }, [prescriptions, rxSearch, rxFilter]);

  const pendingCount = prescriptions.filter(
    (rx) => rx.needs_review && rx.status === 'processed'
  ).length;

  return (
    <Layout
      nav={NAV}
      title="Admin Overview"
      variant="admin"
    >
      {error && (
        <div className="alert alert-err">
          {error}
        </div>
      )}

      {/* OVERVIEW */}
      <section id="overview" className="admin-section">
        <div className="admin-welcome">
          <div>
            <span className="admin-eyebrow">
              YOUR CONTROL CENTRE
            </span>

            <h2>
              Welcome back, {me?.full_name?.split(' ')[0] || 'Admin'}.
            </h2>

            <p>
              Monitor platform activity and manage SwasthyaVaani
              from one place.
            </p>
          </div>

          <button
            className="btn admin-refresh-btn"
            onClick={() => {
              setLoading(true);
              setVersion((current) => current + 1);
            }}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : '↻ Refresh data'}
          </button>
        </div>

        <div className="grid stats admin-stats">
          <StatCard
            label="Total users"
            value={stats?.total_users ?? '—'}
            hint="All registered accounts"
          />

          <StatCard
            label="Active users"
            value={stats?.active_users ?? '—'}
            hint="Currently active accounts"
          />

          <StatCard
            label="Inactive users"
            value={stats?.inactive_users ?? '—'}
            hint="Deactivated accounts"
          />

          <StatCard
            label="Patients"
            value={stats?.by_role?.patient ?? '—'}
            hint="Registered patients"
          />

          <StatCard
            label="Prescriptions"
            value={stats?.total_prescriptions ?? '—'}
            hint="Uploaded prescriptions"
          />

          <StatCard
            label="Needs review"
            value={stats?.prescriptions_needing_review ?? '—'}
            hint="Awaiting human verification"
          />
        </div>

        {/* ROLE AND LANGUAGE STATISTICS */}
        <div className="grid two admin-overview-grid">
          <div className="card admin-card">
            <div className="admin-card-heading">
              <span className="admin-eyebrow">
                ACCOUNT BREAKDOWN
              </span>

              <h2>Users by role</h2>
            </div>

            {stats?.by_role ? (
              Object.entries(stats.by_role).map(([key, value]) => {
                const total = stats.total_users || 0;

                const percentage = total
                  ? Math.round((value / total) * 100)
                  : 0;

                return (
                  <div className="admin-bar" key={key}>
                    <div className="admin-bar-label">
                      <span>{ROLE_LABEL[key] || key}</span>
                      <strong>{value}</strong>
                    </div>

                    <div className="admin-bar-track">
                      <div
                        className="admin-bar-fill"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="muted">
                Loading account statistics...
              </p>
            )}
          </div>

          <div className="card admin-card">
            <div className="admin-card-heading">
              <span className="admin-eyebrow">
                LANGUAGE PREFERENCES
              </span>

              <h2>Users by language</h2>
            </div>

            {stats?.by_language &&
            Object.keys(stats.by_language).length > 0 ? (
              Object.entries(stats.by_language).map(
                ([language, count]) => {
                  const total = stats.total_users || 0;

                  const percentage = total
                    ? Math.round((count / total) * 100)
                    : 0;

                  return (
                    <div className="admin-bar" key={language}>
                      <div className="admin-bar-label">
                        <span>{language || 'Not specified'}</span>
                        <strong>{count}</strong>
                      </div>

                      <div className="admin-bar-track">
                        <div
                          className="admin-bar-fill language-fill"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                }
              )
            ) : (
              <p className="muted">
                No language statistics available.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* USER MANAGEMENT */}
      <section
        id="users"
        className="card admin-card admin-section"
      >
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">
              ACCOUNT DIRECTORY
            </span>

            <h2>User management</h2>

            <p>
              View accounts and manage their active status.
            </p>
          </div>

          <span className="admin-count">
            {filteredUsers.length} accounts
          </span>
        </div>

        <div className="admin-toolbar">
          <input
            className="admin-search"
            type="search"
            placeholder="Search name, email or phone..."
            value={userSearch}
            onChange={(event) =>
              setUserSearch(event.target.value)
            }
          />

          <select
            value={role}
            onChange={(event) => setRole(event.target.value)}
            aria-label="Filter users by role"
          >
            <option value="">All roles</option>
            <option value="patient">Patients</option>
            <option value="healthcare_worker">
              Healthcare workers
            </option>
            <option value="admin">Administrators</option>
          </select>
        </div>

        <div className="table-wrap admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Language</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredUsers.map((account) => (
                <tr key={account.id}>
                  <td>
                    <strong>{account.full_name}</strong>
                  </td>

                  <td>{account.email}</td>

                  <td>
                    {ROLE_LABEL[account.role] || account.role}
                  </td>

                  <td>
                    {account.preferred_language || '—'}
                  </td>

                  <td>
                    <span
                      className={`admin-status ${
                        account.is_active
                          ? 'is-active'
                          : 'is-inactive'
                      }`}
                    >
                      {account.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>

                  <td>
                    {account.id !== me?.id ? (
                      <button
                        className="admin-action-btn"
                        onClick={() => toggleActive(account)}
                        disabled={updatingId === account.id}
                      >
                        {updatingId === account.id
                          ? 'Updating...'
                          : account.is_active
                            ? 'Deactivate'
                            : 'Activate'}
                      </button>
                    ) : (
                      <span className="muted">You</span>
                    )}
                  </td>
                </tr>
              ))}

              {!loading && filteredUsers.length === 0 && (
                <tr>
                  <td colSpan="6" className="admin-empty">
                    No matching accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* PRESCRIPTION MONITORING */}
      <section
        id="prescriptions"
        className="card admin-card admin-section"
      >
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">
              MEDICAL SAFETY MONITORING
            </span>

            <h2>Prescription monitoring</h2>

            <p>
              Monitor AI processing and identify prescriptions
              requiring healthcare-worker verification.
            </p>
          </div>

          <span className="admin-count">
            {pendingCount} need review
          </span>
        </div>

        <div className="admin-toolbar">
          <input
            className="admin-search"
            type="search"
            placeholder="Search patient, title or ID..."
            value={rxSearch}
            onChange={(event) =>
              setRxSearch(event.target.value)
            }
          />

          <select
            value={rxFilter}
            onChange={(event) => setRxFilter(event.target.value)}
            aria-label="Filter prescriptions"
          >
            <option value="all">All prescriptions</option>
            <option value="review">Needs review</option>
            <option value="processed">Processed</option>
            <option value="processing">Processing</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div className="table-wrap admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Prescription</th>
                <th>Patient</th>
                <th>Language</th>
                <th>AI status</th>
                <th>Review</th>
                <th>Uploaded</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {filteredPrescriptions.map((rx) => (
                <tr key={rx.id}>
                  <td>
                    <strong>
                      {rx.title || `Prescription #${rx.id}`}
                    </strong>

                    <span className="admin-subtext">
                      ID: {rx.id}
                    </span>
                  </td>

                  <td>
                    {rx.patient_name || `Patient #${rx.patient_id}`}
                  </td>

                  <td>{rx.language || '—'}</td>

                  <td>
                    <span
                      className={`admin-status ${
                        rx.status === 'processed'
                          ? 'is-active'
                          : rx.status === 'failed'
                            ? 'is-inactive'
                            : 'is-pending'
                      }`}
                    >
                      {rx.status || 'Unknown'}
                    </span>
                  </td>

                  <td>
                    {rx.needs_review ? (
                      <span className="admin-status is-pending">
                        Needs review
                      </span>
                    ) : (
                      <span className="admin-status is-active">
                        No pending review
                      </span>
                    )}
                  </td>

                  <td>{formatDate(rx.created_at)}</td>

                  <td>
                    <Link
                      className="admin-detail-link"
                      to={`/prescriptions/${rx.id}`}
                    >
                      View details
                    </Link>
                  </td>
                </tr>
              ))}

              {!loading && filteredPrescriptions.length === 0 && (
                <tr>
                  <td colSpan="7" className="admin-empty">
                    No matching prescriptions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="admin-note">
          Admin monitoring is read-only. Medical verification should
          be performed by an authorized healthcare professional.
        </p>
      </section>

      {/* HEALTHCARE CONTENT MANAGEMENT */}
      <section
        id="content"
        className="card admin-card admin-section"
      >
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">
              EDUCATIONAL RESOURCES
            </span>

            <h2>Healthcare content management</h2>

            <p>
              Manage educational articles in English, Hindi and Gujarati.
            </p>
          </div>
        </div>

        <HealthContentManager />
      </section>

      {/* SYSTEM STATUS */}
      <section
        id="system"
        className="card admin-card admin-section"
      >
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">
              PLATFORM HEALTH
            </span>

            <h2>System status</h2>

            <p>
              Current response from the backend health endpoint.
            </p>
          </div>
        </div>

        <div className="admin-system-status">
          <span
            className={`admin-status ${
              health.toLowerCase() === 'healthy'
                ? 'is-active'
                : 'is-inactive'
            }`}
          >
            {health}
          </span>

          <span className="muted">Backend API</span>
        </div>
      </section>
    </Layout>
  );
}
