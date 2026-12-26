/**
 * Turns the `sso_error` code on /login into something a person can act on.
 */
const MESSAGES: Record<string, string> = {
  login_loop:
    "Sign-in kept restarting, so we stopped to avoid a loop. Please try again with email and password.",
  temporarily_unavailable:
    "Dooura could not be reached just now. This is usually temporary — please try signing in again in a moment.",
  no_access:
    "Your account is not linked to a Dooura workspace yet. Ask your administrator to grant you access.",
  no_email:
    "Your account has no email address, which Dooura needs to identify you. Ask your administrator to add one.",
  session_expired:
    "Your session expired. Please sign in again.",
};

export function ssoErrorMessage(code: string | null | undefined): string {
  if (!code) return "";
  let decoded = code;
  try {
    decoded = decodeURIComponent(code);
  } catch {
    // Malformed percent-encoding - fall back to the raw value.
  }
  return (
    MESSAGES[decoded] ??
    `Sign-in could not be completed (${decoded}). Please try again.`
  );
}
