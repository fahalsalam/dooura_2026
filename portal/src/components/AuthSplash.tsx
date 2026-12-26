/**
 * Neutral Dooura auth splash for signing-in / error transitions.
 * Replaces the old VRILIX-branded splash.
 */
interface AuthSplashProps {
  heading: string;
  /** Supporting line under the heading. */
  sub?: string;
  /** Small muted line at the bottom of the copy (e.g. "Taking you back…"). */
  hint?: string;
  /** Show the three bouncing dots (a "working…" indicator). Default: true. */
  showDots?: boolean;
}

export default function AuthSplash({
  heading,
  sub,
  hint,
  showDots = true,
}: AuthSplashProps) {
  return (
    <div className="auth-splash">
      <div className="auth-wrap">
        <div className="auth-logo">
          <div className="auth-mark">D</div>
        </div>
        <h1>{heading}</h1>
        {sub && <p>{sub}</p>}
        {hint && <p className="auth-hint">{hint}</p>}
        {showDots && (
          <div className="auth-dots">
            <i />
            <i />
            <i />
          </div>
        )}
        <div className="auth-foot">Dooura</div>
      </div>

      <style>{`
        .auth-splash {
          min-height: 100vh; min-height: 100dvh;
          display: grid; place-items: center; overflow: hidden;
          color: #0f172a; -webkit-font-smoothing: antialiased;
          font-family: "Manrope", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          background: radial-gradient(120% 100% at 50% 0%, #eef4ff 0%, #f8fafc 55%, #ffffff 100%);
        }
        .auth-wrap {
          position: relative; z-index: 2; text-align: center; padding: 40px 28px;
          animation: auth-rise .45s cubic-bezier(.2,.7,.3,1) both;
        }
        @keyframes auth-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
        .auth-logo { position: relative; width: 88px; height: 88px; margin: 0 auto; }
        .auth-mark {
          position: absolute; inset: 0; border-radius: 22px;
          background: linear-gradient(160deg, #60a5fa 0%, #2563eb 100%);
          box-shadow: 0 18px 40px -16px rgba(37,99,235,.55);
          display: grid; place-items: center; font-weight: 800; font-size: 42px; color: #fff;
        }
        .auth-wrap h1 { font-size: 26px; font-weight: 800; letter-spacing: -.3px; margin: 28px 0 0; color: #0f172a; }
        .auth-wrap p { margin: 10px auto 0; font-size: 15px; font-weight: 500; line-height: 1.55; color: #64748b; max-width: 390px; }
        .auth-hint { font-size: 13px !important; color: #94a3b8 !important; }
        .auth-dots { margin: 28px auto 0; display: inline-flex; gap: 8px; }
        .auth-dots i { width: 8px; height: 8px; border-radius: 50%; background: #93c5fd; animation: auth-bounce 1.1s ease-in-out infinite; }
        .auth-dots i:nth-child(2) { animation-delay: .15s; }
        .auth-dots i:nth-child(3) { animation-delay: .3s; }
        @keyframes auth-bounce { 0%,80%,100% { transform: translateY(0); opacity: .45; } 40% { transform: translateY(-7px); opacity: 1; } }
        .auth-foot { margin-top: 32px; font-size: 12px; font-weight: 600; color: #94a3b8; letter-spacing: .04em; text-transform: uppercase; }
      `}</style>
    </div>
  );
}
