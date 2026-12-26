import { describe, expect, it } from "vitest";
import type { ProjectLogEntry } from "../../api/projectManagementApi";
import { runningNow } from "./runningNow";

const now = new Date("2026-12-23T12:00:00Z").getTime();
const log = (eventType: string, minutesAgo: number, actorId = 1, taskId = 10) =>
  ({ eventType, taskId, actorId, occurredAt: new Date(now - minutesAgo * 60000) }) as ProjectLogEntry;

describe("runningNow", () => {
  it("lists a started timer until it is paused or stopped", () => {
    expect(runningNow([log("TimerStart", 30)], now)).toHaveLength(1);
    expect(runningNow([log("TimerPause", 10), log("TimerStart", 30)], now)).toHaveLength(0);
    expect(runningNow([log("TimerStart", 5), log("TimerPause", 10), log("TimerStart", 30)], now)).toHaveLength(1);
  });

  it("follows each person separately", () => {
    expect(runningNow([log("TimerStop", 5, 1), log("TimerStart", 30, 1), log("TimerStart", 20, 2)], now).map((entry) => entry.actorId)).toEqual([2]);
  });

  it("ignores forgotten timers and other events", () => {
    expect(runningNow([log("TimerStart", 25 * 60), log("Created", 1)], now)).toHaveLength(0);
  });
});
