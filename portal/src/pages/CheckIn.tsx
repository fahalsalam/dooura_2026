import { Clock3 } from 'lucide-react';
import { CheckInForm } from '@/components/checkin-form';

interface CheckInProps {
  onCheckIn: () => void;
  onLogout: () => void;
}

export default function CheckIn({ onCheckIn, onLogout }: CheckInProps) {
  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden bg-gradient-to-br from-slate-50 via-background to-indigo-50 dark:from-slate-950 dark:via-background dark:to-indigo-950">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-400/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-slate-400/20 blur-3xl" />

      <header className="relative z-10 flex items-center gap-2 p-6">
        <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
          <Clock3 className="size-5" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-foreground">Dooura</p>
          <p className="text-[11px] text-muted-foreground">TimeDesk</p>
        </div>
      </header>

      {/* Centered card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10">
        <CheckInForm onCheckIn={onCheckIn} onLogout={onLogout} />
      </main>

      {/* Footer */}
      <footer className="relative z-10 pb-6 text-center text-xs text-muted-foreground">
        © 2025 Dooura TimeDesk. All rights reserved.
      </footer>
    </div>
  );
}
