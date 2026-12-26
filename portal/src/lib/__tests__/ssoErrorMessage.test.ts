import { describe, expect, it } from "vitest";

import { ssoErrorMessage } from "@/lib/ssoErrorMessage";

describe("ssoErrorMessage", () => {
  it("returns an empty string when there is no error", () => {
    expect(ssoErrorMessage(null)).toBe("");
    expect(ssoErrorMessage(undefined)).toBe("");
    expect(ssoErrorMessage("")).toBe("");
  });

  it.each([
    "login_loop",
    "temporarily_unavailable",
    "no_access",
    "no_email",
    "session_expired",
  ])("gives a human message for %s", (code) => {
    const msg = ssoErrorMessage(code);
    expect(msg).not.toBe(code);          // never render the bare token
    expect(msg.length).toBeGreaterThan(20);
    expect(msg).toMatch(/[.!]$/);        // a real sentence
  });

  it("decodes percent-encoded codes", () => {
    expect(ssoErrorMessage("temporarily%5Funavailable")).toBe(
      ssoErrorMessage("temporarily_unavailable"),
    );
  });

  it("keeps an unknown code visible for reporting", () => {
    const msg = ssoErrorMessage("some_new_code");
    expect(msg).toContain("some_new_code");
    expect(msg).toContain("try again");
  });

  it("does not throw on malformed percent-encoding", () => {
    expect(() => ssoErrorMessage("%E0%A4%A")).not.toThrow();
    expect(ssoErrorMessage("%E0%A4%A")).toContain("%E0%A4%A");
  });
});
