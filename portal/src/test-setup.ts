/**
 * Vitest setup. The suite runs in the `node` environment (no jsdom dependency),
 * but a few modules under test touch Web Storage directly - tokenService clears
 * localStorage on expiry, for example. Without these stubs those tests fail with
 * "localStorage is not defined", which is unrelated to what they are asserting.
 *
 * Deliberately a real in-memory implementation rather than a no-op mock, so a
 * test that writes then reads still behaves like a browser.
 */
class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, String(v)); }
  removeItem(k: string) { this.map.delete(k); }
  clear() { this.map.clear(); }
}

for (const name of ["localStorage", "sessionStorage"] as const) {
  if (!(name in globalThis)) {
    Object.defineProperty(globalThis, name, {
      value: new MemoryStorage(),
      writable: true,
      configurable: true,
    });
  }
}

// tokenService falls back to window.location.reload() when no logout callback is
// registered. In node there is no window, so provide the minimum surface those
// paths touch. reload() is a no-op: the tests assert the decision, not the
// navigation.
if (!("window" in globalThis)) {
  Object.defineProperty(globalThis, "window", {
    value: {
      location: { reload: () => {}, assign: () => {}, pathname: "/", search: "", href: "http://localhost/" },
      localStorage: globalThis.localStorage,
      sessionStorage: globalThis.sessionStorage,
    },
    writable: true,
    configurable: true,
  });
}
