/**
 * Breaks SSO redirect loops.
 *
 * Two places send the whole window to `/bff/auth/oauth-start`: the login page
 * when there is no session, and the API layer on a 401. Both are correct on
 * their own, but neither can tell "first attempt" from "hundredth". If the
 * session does not stick for any reason, the central session is still alive, so
 * SSO succeeds silently, returns to the app, fails the same way, and redirects
 * again — a tight loop that can fire hundreds of times in seconds with no error
 * shown to the user.
 *
 * This records each attempt in sessionStorage and refuses to start another once
 * a burst is detected, so the user lands on the login page with a readable
 * message instead of a spinning browser.
 *
 * The functions are pure — storage and clock are injected — so the whole policy
 * is unit-testable without a browser.
 */

/** sessionStorage key holding the JSON array of recent attempt timestamps (ms). */
export const SSO_ATTEMPT_KEY = "dooura:sso-attempts";

/**
 * Attempts allowed inside the window. Three, not one: a genuine expiry plus an
 * immediate legitimate re-login must still work, and StrictMode can double-fire
 * an effect in development. A real loop reaches this within a second or two.
 */
export const MAX_ATTEMPTS = 3;

/**
 * Only attempts inside this window count. A loop fires many times per second;
 * normal logins are minutes or hours apart, so they never accumulate.
 */
export const WINDOW_MS = 20_000;

/** The subset of the Storage API used here, so tests can pass a plain fake. */
export interface AttemptStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Dev-only: `npm run dev` against winserv19 has no local shared BFF on :5080, so
 * `/bff/auth/*` ECONNREFUSED. Use Dooura's public-client PKCE against the Identity
 * Server instead. Production builds never set this.
 */
export function isPkceSsoMode(): boolean {
  return Boolean(
    import.meta.env.DEV && import.meta.env.VITE_DEV_SSO_MODE === "pkce"
  );
}

/**
 * Paths that must never be used as SSO `return_to` — otherwise a failed exchange
 * on `/auth/callback?code=…` gets wrapped into
 * `/bff/auth/oauth-start?return_to=/auth/callback?code=…` (broken when BFF is down).
 */
export function sanitizeSsoReturnTo(returnTo: string): string {
  const raw = (returnTo || "/app").trim() || "/app";
  const pathOnly = raw.split("?")[0] || "/app";
  if (
    !pathOnly.startsWith("/") ||
    pathOnly.startsWith("/auth/callback") ||
    pathOnly.startsWith("/login") ||
    pathOnly.startsWith("/bff/") ||
    pathOnly === "/"
  ) {
    return "/app";
  }
  return raw.startsWith("/") ? raw : "/app";
}

/** Reads the recorded attempts, keeping only those inside the window. */
function readRecent(store: AttemptStore, now: number): number[] {
  let raw: string | null = null;
  try {
    raw = store.getItem(SSO_ATTEMPT_KEY);
  } catch {
    // Storage can throw outright (private mode, blocked cookies). Treat as empty
    // rather than failing: worst case the guard simply does not engage.
    return [];
  }
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is number => typeof t === "number" && Number.isFinite(t))
      .filter((t) => now - t < WINDOW_MS);
  } catch {
    return [];
  }
}

/**
 * True when another SSO redirect may be started.
 *
 * Deliberately does NOT record the attempt — call `recordSsoAttempt` for that.
 * Keeping them separate means a caller that decides not to redirect (say the
 * user is already on the login page) does not burn an attempt.
 */
export function canAttemptSsoRedirect(store: AttemptStore, now: number): boolean {
  return readRecent(store, now).length < MAX_ATTEMPTS;
}

/** Records an attempt. Returns the number of attempts now inside the window. */
export function recordSsoAttempt(store: AttemptStore, now: number): number {
  const recent = readRecent(store, now);
  recent.push(now);
  try {
    store.setItem(SSO_ATTEMPT_KEY, JSON.stringify(recent));
  } catch {
    // Unwritable storage means the guard cannot engage. Still return the count
    // so the caller behaves consistently within this page load.
  }
  return recent.length;
}

/**
 * Clears the record. Call once a session is confirmed working, so a later,
 * unrelated expiry starts from a clean slate.
 */
export function clearSsoAttempts(store: AttemptStore): void {
  try {
    store.removeItem(SSO_ATTEMPT_KEY);
  } catch {
    /* nothing to do */
  }
}

/**
 * The single decision point both callers use.
 *
 * Returns the URL to navigate to: the SSO start URL normally, or the login page
 * carrying `sso_error=login_loop` once the burst limit is hit. That error code
 * matters — the login page skips its own auto-redirect whenever `sso_error` is
 * present, so returning it is what actually terminates the loop rather than
 * merely pausing it.
 *
 * In PKCE dev mode the caller must NOT assign this URL when it still points at
 * `/bff/…` — use `beginSsoSignIn` instead, which starts PKCE directly.
 */
export function nextSsoNavigation(
  store: AttemptStore,
  now: number,
  returnTo: string,
): string {
  if (!canAttemptSsoRedirect(store, now)) {
    return "/login?sso_error=login_loop";
  }
  recordSsoAttempt(store, now);
  const safeReturnTo = sanitizeSsoReturnTo(returnTo);
  return `/bff/auth/oauth-start?return_to=${encodeURIComponent(safeReturnTo)}`;
}

/**
 * Start central sign-in for the current environment.
 *
 * - PKCE (winserv19 / no local BFF): begins Identity Server authorize redirect.
 * - BFF: full-page navigation to `/bff/auth/oauth-start`.
 * - Loop detected: sends the user to `/login?sso_error=login_loop`.
 *
 * By default does nothing when already on `/auth/callback` (that page owns the
 * exchange). Pass `fromLoginPage: true` when the login page itself is kicking
 * off SSO — otherwise the path guard would no-op and leave the splash stuck.
 */
export async function beginSsoSignIn(
  store: AttemptStore,
  now: number,
  returnTo: string,
  startPkce: () => Promise<void>,
  options?: { fromLoginPage?: boolean },
): Promise<void> {
  if (typeof window !== "undefined") {
    const path = window.location.pathname;
    if (path.startsWith("/auth/callback")) {
      return;
    }
    if (path.startsWith("/login") && !options?.fromLoginPage) {
      return;
    }
  }

  const next = nextSsoNavigation(store, now, returnTo);
  if (next.startsWith("/login")) {
    window.location.assign(next);
    return;
  }

  if (isPkceSsoMode()) {
    await startPkce();
    return;
  }

  window.location.assign(next);
}
