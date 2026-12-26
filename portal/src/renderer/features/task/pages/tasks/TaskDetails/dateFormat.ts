import { format } from "date-fns";

/** Normalize API / kanban task shapes (Date, ISO string, or { start, end }) for date-fns. */
export function toValidDate(value: unknown): Date | null {
  if (value == null) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === "object") {
    const o = value as { start?: unknown; end?: unknown };
    const candidate = o.end ?? o.start;
    return toValidDate(candidate);
  }
  return null;
}

export function safeFormatDate(value: unknown, dateFormat: string): string | null {
  const d = toValidDate(value);
  if (!d) return null;
  try {
    return format(d, dateFormat);
  } catch {
    return null;
  }
}
