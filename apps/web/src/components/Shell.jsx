import { useAuth } from '../auth';
import { Icon, Logo, Avatar } from './ui';

export default function Shell({ tabs, tab, setTab, roleLabel, title, children }) {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="bg-ink text-white lg:sticky lg:top-0 lg:h-screen p-5 lg:p-6 flex flex-col gap-4 lg:gap-10">
        <div className="flex items-center justify-between">
          <Logo light />
          <button onClick={logout} className="lg:hidden text-white/70" aria-label="Sign out"><Icon name="logout" /></button>
        </div>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto -mx-1 px-1" aria-label="Sections">
          {tabs.map(([id, label, icon]) => (
            <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 whitespace-nowrap transition-colors cursor-pointer ${tab === id ? 'bg-white text-ink font-semibold' : 'text-white/75 hover:bg-white/10'}`}>
              <Icon name={icon} size={19} /> {label}
            </button>
          ))}
        </nav>
        <div className="hidden lg:flex mt-auto items-center gap-3 border-t border-white/15 pt-5">
          <Avatar name={user.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold truncate">{user.name}</p>
            <p className="text-sm text-white/60">{roleLabel}</p>
          </div>
          <button onClick={logout} aria-label="Sign out" className="text-white/70 hover:text-white cursor-pointer"><Icon name="logout" /></button>
        </div>
      </aside>
      <main className="p-5 sm:p-8 lg:p-12 max-w-5xl w-full">
        <p className="text-ink/60">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="font-display text-3xl sm:text-4xl mt-1 mb-8">{title}</h1>
        {children}
      </main>
    </div>
  );
}
