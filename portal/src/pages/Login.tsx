import { useEffect, useState } from 'react';
import { LoginForm } from '@/components/login-form';
import { DoouraLogo } from '@/components/DoouraLogo';
import { Clock3, ShieldCheck, BarChart3 } from 'lucide-react';
import { ssoErrorMessage } from '@/lib/ssoErrorMessage';

interface LoginProps {
  onLoginSuccess: () => void;
}

const highlights = [
  {
    icon: Clock3,
    label: 'Accurate time tracking',
  },
  {
    icon: BarChart3,
    label: 'Clear productivity insights',
  },
  {
    icon: ShieldCheck,
    label: 'Secure team workspace',
  },
] as const;

export default function Login({ onLoginSuccess }: LoginProps) {
  const [ready, setReady] = useState(false);

  const ssoError =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('sso_error')
      : null;

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0B1220] text-foreground">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        {/* Brand panel */}
        <section
          className={`relative hidden overflow-hidden px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-16 xl:py-14 transition-all duration-700 ease-out ${
            ready ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4'
          }`}
          aria-label="Dooura brand"
        >
          {/* Atmosphere */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_15%_10%,rgba(79,70,229,0.45),transparent_55%),radial-gradient(70%_60%_at_85%_85%,rgba(22,163,74,0.18),transparent_50%),linear-gradient(160deg,#0B1220_0%,#111827_45%,#1e1b4b_100%)]" />
            <div
              className="absolute inset-0 opacity-[0.18]"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
                maskImage:
                  'radial-gradient(ellipse 80% 70% at 40% 40%, black 20%, transparent 75%)',
              }}
            />
            {/* Soft orbit rings — time metaphor */}
            <div className="absolute left-1/2 top-[42%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10 animate-[login-spin_48s_linear_infinite]" />
            <div className="absolute left-1/2 top-[42%] h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.07] animate-[login-spin_36s_linear_infinite_reverse]" />
            <div className="absolute left-1/2 top-[42%] h-[180px] w-[180px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-400/20" />
            <div className="absolute left-[calc(50%-3px)] top-[calc(42%-90px)] h-[90px] w-[2px] origin-bottom rounded-full bg-gradient-to-t from-emerald-400/80 to-transparent animate-[login-hand_8s_ease-in-out_infinite]" />
          </div>

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <DoouraLogo className="h-11 w-11 shrink-0 shadow-lg shadow-indigo-950/40" />
              <div className="leading-tight">
                <p className="text-sm font-semibold tracking-wide text-white/70">
                  TimeDesk
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 max-w-lg space-y-6">
            <h1 className="text-[3.25rem] font-semibold leading-[1.05] tracking-tight text-white xl:text-[3.75rem]">
              Dooura
            </h1>
            <p className="max-w-md text-lg font-normal leading-relaxed text-white/70">
              Sign in to track time, stay focused, and understand how your team
              works — all in one calm workspace.
            </p>

            <ul className="mt-10 space-y-3.5">
              {highlights.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="flex items-center gap-3 text-sm font-medium text-white/80"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/10">
                    <Icon className="h-4 w-4 text-emerald-300" strokeWidth={2} />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <p className="relative z-10 text-xs font-medium tracking-wide text-white/40">
            Built for teams that care about focus and clarity.
          </p>
        </section>

        {/* Form panel */}
        <section
          className={`relative flex min-h-screen flex-col justify-center bg-[#F7F8FB] text-slate-900 dark:bg-[#0B1220] dark:text-slate-100 px-6 py-10 sm:px-10 lg:px-14 xl:px-20 transition-all duration-700 delay-100 ease-out ${
            ready ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
          }`}
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-80"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 70% 50% at 90% -10%, rgba(79,70,229,0.08), transparent 55%), radial-gradient(ellipse 50% 40% at 0% 100%, rgba(22,163,74,0.05), transparent 50%)',
            }}
          />

          <div className="relative z-10 mx-auto w-full max-w-[400px]">
            {/* Mobile brand */}
            <div className="mb-10 flex items-center gap-3 lg:hidden">
              <DoouraLogo className="h-10 w-10 shrink-0" />
              <div className="leading-tight">
                <p className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                  Dooura
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">TimeDesk</p>
              </div>
            </div>

            {ssoError && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-red-200/80 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {ssoErrorMessage(ssoError)}
              </div>
            )}

            <LoginForm onLoginSuccess={onLoginSuccess} />

            <p className="mt-10 text-center text-xs text-slate-500 dark:text-slate-400">
              By signing in you agree to your organization&apos;s Dooura access
              policy.
            </p>
          </div>
        </section>
      </div>

      <style>{`
        @keyframes login-spin {
          from { transform: translate(-50%, -50%) rotate(0deg); }
          to { transform: translate(-50%, -50%) rotate(360deg); }
        }
        @keyframes login-hand {
          0%, 100% { transform: rotate(-8deg); opacity: 0.7; }
          50% { transform: rotate(14deg); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
