/// <reference types="vite/client" />

/**
 * Build id injected by Vite's `define` (see vite.config.ts). Declared here so
 * TypeScript sees it as a real constant rather than an undefined global.
 *
 * Empty string in any build that somehow skips the define, which `version.ts`
 * treats as "version checking off" rather than crashing.
 *
 * The reference above pulls in Vite's ambient types so `import.meta.env` is
 * typed too — the project had no vite/client reference anywhere before this.
 */
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /**
   * How `npm run dev` signs people in — "bff" or "pkce". "pkce" means there is no
   * shared Platform BFF behind /bff (bouncing there would ECONNREFUSED), so the
   * app uses Dooura's own public-client PKCE login against the Identity Server
   * instead. Set by vite.config.ts and absent from production builds, where the
   * check is skipped anyway because it also requires import.meta.env.DEV.
   */
  readonly VITE_DEV_SSO_MODE?: string;

  /**
   * Identity Server for the PKCE login, when it is not the local default in
   * api-config.ts. Set by vite.config.ts for the remote-backend dev mode.
   */
  readonly VITE_SSO_AUTHORITY?: string;

  /**
   * Absolute API base (includes `/api/v1`).
   * Dev: winserv19 / local. Production: https://api.dooura.net/api/v1.
   */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
