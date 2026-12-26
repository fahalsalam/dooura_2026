import { sessionService } from "@/services/sessionService";

/**
 * Whether the user is still checked in.
 *
 * Sign-out is blocked while this is true: leaving with the clock running would
 * either strand an open attendance record on the server or silently check the
 * user out behind their back. Checking out has to be a deliberate act, because
 * it writes their working hours.
 *
 * Reads sessionService rather than SessionContext so it can be called from
 * outside the provider (the logout handler lives above it in the tree) and from
 * plain functions. Defensive: any storage or parse failure is treated as "no
 * active session" so a broken read can never trap someone inside the app.
 */
export function hasActiveWorkSession(): boolean {
  try {
    return sessionService.getCurrentSession()?.isActive === true;
  } catch {
    return false;
  }
}
