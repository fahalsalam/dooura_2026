import { sessionService } from "@/services/sessionService";

/**
 * Clears the locally cached work session.
 *
 * Called on sign-out AFTER the user has checked out. Sign-out is blocked while a
 * session is still open (see lib/workSessionGuard), so this never ends a live
 * session - it only removes leftovers.
 *
 * It has to exist because the cached session used to survive sign-out: nothing
 * cleared 'currentSession' / 'apiSessionId', so signing back in restored them
 * and the clock carried on from wherever it had been left.
 */
export function clearWorkSessionCache(): void {
  try {
    sessionService.resetLocalSession();
  } catch {
    // Storage unavailable - nothing to clear, and sign-out must not be blocked.
  }
}
