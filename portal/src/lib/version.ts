import { useEffect, useState } from "react";

/**
 * "A new build is live" detection for the Dooura portal.
 *
 * The problem: Dooura ships ONE 2.8 MB bundle with no code splitting, so the
 * usual trick — catching a failed lazy-chunk import and reloading — has nothing
 * to catch. A tab opened before a deploy keeps running the old bundle forever,
 * happily calling an API that has moved on.
 *
 * The mechanism: `vite.config.ts` stamps the same build id into TWO places —
 * compiled into the bundle as `__APP_VERSION__`, and written to `version.json`
 * beside index.html. A running tab therefore knows what it IS, and can ask the
 * server what it SHOULD be. A mismatch means a deploy happened underneath it.
 *
 * Deliberately a prompt, never an automatic reload: Dooura has a running timer
 * and half-filled task/project forms, and yanking the page out from under
 * someone loses their work. They reload when it suits them.
 */

/** Build id compiled into this bundle (see `define` in vite.config.ts). */
export const APP_VERSION: string = __APP_VERSION__;

/** Remembers a version the user has already waved away, so it stops nagging. */
const DISMISSED_KEY = "dooura:dismissed-version";

/** Background re-check. Five minutes is frequent enough after a deploy and is
 *  ~0 cost — version.json is a few dozen bytes. */
const POLL_MS = 5 * 60 * 1000;

/**
 * Absolute, NOT relative. The SPA is built with `base: './'`, so a relative
 * './version.json' would resolve against the current route and request
 * '/projects/version.json' on a deep link — a 404 dressed up as index.html by
 * the IIS SPA fallback.
 *
 * The cache-buster is belt-and-braces: the server should send no-store for this
 * file, but a stale cached copy would silently disable the whole feature, so it
 * is defeated client-side too.
 */
async function fetchServerVersion(): Promise<string | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: "no-store",
      headers: { accept: "application/json" },
    });
    if (!res.ok) return null;

    // A misconfigured server answers the SPA fallback (index.html) instead of a
    // 404. Parsing that as JSON throws, so check before trusting the body.
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("json")) return null;

    const body = (await res.json()) as { version?: unknown };
    return typeof body.version === "string" && body.version ? body.version : null;
  } catch {
    // Offline, or the deploy is mid-copy and the file is briefly missing.
    // Staying quiet is right: the next poll picks it up.
    return null;
  }
}

/**
 * Returns the newer version once one is live, else null.
 *
 * Checks on mount, whenever the tab regains focus (covers the common
 * "laptop was asleep over the deploy" case far faster than the timer), and on
 * the poll interval. Skipped entirely in dev — the Vite dev server has no
 * version.json, and hot reload already covers this.
 */
export function useVersionCheck(): { newVersion: string | null; dismiss: () => void } {
  const [newVersion, setNewVersion] = useState<string | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD) return;

    let cancelled = false;

    const check = async () => {
      // Nothing to compare against if the build id never got stamped in.
      if (!APP_VERSION) return;
      if (document.visibilityState === "hidden") return;

      const server = await fetchServerVersion();
      if (cancelled || !server || server === APP_VERSION) return;

      // Dismissal is per-version: waving away build A must not hide build B.
      let dismissed: string | null = null;
      try {
        dismissed = localStorage.getItem(DISMISSED_KEY);
      } catch {
        /* private mode / storage disabled — just show the prompt */
      }
      if (server === dismissed) return;

      setNewVersion(server);
    };

    void check();
    const timer = window.setInterval(() => void check(), POLL_MS);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  const dismiss = () => {
    if (newVersion) {
      try {
        localStorage.setItem(DISMISSED_KEY, newVersion);
      } catch {
        /* nothing to do — the prompt simply returns next poll */
      }
    }
    setNewVersion(null);
  };

  return { newVersion, dismiss };
}

/**
 * Hard reload onto the new build.
 *
 * The dismissal record is cleared first: once reloaded this tab IS the new
 * version, so a leftover marker would only suppress a legitimate future prompt.
 */
export function reloadToNewVersion(): void {
  try {
    localStorage.removeItem(DISMISSED_KEY);
  } catch {
    /* ignore */
  }
  window.location.reload();
}
