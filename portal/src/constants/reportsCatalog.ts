/**
 * Single source of truth for the Reports catalog — consumed by the Reports hub
 * (listing) AND the Roles & Permissions editor (one permission row per report)
 * AND the permission-gating helpers. Add a report here once; it shows everywhere.
 */

export interface ReportDef {
  id: string;
  title: string;
  /** What the report answers, in one line. */
  description: string;
  category: string;
  route: string;
  /** Company admins only: never grantable to another role (the API enforces the same). */
  adminOnly?: boolean;
}

/** Category display order (matches the sidebar list). */
export const CATEGORY_ORDER = [
  "Time and productivity",
  "Attendance",
  "Cost and billing",
  "Projects and tasks",
  "People",
  "Activity and changes",
  "Meetings",
];

export const REPORTS: ReportDef[] = [
  { id: "time-logged", title: "Time logged", description: "Hours tracked on tasks, per employee", category: "Time and productivity", route: "/app/reports/time-logged" },
  { id: "task-activity", title: "Task activity", description: "Active time, apps and screenshots recorded on employee PCs", category: "Time and productivity", route: "/app/reports/task-activity", adminOnly: true },
  { id: "logged-vs-estimated", title: "Logged vs estimated", description: "Which tasks took more time than planned", category: "Time and productivity", route: "/app/reports/logged-vs-estimated" },
  { id: "timesheet", title: "Timesheet", description: "Hours logged per employee, day by day", category: "Time and productivity", route: "/app/reports/timesheet" },
  { id: "utilization", title: "Utilization", description: "How much of the working day is tracked on a task", category: "Time and productivity", route: "/app/reports/utilization" },
  { id: "idle-break", title: "Break share", description: "Break and lunch as a share of the day", category: "Time and productivity", route: "/app/reports/idle-break" },
  { id: "attendance-register", title: "Attendance register", description: "Every check-in and check-out", category: "Attendance", route: "/app/reports/attendance" },
  { id: "work-vs-break", title: "Working vs break", description: "Total working, break and lunch time per employee", category: "Attendance", route: "/app/reports/work-break" },
  { id: "late-short", title: "Late and short days", description: "Late check-ins and days under the standard hours", category: "Attendance", route: "/app/reports/late-short" },
  { id: "presence", title: "Presence", description: "Who is working, online or offline right now", category: "Attendance", route: "/app/reports/presence" },
  { id: "labor-cost", title: "Labor cost", description: "Logged hours multiplied by each hourly rate", category: "Cost and billing", route: "/app/reports/labor-cost" },
  { id: "billable-hours", title: "Billable hours", description: "Logged hours per project and client", category: "Cost and billing", route: "/app/reports/billable-hours" },
  { id: "budget-vs-actual", title: "Budget vs actual", description: "Project budget next to the labor cost so far", category: "Cost and billing", route: "/app/reports/budget-vs-actual" },
  { id: "budget-burn", title: "Budget burn", description: "How much of each budget is spent and what is left", category: "Cost and billing", route: "/app/reports/budget-burn" },
  { id: "project-status", title: "Project status", description: "Status, priority and task progress of every project", category: "Projects and tasks", route: "/app/reports/project-status" },
  { id: "project-progress", title: "Project progress", description: "Completed tasks and hours per project", category: "Projects and tasks", route: "/app/reports/project-progress" },
  { id: "deadline-adherence", title: "Deadline adherence", description: "Completed tasks, on time or late", category: "Projects and tasks", route: "/app/reports/deadline-adherence" },
  { id: "overdue-tasks", title: "Overdue tasks", description: "Open tasks past their due date", category: "Projects and tasks", route: "/app/reports/overdue-tasks" },
  { id: "throughput", title: "Task throughput", description: "Tasks created and completed over time", category: "Projects and tasks", route: "/app/reports/throughput" },
  { id: "workload-balance", title: "Workload balance", description: "Tasks and hours per employee", category: "Projects and tasks", route: "/app/reports/workload" },
  { id: "unassigned-tasks", title: "Unassigned tasks", description: "Tasks nobody is responsible for", category: "Projects and tasks", route: "/app/reports/unassigned-tasks" },
  { id: "individual-scorecard", title: "Individual scorecard", description: "Tasks, hours and actions per employee", category: "People", route: "/app/reports/scorecard" },
  { id: "team-performance", title: "Team performance", description: "Tasks and hours per team", category: "People", route: "/app/reports/team-performance" },
  { id: "activity-ranking", title: "Activity ranking", description: "Who made the most updates to tasks", category: "People", route: "/app/reports/activity-ranking" },
  { id: "org-activity-log", title: "Activity log", description: "Everything that happened on tasks, latest first", category: "Activity and changes", route: "/app/reports/activity-log" },
  { id: "change-history", title: "Change history", description: "Old and new values of every edited field", category: "Activity and changes", route: "/app/reports/change-history" },
  { id: "meetings-summary", title: "Meetings", description: "Meetings with their organizer and participants", category: "Meetings", route: "/app/reports/meetings" },
];

/**
 * Stable permission pageId for one report (used as the key in a role's
 * permission map + the Roles & Permissions editor). Prefixed so it never
 * collides with a module pageId and can be recognised as report-scoped.
 */
export const reportPermId = (id: string): string => `report:${id}`;
