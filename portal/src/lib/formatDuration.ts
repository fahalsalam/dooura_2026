/** 45s, 12m, 3h 05m */
export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "0m";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  return h === 0 ? `${minutes}m` : `${h}h ${String(minutes % 60).padStart(2, "0")}m`;
}
