import { describe, expect, it } from "vitest";
import { localDayRangeToUtc, parseUtc } from "../utcDate";

describe("parseUtc", () => {
  it("reads a timestamp without an offset as UTC", () => {
    expect(parseUtc("2026-12-23T00:27:01.99")?.toISOString()).toBe("2026-12-23T00:27:01.990Z");
  });
  it("keeps an explicit offset", () => {
    expect(parseUtc("2026-12-23T00:27:01Z")?.toISOString()).toBe("2026-12-23T00:27:01.000Z");
    expect(parseUtc("2026-12-23T05:57:01+05:30")?.toISOString()).toBe("2026-12-23T00:27:01.000Z");
  });
  it("returns null for missing or invalid values", () => {
    expect(parseUtc(null)).toBeNull();
    expect(parseUtc("nope")).toBeNull();
  });
});

describe("localDayRangeToUtc", () => {
  it("covers both days, ending at the start of the next local day", () => {
    const { from, to } = localDayRangeToUtc("2026-12-22", "2026-12-23");
    expect(new Date(from).getTime()).toBe(new Date(2026, 11, 22).getTime());
    expect(new Date(to).getTime()).toBe(new Date(2026, 11, 24).getTime());
  });
});
