import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../useAuth';
import ThemeToggle from './ThemeToggle';
import { useEffect } from 'react';

const ROLE_LABEL = {
  patient: 'Patient',
  healthcare_worker: 'Healthcare Worker',
  admin: 'Administrator',
};

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');

const MOBILE_PATIENT_NAV = [
  { id: 'today', label: 'Home', icon: '⌂' },
  { id: 'upload', label: 'Add', icon: '＋' },
  { id: 'prescriptions', label: 'Records', icon: '▤' },
  { id: 'library', label: 'Health Tips', icon: '♡' },
  { id: 'profile', to: '/profile', label: 'Profile', icon: '♙' },
];

const PATIENT_NAV_LABELS = {
  today: 'Home',
  upload: 'Add Prescription',
  prescriptions: 'My Prescriptions',
  documents: 'My Reports',
  settings: 'Language',
  emergency: 'Emergency Help',
  library: 'Health Tips',
};

export default function Layout({
  nav = [],
  title,
  children,
  variant = 'default',
}) {
  const { user, logout } = useAuth();
  const location = useLocation();

  const isAdmin = variant === 'admin';
  const isPatient = variant === 'patient';

  // Identify the currently selected patient navigation item.
  const activePatientTab =
    location.pathname === '/profile'
      ? 'profile'
      : location.pathname === '/patient'
        ? location.hash.slice(1) || 'today'
        : '';

  // Automatically scroll to the section when the URL hash changes
  useEffect(() => {
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) {
        // Small timeout ensures the DOM is ready before scrolling
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 100);
      }
    }
  }, [location.hash]);

  if (isPatient) {
    return (
      <div className="patient-app">
        <header className="patient-header">
          <Link to="/patient" className="patient-brand">
            <span className="patient-brand-mark">✳</span>
            <span>SwasthyaVaani</span>
          </Link>

          {/* Desktop patient navigation */}
          <nav
            className="patient-desktop-nav"
            aria-label="Patient navigation"
          >
            {nav.map((item) => {
              const isActive = activePatientTab === item.id;

              return (
                <Link
                  key={item.id}
                  to={`/patient#${item.id}`}
                  className={isActive ? 'active' : ''}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {PATIENT_NAV_LABELS[item.id] || item.label}
                </Link>
              );
            })}

            <Link
              to="/profile"
              className={`patient-profile-link ${
                activePatientTab === 'profile' ? 'active' : ''
              }`}
              aria-current={
                activePatientTab === 'profile' ? 'page' : undefined
              }
            >
              Profile
            </Link>
          </nav>

          <div className="patient-header-actions">
            <span className="patient-user-name">
              Hello, {user?.full_name?.split(' ')[0] || 'there'}
            </span>

            <ThemeToggle />

            <button
              className="btn btn-ghost"
              onClick={logout}
            >
              Log out
            </button>
          </div>
        </header>

        <main className="patient-main">
          <div className="patient-page-heading">
            <div>
              <span className="patient-eyebrow">
                YOUR HEALTH, MADE SIMPLE
              </span>

              <h1>{title}</h1>
            </div>

            <Link
              to="/profile"
              className="patient-profile-circle"
              title="Open my profile"
              aria-label="Open my profile"
            >
              {initials(user?.full_name)}
            </Link>
          </div>

          {children}
        </main>

        {/* Mobile bottom navigation */}
        <nav
          className="patient-mobile-nav"
          aria-label="Mobile navigation"
        >
          {MOBILE_PATIENT_NAV.map((item) => {
            const isActive = activePatientTab === item.id;

            return (
              <Link
                key={item.id}
                to={item.to || `/patient#${item.id}`}
                className={isActive ? 'active' : ''}
                aria-current={isActive ? 'page' : undefined}
              >
                <span>{item.icon}</span>
                <small>{item.label}</small>
              </Link>
            );
          })}
        </nav>

        <footer className="patient-footer">
          Designed &amp; Developed by <strong>Shreya Rana</strong>
        </footer>
      </div>
    );
  }

  // Worker and Admin Layout
  return (
    <div className={`shell ${isAdmin ? 'admin-shell' : ''}`}>
      <aside className={`sidebar ${isAdmin ? 'admin-sidebar' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            {isAdmin ? '✳' : '+'}
          </span>
          <span>SwasthyaVaani</span>
        </div>

        {isAdmin && (
          <div className="admin-sidebar-label">ADMINISTRATION</div>
        )}

        <nav>
          {nav.map((item) => {
            const isActive = item.to 
              ? location.pathname === item.to 
              : location.hash === `#${item.id}`;

            return item.to ? (
              <Link key={item.to} to={item.to} className={isActive ? 'active' : ''}>
                {item.label}
              </Link>
            ) : (
              <a key={item.id} href={`#${item.id}`} className={isActive ? 'active' : ''}>
                {item.label}
              </a>
            );
          })}

          {user?.role === 'patient' && (
            <Link to="/profile" className={location.pathname === '/profile' ? 'active' : ''}>
              👤 My Profile
            </Link>
          )}
        </nav>

        {isAdmin && (
          <div className="admin-sidebar-footer">
            <span className="admin-sidebar-avatar">
              {initials(user?.full_name)}
            </span>
            <div>
              <strong>{user?.full_name}</strong>
              <span>Platform Administrator</span>
            </div>
          </div>
        )}
      </aside>

      <div className={`main ${isAdmin ? 'admin-main' : ''}`}>
        <header className={`topbar ${isAdmin ? 'admin-topbar' : ''}`}>
          <div className="admin-heading">
            {isAdmin && (
              <span className="admin-eyebrow">SWASTHYAVAANI / ADMIN PORTAL</span>
            )}
            <h1>{title}</h1>
          </div>

          <div className="user-chip">
            {!isAdmin && (
              <>
                <span className="avatar" aria-hidden="true">
                  {initials(user?.full_name)}
                </span>
                <div className="who">
                  <strong>{user?.full_name}</strong>
                  <span className="role">{ROLE_LABEL[user?.role]}</span>
                </div>
              </>
            )}
            <ThemeToggle />
            <button className="btn btn-ghost" onClick={logout}>Log out</button>
          </div>
        </header>

        <main className={`content ${isAdmin ? 'admin-content' : ''}`}>
          {children}
          {isAdmin && (
            <footer className="admin-creator-credit">
              Designed &amp; Developed by <strong>Shreya Rana</strong>
            </footer>
          )}
        </main>
      </div>
    </div>
  );
}