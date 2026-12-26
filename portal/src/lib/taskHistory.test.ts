import { describe, expect, it } from "vitest";
import { describeHistory, parseHistoryTime } from "./taskHistory";

describe("task history", () => {
  it("names the statuses the way the rest of the portal does", () => {
    expect(describeHistory({ EventType: "Moved", Summary: "Status changed from on-review to completed" })).toBe(
      "Status changed from In review to Completed"
    );
  });

  it("says what a timer entry was, with its note", () => {
    expect(describeHistory({ EventType: "TimerStart", Title: "Timer started", Summary: "Checking replies" })).toBe(
      "Timer started: Checking replies"
    );
    expect(describeHistory({ EventType: "Comment", Title: "Comment added", Summary: "Sent" })).toBe("Comment added: Sent");
    expect(describeHistory({ EventType: "TimerStop", Title: "Timer stopped", Summary: null })).toBe("Timer stopped");
  });

  it("does not repeat a summary that is the title, and names meetings", () => {
    expect(describeHistory({ EventType: "TimerStart", Title: "Timer started", Summary: "Timer started" })).toBe("Timer started");
    expect(describeHistory({ EventType: "MeetingCreated", Title: "Meeting scheduled", Summary: "Kickoff" })).toBe("Meeting scheduled: Kickoff");
  });

  it("names a list the project added itself", () => {
    expect(describeHistory({ EventType: "Moved", Summary: "Status changed from to-do to client-check" })).toBe(
      "Status changed from To do to Client check"
    );
  });

  it("reads timer times as UTC and other times as local", () => {
    const OccurredAt = "2026-12-23T01:47:36.477";
    expect(parseHistoryTime({ EventType: "TimerStart", OccurredAt }).toISOString()).toBe("2026-12-23T01:47:36.477Z");
    expect(parseHistoryTime({ EventType: "Moved", OccurredAt }).getHours()).toBe(1);
  });
});
