import { beforeEach, describe, expect, it } from "vitest";
import { SessionService } from "@/services/sessionService";
import { toOpenSession } from "@/services/workSession";

const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
const row = (entryType: "break" | "lunch" | null, start?: number, end?: number) => ({
  sessionId: 7,
  checkInTime: at(120),
  entryType,
  startTime: start == null ? null : at(start),
  endTime: end == null ? null : at(end),
});
const minutes = (ms: number) => Math.round(ms / 60_000);

describe("taking over the server's session", () => {
  let service: SessionService;
  beforeEach(() => {
    localStorage.clear();
    service = new SessionService();
  });

  it("clears a local session the server does not know", () => {
    service.startSession("1");
    service.adoptServerSession(toOpenSession([]));
    expect(service.getCurrentSession()).toBeNull();
    expect(localStorage.getItem("currentSession")).toBeNull();
  });

  it("counts from the real check-in and leaves breaks out", () => {
    service.adoptServerSession(toOpenSession([row("break", 90, 80), row("lunch", 60, 30)]));
    expect(service.getApiSessionId()).toBe(7);
    expect(service.getCurrentState()).toBe("working");
    expect(minutes(service.getCurrentWorkingTime())).toBe(80);
    expect(minutes(service.getCurrentSession()!.totalLunchTime)).toBe(30);
  });

  it("continues a break that is still open, and check-out ends it", () => {
    service.adoptServerSession(toOpenSession([row("break", 20)]));
    expect(service.getCurrentState()).toBe("break");
    expect(minutes(service.getCurrentBreakTime())).toBe(20);
    const done = service.endSession()!;
    expect(minutes(done.totalWorkingTime)).toBe(100);
    expect(minutes(done.totalBreakTime)).toBe(20);
  });

  it("has no breaks when nobody took one", () => {
    expect(toOpenSession([row(null)])!.breaks).toEqual([]);
  });
});
