import { describe, expect, it } from "vitest";

import {
  MAX_ATTEMPTS,
  SSO_ATTEMPT_KEY,
  WINDOW_MS,
  canAttemptSsoRedirect,
  clearSsoAttempts,
  nextSsoNavigation,
  recordSsoAttempt,
  sanitizeSsoReturnTo,
  type AttemptStore,
} from "@/lib/ssoRedirectGuard";

/** In-memory stand-in for sessionStorage. */
function makeStore(initial: Record<string, string> = {}): AttemptStore {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

/** A store whose every operation throws — private mode / blocked cookies. */
const throwingStore: AttemptStore = {
  getItem() { throw new Error("blocked"); },
  setItem() { throw new Error("blocked"); },
  removeItem() { throw new Error("blocked"); },
};

const T0 = 1_000_000;

describe("ssoRedirectGuard", () => {
  it("allows the first redirect", () => {
    expect(canAttemptSsoRedirect(makeStore(), T0)).toBe(true);
  });

  it("allows up to MAX_ATTEMPTS, then blocks", () => {
    const store = makeStore();
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      expect(canAttemptSsoRedirect(store, T0 + i)).toBe(true);
      recordSsoAttempt(store, T0 + i);
    }
    expect(canAttemptSsoRedirect(store, T0 + MAX_ATTEMPTS)).toBe(false);
  });

  it("forgets attempts older than the window", () => {
    const store = makeStore();
    for (let i = 0; i < MAX_ATTEMPTS; i++) recordSsoAttempt(store, T0 + i);
    expect(canAttemptSsoRedirect(store, T0 + 1)).toBe(false);

    // A later, unrelated login must not be punished for an old burst.
    expect(canAttemptSsoRedirect(store, T0 + WINDOW_MS + 1)).toBe(true);
  });

  it("clearSsoAttempts resets the budget", () => {
    const store = makeStore();
    for (let i = 0; i < MAX_ATTEMPTS; i++) recordSsoAttempt(store, T0 + i);
    expect(canAttemptSsoRedirect(store, T0)).toBe(false);

    clearSsoAttempts(store);
    expect(canAttemptSsoRedirect(store, T0)).toBe(true);
  });

  it("checking does not consume an attempt", () => {
    const store = makeStore();
    for (let i = 0; i < 50; i++) canAttemptSsoRedirect(store, T0);
    expect(canAttemptSsoRedirect(store, T0)).toBe(true);
  });

  describe("nextSsoNavigation", () => {
    it("returns the SSO start URL while under the limit", () => {
      const store = makeStore();
      expect(nextSsoNavigation(store, T0, "/app")).toBe(
        "/bff/auth/oauth-start?return_to=%2Fapp",
      );
    });

    it("percent-encodes the return path, including query strings", () => {
      const store = makeStore();
      expect(nextSsoNavigation(store, T0, "/app/projects?id=7&tab=files")).toBe(
        "/bff/auth/oauth-start?return_to=%2Fapp%2Fprojects%3Fid%3D7%26tab%3Dfiles",
      );
    });

    it("breaks the loop once the burst limit is reached", () => {
      const store = makeStore();
      for (let i = 0; i < MAX_ATTEMPTS; i++) {
        expect(nextSsoNavigation(store, T0 + i, "/app")).toContain("oauth-start");
      }
      // This is the whole point: it must stop, and it must carry sso_error so the
      // login page does not immediately auto-redirect again.
      const blocked = nextSsoNavigation(store, T0 + MAX_ATTEMPTS, "/app");
      expect(blocked).toBe("/login?sso_error=login_loop");
      expect(blocked).toContain("sso_error");
    });

    it("stays blocked on every subsequent call inside the window", () => {
      const store = makeStore();
      for (let i = 0; i < MAX_ATTEMPTS + 20; i++) nextSsoNavigation(store, T0 + i, "/app");
      for (let i = 0; i < 5; i++) {
        expect(nextSsoNavigation(store, T0 + 100 + i, "/app")).toBe(
          "/login?sso_error=login_loop",
        );
      }
    });

    it("recovers after the window passes", () => {
      const store = makeStore();
      for (let i = 0; i < MAX_ATTEMPTS + 5; i++) nextSsoNavigation(store, T0 + i, "/app");
      expect(nextSsoNavigation(store, T0, "/app")).toBe("/login?sso_error=login_loop");
      expect(nextSsoNavigation(store, T0 + WINDOW_MS + 1, "/app")).toContain("oauth-start");
    });

    it("simulated loop: 200 rapid attempts produce at most MAX_ATTEMPTS redirects", () => {
      const store = makeStore();
      let redirects = 0;
      for (let i = 0; i < 200; i++) {
        // ~5ms apart, the cadence seen in the real browser trace
        if (nextSsoNavigation(store, T0 + i * 5, "/app").includes("oauth-start")) redirects++;
      }
      expect(redirects).toBe(MAX_ATTEMPTS);
    });
  });

  describe("hostile storage", () => {
    it("does not throw when storage is unavailable", () => {
      expect(() => canAttemptSsoRedirect(throwingStore, T0)).not.toThrow();
      expect(() => recordSsoAttempt(throwingStore, T0)).not.toThrow();
      expect(() => clearSsoAttempts(throwingStore)).not.toThrow();
      expect(() => nextSsoNavigation(throwingStore, T0, "/app")).not.toThrow();
    });

    it("still allows sign-in when storage is unavailable", () => {
      // Failing open matters: a browser that blocks storage must still be able
      // to log in. It loses loop protection, not access.
      expect(nextSsoNavigation(throwingStore, T0, "/app")).toContain("oauth-start");
    });

    it.each([
      ["not JSON", "}{"],
      ["not an array", '{"a":1}'],
      ["array of junk", '["x",null,true]'],
      ["empty string", ""],
    ])("tolerates corrupt stored value: %s", (_label, value) => {
      const store = makeStore({ [SSO_ATTEMPT_KEY]: value });
      expect(canAttemptSsoRedirect(store, T0)).toBe(true);
      expect(nextSsoNavigation(store, T0, "/app")).toContain("oauth-start");
    });

    it("ignores non-finite timestamps mixed into the array", () => {
      const store = makeStore({ [SSO_ATTEMPT_KEY]: JSON.stringify([T0, "nope", NaN, T0 + 1]) });
      // Two valid entries survive, so one more attempt is still allowed at MAX 3.
      expect(canAttemptSsoRedirect(store, T0 + 2)).toBe(true);
    });

    it("never nests /auth/callback?code= into return_to", () => {
      const store = makeStore();
      const url = nextSsoNavigation(
        store,
        T0,
        "/auth/callback?code=abc&state=xyz",
      );
      expect(url).toBe("/bff/auth/oauth-start?return_to=%2Fapp");
      expect(url).not.toContain("code");
    });
  });

  describe("sanitizeSsoReturnTo", () => {
    it.each([
      ["/app", "/app"],
      ["/app/projects?id=7", "/app/projects?id=7"],
      ["/auth/callback?code=x&state=y", "/app"],
      ["/login?sso_error=x", "/app"],
      ["/bff/auth/oauth-start", "/app"],
      ["/", "/app"],
      ["", "/app"],
    ])("maps %s → %s", (input, expected) => {
      expect(sanitizeSsoReturnTo(input)).toBe(expected);
    });
  });
});
