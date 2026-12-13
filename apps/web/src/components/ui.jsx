const ICONS = {
  dashboard: <><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></>,
  inbox: <><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></>,
  shield: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v6M9 11h6"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></>,
  check: <path d="M20 6 9 17l-5-5"/>,
  x: <path d="M18 6 6 18M6 6l12 12"/>,
  copy: <><rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></>,
  search: <><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></>,
  file: <><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M9 13h6M9 17h6"/></>,
  pill: <><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7z"/><path d="m8.5 8.5 7 7"/></>,
  phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>,
  chat: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>,
  userplus: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></>,
  mic: <><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4"/></>,
};

export function Icon({ name, size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {ICONS[name]}
    </svg>
  );
}

// Brand mark: five bars forming a voice wave inside the name
export function Logo({ light = false, size = 'md' }) {
  const h = [10, 18, 26, 16, 8];
  return (
    <div className="flex items-center gap-3">
      <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
        {h.map((v, i) => (
          <rect key={i} x={i * 7} y={15 - v / 2} width="4.5" height={v} rx="2.25"
            fill={i === 2 ? '#e3a72f' : light ? '#ffffff' : '#0f3d3e'} />
        ))}
      </svg>
      <span className={`font-display leading-none ${size === 'lg' ? 'text-3xl' : 'text-2xl'}`}>स्वास्थ्यवाणी</span>
    </div>
  );
}

const AVATAR = [
  'bg-leaf-soft text-ink', 'bg-turmeric-soft text-[#7a5200]', 'bg-clay-soft text-clay', 'bg-ink/10 text-ink',
];
export function Avatar({ name = '?', size = 'md' }) {
  const initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const tone = AVATAR[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR.length];
  return (
    <span className={`grid place-items-center rounded-full font-semibold shrink-0 ${tone} ${size === 'sm' ? 'size-9 text-sm' : 'size-11'}`}>
      {initials}
    </span>
  );
}

const PILL = {
  APPROVED: 'bg-leaf-soft text-ink', PENDING: 'bg-turmeric-soft text-[#7a5200]',
  REJECTED: 'bg-clay-soft text-clay', SUSPENDED: 'bg-ink/10 text-ink',
  PATIENT: 'bg-white border border-ink/15', HEALTHCARE_WORKER: 'bg-leaf-soft text-ink', ADMIN: 'bg-ink text-white',
};
const PILL_LABEL = { HEALTHCARE_WORKER: 'Healthcare worker', PATIENT: 'Patient', ADMIN: 'Admin' };
export function Pill({ value }) {
  const label = PILL_LABEL[value] || value[0] + value.slice(1).toLowerCase();
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-medium ${PILL[value]}`}>{label}</span>;
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <span className="block mt-1.5">{children}</span>
    </label>
  );
}

export function Toast({ message }) {
  if (!message) return null;
  return (
    <div role="status" className="toast fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-ink text-white rounded-xl px-5 py-3 shadow-lg flex items-center gap-2">
      <Icon name="check" size={18} className="text-turmeric" /> {message}
    </div>
  );
}

export const Skeleton = ({ className = 'h-24' }) => <div className={`animate-pulse rounded-2xl bg-ink/8 ${className}`} />;

export function Empty({ icon, title, hint }) {
  return (
    <div className="text-center rounded-2xl border border-dashed border-ink/20 bg-white/60 px-6 py-14">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-leaf-soft text-leaf"><Icon name={icon} size={26} /></span>
      <p className="font-display text-xl mt-4">{title}</p>
      <p className="text-ink/65 mt-1 max-w-sm mx-auto">{hint}</p>
    </div>
  );
}

export function timeAgo(date) {
  const s = (Date.now() - new Date(date)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return `${Math.floor(s / 86400)} days ago`;
}
