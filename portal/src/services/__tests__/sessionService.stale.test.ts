import { beforeEach, describe, expect, it } from "vitest";

import { SessionService } from "@/services/sessionService";

function storedSession(checkInTime: Date, checkOutTime?: Date) {
  return JSON.stringify({
    id: "s1",
    employeeId: "7",
    checkInTime: checkInTime.toISOString(),
    checkOutTime: checkOutTime ? checkOutTime.toISOString() : undefined,
    breaks: [],
    lunches: [],
    isActive: true,
    totalBreakTime: 0,
    totalLunchTime: 0,
  });
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

describe("SessionService — stale session handling", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("discards a check-in from a previous day", () => {
    // Six days open is what produced "140h 47m" of working time against an
    // 8-hour daily goal on the employee dashboard.
    localStorage.setItem("currentSession", storedSession(daysAgo(6)));
    localStorage.setItem("apiSessionId", "37");

    const service = new SessionService();

    expect(service.getCurrentSession()).toBeNull();
    expect(service.getCurrentWorkingTime()).toBe(0);
    expect(localStorage.getItem("currentSession")).toBeNull();
    // The server row is closed on the next check-in, so the id must not linger.
    expect(localStorage.getItem("apiSessionId")).toBeNull();
  });

  it("restores a session that started today", () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    localStorage.setItem("currentSession", storedSession(twoHoursAgo));

    const service = new SessionService();
    const restored = service.getCurrentSession();

    expect(restored).not.toBeNull();
    expect(restored?.checkInTime.getTime()).toBe(twoHoursAgo.getTime());
  });

  it("keeps an already checked-out session rather than treating it as abandoned", () => {
    // Only OPEN sessions are stale; a completed one carries its own end time and
    // no longer accumulates, so it must survive the load untouched.
    localStorage.setItem(
      "currentSession",
      storedSession(daysAgo(3), new Date(daysAgo(3).getTime() + 3600_000))
    );

    const service = new SessionService();

    expect(service.getCurrentSession()).not.toBeNull();
  });

  it("discards an unparseable check-in time", () => {
    localStorage.setItem(
      "currentSession",
      JSON.stringify({ id: "s1", checkInTime: "not-a-date", breaks: [], lunches: [], isActive: true })
    );

    const service = new SessionService();

    expect(service.getCurrentSession()).toBeNull();
  });
});
