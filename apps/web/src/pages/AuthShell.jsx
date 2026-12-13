import { Logo, Icon } from '../components/ui';

// The memorable moment: a medicine reminder, explained in Hindi, with a live voice wave
function ReminderCard() {
  return (
    <div className="relative max-w-sm">
      <div className="rounded-3xl bg-white text-ink p-6 shadow-2xl shadow-black/30 rotate-[-2deg]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold"><Icon name="pill" className="text-leaf" /> 8:00 am</span>
          <span className="rounded-full bg-leaf-soft px-3 py-1 text-sm font-medium">Due now</span>
        </div>
        <p className="font-display text-2xl mt-4">Metformin 500 mg</p>
        <p className="text-ink/70 mt-1">One tablet after breakfast</p>
        <p className="mt-3 text-lg">नाश्ते के बाद एक गोली लें</p>
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-mist p-3">
          <span className="grid size-10 place-items-center rounded-full bg-ink text-white"><Icon name="mic" size={18} /></span>
          <div className="flex items-end gap-1 h-8 flex-1" aria-hidden="true">
            {Array.from({ length: 18 }).map((_, i) => (
              <span key={i} className="wave-bar w-1 flex-1 rounded-full bg-leaf h-full"
                style={{ animationDelay: `${(i % 6) * 0.15}s`, height: `${40 + ((i * 37) % 60)}%` }} />
            ))}
          </div>
          <span className="text-sm font-medium">हिन्दी</span>
        </div>
      </div>
    </div>
  );
}

export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.15fr_1fr]">
      <aside className="bg-ink text-white p-8 lg:p-14 flex flex-col justify-between gap-10">
        <Logo light size="lg" />
        <div className="hidden lg:block">
          <h1 className="font-display text-5xl leading-[1.1] max-w-lg">
            Every medicine, explained in the language you think in.
          </h1>
          <p className="mt-5 text-white/70 text-lg max-w-md">
            Scan a prescription, hear what each medicine is for, and never miss a dose.
          </p>
          <div className="mt-12"><ReminderCard /></div>
        </div>
        <p className="text-white/50 text-sm">Available in English, हिन्दी and ગુજરાતી</p>
      </aside>
      <main className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-3xl border border-ink/10 p-7 sm:p-10 shadow-sm">
          <h2 className="font-display text-3xl">{title}</h2>
          <p className="mt-2 text-ink/70">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
