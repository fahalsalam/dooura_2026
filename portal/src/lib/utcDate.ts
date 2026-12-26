/** The agent endpoints return UTC timestamps without an offset; read as-is, Date would treat them as local time. */
export function parseUtc(value?: string | null): Date | null {
  if (!value) return null;
  const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const date = new Date(hasOffset ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Local calendar days [fromDate, toDate] ("yyyy-MM-dd", both included) as UTC instants.
 * `to` is exclusive: the start of the day after toDate.
 */
export function localDayRangeToUtc(fromDate: string, toDate: string): { from: string; to: string } {
  const start = new Date(`${fromDate}T00:00:00`);
  const end = new Date(`${toDate}T00:00:00`);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}
