import { describe, expect, it } from "vitest";
import { bucketsFor, periodRange } from "./reportPeriods";

describe("periodRange", () => {
  const today = new Date(2026, 2, 31); // 31 March: "one month back" has no 31st
  it("includes both ends", () => {
    expect(periodRange("today", today)).toEqual({ fromDate: "2026-03-31", toDate: "2026-03-31" });
    expect(periodRange("7d", today)).toEqual({ fromDate: "2026-03-25", toDate: "2026-03-31" });
    expect(periodRange("year", today)).toEqual({ fromDate: "2026-01-01", toDate: "2026-03-31" });
  });
  it("takes the whole of last month", () => {
    expect(periodRange("last-month", today)).toEqual({ fromDate: "2026-02-01", toDate: "2026-02-28" });
  });
});

describe("bucketsFor", () => {
  it("uses days up to a month, empty days included", () => {
    const buckets = bucketsFor("2026-12-01", "2026-12-31");
    expect(buckets.unit).toBe("day");
    expect(buckets.list).toHaveLength(31);
    expect(buckets.keyOf("2026-12-09T00:00:00")).toBe("2026-12-09");
  });
  it("uses weeks from Monday, and the first may start before the range", () => {
    const buckets = bucketsFor("2026-10-01", "2026-12-23");
    expect(buckets.unit).toBe("week");
    expect(buckets.list[0].key).toBe("2026-09-28");
    expect(buckets.keyOf("2026-12-20")).toBe("2026-12-14");
  });
  it("puts every day of a long range in a listed bucket", () => {
    const buckets = bucketsFor("2025-12-15", "2026-12-23");
    expect(buckets.unit).toBe("month");
    expect(buckets.list[0]).toEqual({ key: "2025-12-01", label: "Dec 25" });
    const keys = buckets.list.map((bucket) => bucket.key);
    expect(keys).toContain(buckets.keyOf("2025-12-15"));
    expect(keys).toContain(buckets.keyOf("2026-12-23"));
  });
});
