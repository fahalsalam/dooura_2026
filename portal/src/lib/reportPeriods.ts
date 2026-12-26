import { addDays, addMonths, addWeeks, differenceInCalendarDays, endOfMonth, format, parseISO, startOfMonth, startOfWeek, startOfYear, subDays, subMonths } from "date-fns";

const DAY = "yyyy-MM-dd";

export const REPORT_PERIODS = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "year", label: "This year" },
] as const;

export type ReportPeriod = (typeof REPORT_PERIODS)[number]["key"];

/** First and last day of a named period, both included, as "yyyy-MM-dd". */
export function periodRange(period: ReportPeriod, today = new Date()): { fromDate: string; toDate: string } {
  const range = (from: Date, to = today) => ({ fromDate: format(from, DAY), toDate: format(to, DAY) });
  switch (period) {
    case "today":
      return range(today);
    case "7d":
      return range(subDays(today, 6));
    case "30d":
      return range(subDays(today, 29));
    case "month":
      return range(startOfMonth(today));
    case "last-month": {
      const last = subMonths(today, 1);
      return range(startOfMonth(last), endOfMonth(last));
    }
    case "year":
      return range(startOfYear(today));
  }
}

export interface Buckets {
  unit: "day" | "week" | "month";
  list: Array<{ key: string; label: string }>;
  /** The bucket that a day ("yyyy-MM-dd…") falls in. */
  keyOf: (day: string) => string;
}

/** Splits a range into days, weeks (from Monday) or months, so a chart or grid never gets more than about 30 columns. */
export function bucketsFor(fromDate: string, toDate: string): Buckets {
  const from = parseISO(fromDate);
  const to = parseISO(toDate);
  const days = differenceInCalendarDays(to, from) + 1;
  const unit = days <= 31 ? "day" : days <= 182 ? "week" : "month";
  const start = (date: Date) => (unit === "day" ? date : unit === "week" ? startOfWeek(date, { weekStartsOn: 1 }) : startOfMonth(date));
  const step = (date: Date) => (unit === "day" ? addDays(date, 1) : unit === "week" ? addWeeks(date, 1) : addMonths(date, 1));
  const labelFormat = unit === "month" ? (from.getFullYear() === to.getFullYear() ? "MMM" : "MMM yy") : "d MMM";

  const list: Buckets["list"] = [];
  for (let date = start(from); date <= to; date = step(date)) list.push({ key: format(date, DAY), label: format(date, labelFormat) });
  return { unit, list, keyOf: (day) => format(start(parseISO(day.slice(0, 10))), DAY) };
}
