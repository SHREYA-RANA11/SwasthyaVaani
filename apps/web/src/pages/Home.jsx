import { useAuth } from '../auth';
import { Logo, Icon } from '../components/ui';
import PatientHome from './PatientHome';

export default function Home() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="bg-ink text-white px-5 sm:px-8 py-4 flex items-center justify-between">
        <Logo light />
        <button onClick={logout} className="flex items-center gap-2 text-white/80 hover:text-white cursor-pointer">
          <Icon name="logout" size={18} /> <span className="hidden sm:inline">Sign out</span>
        </button>
      </header>
      {user.role === 'PATIENT' ? <PatientHome /> : (
        <main className="p-6 sm:p-12 max-w-2xl">
          <h1 className="font-display text-4xl">Hello, {user.name.split(' ')[0]}</h1>
          <p className="mt-3 text-lg text-ink/70">Your healthcare worker dashboard is on its way.</p>
        </main>
      )}
    </div>
  );
}
