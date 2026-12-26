import { describe, expect, it } from "vitest";
import { sessionStatus } from "./sessionStatus";

describe("sessionStatus", () => {
  const now = Date.UTC(2026, 11, 23, 12);
  it("tells a running session from one that was never checked out", () => {
    expect(sessionStatus({ status: "active", checkInTime: "2026-12-23T04:00:00" }, now).key).toBe("open");
    expect(sessionStatus({ status: "active", checkInTime: "2026-12-22T04:00:00" }, now).key).toBe("forgotten");
  });
  it("does not flag old sessions that ended", () => {
    expect(sessionStatus({ status: "completed", checkInTime: "2026-12-01T04:00:00" }, now).key).toBe("ended");
  });
});
