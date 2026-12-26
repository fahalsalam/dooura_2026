import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

/**
 * Build id for "a new version is live" detection (src/lib/version.ts).
 *
 * Computed ONCE here so the value compiled into the bundle and the value written
 * to version.json are guaranteed identical — two separate Date calls would drift
 * by milliseconds and every tab would think it was permanently out of date.
 *
 * A timestamp rather than package.json's version because it always changes: a
 * forgotten version bump would silently mean nobody is ever told to reload.
 */
const BUILD_ID = new Date().toISOString()

/**
 * Which backend `npm run dev` talks to. Override per shell, e.g.
 *   PowerShell:  $env:DOOURA_DEV_BACKEND='local'; npm run dev
 *   bash:        DOOURA_DEV_BACKEND=local npm run dev
 *
 *   'winserv19' (default) - live test API on :545. Email/password login (no SSO UI).
 *   'local' - local Dooura API on :5209.
 *
 * There is no Vite proxy: the browser calls these hosts directly (CORS + bearer).
 * Production builds use https://api.dooura.net/api/v1.
 */
const DEV_BACKEND = process.env.DOOURA_DEV_BACKEND ?? 'winserv19'
const DEV_USES_LOCAL_API = DEV_BACKEND === 'local'
const DEV_API_BASE = DEV_USES_LOCAL_API
  ? 'http://localhost:5209/api/v1'
  : 'http://winserv19.scanntek1.com:545/api/v1'

/** Production API host (includes /api/v1 — app paths are relative to that). */
const PROD_API_BASE = 'https://api.dooura.net/api/v1'

/**
 * DEV-SERVER ONLY. Serves index.html for a bare /app navigation.
 *
 * Vite's root is ./src/renderer, which contains App.tsx. A browser navigating to
 * /app gets resolved by Vite's module pipeline to that file - on Windows the
 * filesystem is case-insensitive and Vite appends extensions - so the page shows
 * the transformed JS source of App.tsx instead of the app. /app is exactly where
 * the BFF sends you after login (return_to=%2Fapp), so login "succeeds" and then
 * renders source code.
 *
 * Only the BARE /app collides: /app/, /app/dashboard and friends already fall
 * through to the HTML fallback correctly.
 *
 * Not needed in production - IIS serves index.html for /app via its SPA-fallback
 * rewrite, so this changes nothing about the build.
 */
function bareAppHtmlFallback() {
  return {
    name: 'dooura-bare-app-html-fallback',
    configureServer(server) {
      // Registered inside configureServer (not a returned post-hook) so it runs
      // BEFORE Vite's transform middleware claims the request.
      server.middlewares.use((req, res, next) => {
        const [path] = (req.url || '').split('?');
        const wantsHtml = (req.headers.accept || '').includes('text/html');
        if (wantsHtml && (path === '/app' || path === '/App')) req.url = '/index.html';
        next();
      });
    },
  };
}

/** Emits version.json beside index.html so a running tab can ask what the
 *  server is currently serving. */
function buildVersionPlugin() {
  return {
    name: 'dooura-build-version',
    generateBundle() {
      // emitFile (not fs.writeFile) so Rollup places it in outDir and it is
      // cleaned up with the rest of the build.
      this.emitFile({
        type: 'asset' as const,
        fileName: 'version.json',
        source: JSON.stringify({ version: BUILD_ID }, null, 2),
      })
    },
  }
}

export default defineConfig(({ command }) => {
  // Dev server → winserv19 / local. Production `npm run build` → api.dooura.net.
  const apiBase = command === 'serve' ? DEV_API_BASE : PROD_API_BASE
  process.env.VITE_API_BASE_URL = apiBase
  // Leave VITE_DEV_SSO_MODE / VITE_SSO_AUTHORITY unset so the app does not auto-SSO.
  delete process.env.VITE_DEV_SSO_MODE
  delete process.env.VITE_SSO_AUTHORITY

  if (command === 'build') {
    console.log(`[dooura] production API → ${PROD_API_BASE}`)
  }

  return {
    plugins: [react(), buildVersionPlugin(), bareAppHtmlFallback()],
    define: {
      __APP_VERSION__: JSON.stringify(BUILD_ID),
      // Force the correct API into the client bundle (build vs serve).
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBase),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    base: './',
    root: './src/renderer',
    build: {
      outDir: '../../dist/renderer',
      emptyOutDir: true,
    },
    server: {
      port: 3000,
    },
  }
})
