import type { Employee } from "./types";

export const EMPLOYEE_STATUS_META: Record<Employee["status"], { label: string; dot: string }> = {
  active: { label: "Active", dot: "bg-success" },
  "on-leave": { label: "On leave", dot: "bg-warning" },
  inactive: { label: "Inactive", dot: "bg-neutral-mark" },
};
