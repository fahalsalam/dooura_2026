// Central VRILIX (SIAMS) single sign-on — Authorization Code + PKCE for a public
// client. The same helper serves the browser web-admin and (later) the Electron
// desktop app. The API redeems the code server-side, so this file never talks to
// the token endpoint directly (no CORS): it only starts the login and reads the
// code back off the callback URL.
import { API_CONFIG } from "@/services/api-config";

const VERIFIER_KEY = "sso_pkce_verifier";
const STATE_KEY = "sso_pkce_state";

// Loopback redirect for the Electron desktop app (RFC 8252). The main process
// runs a short-lived listener on this address and catches the ?code redirect.
// Must exactly match a redirect URI registered for the dooura-app client.
export const SSO_DESKTOP_REDIRECT = "http://127.0.0.1:8712/callback";

/** True when running inside the Electron desktop shell (native SSO available). */
export function isElectron(): boolean {
  return typeof window !== "undefined" && !!(window as { electronAPI?: unknown }).electronAPI;
}

function base64Url(bytes: Uint8Array): string {
  let str = "";
  bytes.forEach((b) => (str += String.fromCharCode(b)));
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomToken(byteLen = 32): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

async function sha256(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  // Web Crypto's subtle.digest exists ONLY in a secure context (HTTPS or
  // localhost). On a plain-HTTP host (e.g. http://winserv19...:544) it is
  // undefined, so fall back to a pure-JS SHA-256 to keep PKCE working.
  if (typeof crypto !== "undefined" && crypto.subtle && typeof crypto.subtle.digest === "function") {
    const digest = await crypto.subtle.digest("SHA-256", data);
    return new Uint8Array(digest);
  }
  return sha256Js(data);
}

// Pure-JS SHA-256 (FIPS 180-4) — insecure-context fallback for subtle.digest.
function sha256Js(msg: Uint8Array): Uint8Array {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const l = msg.length;
  const bitLen = l * 8;
  const withOne = l + 1;
  const k = (56 - (withOne % 64) + 64) % 64;
  const total = withOne + k + 8;
  const m = new Uint8Array(total);
  m.set(msg);
  m[l] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(total - 4, bitLen >>> 0, false);
  dv.setUint32(total - 8, Math.floor(bitLen / 0x100000000) >>> 0, false);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const w = new Uint32Array(64);
  for (let i = 0; i < total; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4, false);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((hh, i) => odv.setUint32(i * 4, hh >>> 0, false));
  return out;
}

/** The exact redirect URI (must match one registered for the dooura-app client). */
export function ssoRedirectUri(): string {
  return `${window.location.origin}/auth/callback`;
}

/** Kick off the central login: build PKCE, stash it, and go to SIAMS /oauth/authorize. */
export async function startSsoLogin(): Promise<void> {
  const verifier = randomToken(32);
  const challenge = base64Url(await sha256(verifier));
  const state = randomToken(16);

  sessionStorage.setItem(VERIFIER_KEY, verifier);
  sessionStorage.setItem(STATE_KEY, state);

  const authority = API_CONFIG.SSO.AUTHORITY.replace(/\/$/, "");
  const params = new URLSearchParams({
    response_type: "code",
    client_id: API_CONFIG.SSO.CLIENT_ID,
    redirect_uri: ssoRedirectUri(),
    scope: API_CONFIG.SSO.SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });

  window.location.assign(`${authority}/oauth/authorize?${params.toString()}`);
}

/**
 * Full sign-out: end the central VRILIX (SIAMS) session too, then land back on
 * the app. Without this, the local logout leaves the central session alive and
 * the next auto-redirect silently signs the user straight back in.
 * post_logout_redirect_uri must be one registered for the dooura-app client.
 */
export function ssoLogout(): void {
  const authority = API_CONFIG.SSO.AUTHORITY.replace(/\/$/, "");
  const params = new URLSearchParams({
    client_id: API_CONFIG.SSO.CLIENT_ID,
    post_logout_redirect_uri: window.location.origin,
  });
  window.location.assign(`${authority}/oauth/logout?${params.toString()}`);
}

export interface SsoCallback {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}

/** Shape the Electron main process returns from the app-owned SSO window. */
interface DesktopSsoResult {
  code?: string;
  state?: string;
  error?: string;
  cancelled?: boolean;
}

interface ElectronSsoBridge {
  ssoLogin?: (authorizeUrl: string) => Promise<DesktopSsoResult>;
  ssoLogout?: (logoutUrl: string) => Promise<unknown>;
}

function electronBridge(): ElectronSsoBridge | null {
  const api = (window as { electronAPI?: ElectronSsoBridge }).electronAPI;
  return api ?? null;
}

/** Thrown when the user closes the sign-in window without completing login. */
export class SsoCancelledError extends Error {
  constructor() {
    super("Sign-in was cancelled.");
    this.name = "SsoCancelledError";
  }
}

/**
 * Desktop (Electron) sign-in. Same central login + PKCE as the web, but the
 * central login opens in an app-owned window; the main process captures the
 * ?code redirect and reports an instant cancel if the user closes the window.
 * Returns the code + verifier for the caller to exchange via the Dooura API.
 * Throws SsoCancelledError on cancel, or Error on timeout/state-mismatch.
 */
export async function startSsoLoginDesktop(): Promise<SsoCallback> {
  const bridge = electronBridge();
  if (!bridge?.ssoLogin) {
    throw new Error("Desktop sign-in is unavailable in this build.");
  }

  const verifier = randomToken(32);
  const challenge = base64Url(await sha256(verifier));
  const state = randomToken(16);

  const authority = API_CONFIG.SSO.AUTHORITY.replace(/\/$/, "");
  const params = new URLSearchParams({
    response_type: "code",
    client_id: API_CONFIG.SSO.CLIENT_ID,
    redirect_uri: SSO_DESKTOP_REDIRECT,
    scope: API_CONFIG.SSO.SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });

  const result = await bridge.ssoLogin(`${authority}/oauth/authorize?${params.toString()}`);

  if (result?.cancelled) throw new SsoCancelledError();
  if (result?.error) throw new Error(result.error);
  if (!result?.code) throw new SsoCancelledError();
  if (!result.state || result.state !== state) {
    throw new Error("Security check failed (state mismatch).");
  }

  return { code: result.code, codeVerifier: verifier, redirectUri: SSO_DESKTOP_REDIRECT };
}

/**
 * Desktop sign-out: tell the main process to forget the central session held in
 * the app's SSO window partition — otherwise the next sign-in would silently
 * re-authenticate. The app has already cleared its own local Dooura token.
 */
export function ssoLogoutDesktop(): void {
  const bridge = electronBridge();
  void bridge?.ssoLogout?.("");
}

/**
 * Validate the OAuth callback query (state match) and return the code + verifier
 * to hand to the API. Throws on any mismatch/missing value. Consumes the stashed
 * PKCE values so they can't be replayed.
 */
export function readSsoCallback(search: string): SsoCallback {
  const params = new URLSearchParams(search);
  const code = params.get("code");
  const state = params.get("state");
  const err = params.get("error");

  const expectedState = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);

  if (err) throw new Error(`Sign-in was cancelled or failed (${err}).`);
  if (!code) throw new Error("Missing authorization code.");
  if (!state || state !== expectedState) throw new Error("Security check failed (state mismatch).");
  if (!verifier) throw new Error("Missing PKCE verifier — please try signing in again.");

  return { code, codeVerifier: verifier, redirectUri: ssoRedirectUri() };
}
