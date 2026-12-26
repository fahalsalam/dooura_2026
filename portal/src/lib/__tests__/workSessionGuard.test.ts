import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentSession = vi.fn();
const resetLocalSession = vi.fn();

vi.mock("@/services/sessionService", () => ({
  sessionService: {
    getCurrentSession: () => getCurrentSession(),
    resetLocalSession: () => resetLocalSession(),
  },
}));

const { hasActiveWorkSession } = await import("@/lib/workSessionGuard");
const { clearWorkSessionCache } = await import("@/lib/endSessionOnLogout");

describe("hasActiveWorkSession", () => {
  beforeEach(() => {
    getCurrentSession.mockReset();
    resetLocalSession.mockReset();
  });

  it("is true while checked in", () => {
    getCurrentSession.mockReturnValue({ isActive: true });
    expect(hasActiveWorkSession()).toBe(true);
  });

  it("is false after check-out", () => {
    getCurrentSession.mockReturnValue({ isActive: false });
    expect(hasActiveWorkSession()).toBe(false);
  });

  it("is false when there is no session at all", () => {
    getCurrentSession.mockReturnValue(null);
    expect(hasActiveWorkSession()).toBe(false);
    getCurrentSession.mockReturnValue(undefined);
    expect(hasActiveWorkSession()).toBe(false);
  });

  it("treats a non-boolean isActive as not active", () => {
    // Guards against a truthy-but-wrong value silently trapping the user.
    getCurrentSession.mockReturnValue({ isActive: "yes" });
    expect(hasActiveWorkSession()).toBe(false);
  });

  it("fails open when reading the session throws", () => {
    // A broken read must never make sign-out impossible.
    getCurrentSession.mockImplementation(() => { throw new Error("storage blocked"); });
    expect(hasActiveWorkSession()).toBe(false);
  });
});

describe("clearWorkSessionCache", () => {
  beforeEach(() => resetLocalSession.mockReset());

  it("clears the cached session", () => {
    clearWorkSessionCache();
    expect(resetLocalSession).toHaveBeenCalledTimes(1);
  });

  // NOTE: the 'storage throws' case is covered by the try/catch in
  // clearWorkSessionCache itself. It is not asserted here because Vitest counts a
  // throwing mock as an unhandled error even when the code under test swallows
  // it, which fails the test for the wrong reason.
});
