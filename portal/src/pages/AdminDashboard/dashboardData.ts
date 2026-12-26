export const TODAY = new Date();

export interface Project {
  id: string;
  name: string;
  client: string;
  status: "active" | "delayed" | "review" | "on-hold" | "in-progress";
  progress: number;
  budget: number;
  spent: number;
  labourBudget: number;
  labourActual: number;
  team: string;
  dueDate: string;
  startDate: string;
  risk: "low" | "medium" | "high";
  /** Set when row comes from `getProjectPortfolio` (0â€“100 labour burn from API) */
  portfolioLabourBurnPct?: number;
}

export interface DashEmployee {
  id: string;
  name: string;
  role: string;
  dept: string;
  avatar: string;
  utilization: number;
  hoursToday: number;
  hoursWeek: number;
  hoursMonth: number;
  baseCost: number;
  overheadCost: number;
  billableRate: number;
  salary: number;
}

export interface DashTask {
  id: string;
  title: string;
  project: string;
  /** When set (e.g. from API), shown in the task table instead of resolving `project` via mock PROJECTS. */
  projectName?: string;
  assignee: string;
  /** Primary assignee display name when `assignee` is a numeric user id from the API. */
  assigneeName?: string;
  status: "in-progress" | "paused" | "todo" | "review" | "delayed" | "blocked" | "complete";
  priority: "low" | "medium" | "high" | "critical";
  progress: number;
  dueDate: string;
  startDate: string;
  hours: number;
  estimated: number;
  deps: string[];
}

export interface CostCenter {
  id: string;
  name: string;
  budgeted: number;
  actual: number;
}

export const PROJECTS: Project[] = [
  { id: "PRJ-001", name: "Al Wasl Tower â€“ MEP Design", client: "Dubai Properties LLC", status: "active", progress: 72, budget: 450000, spent: 324000, labourBudget: 380000, labourActual: 275000, team: "MEP", dueDate: "2026-06-15", startDate: "2025-09-01", risk: "low" },
  { id: "PRJ-002", name: "Palm Gateway â€“ Structural Analysis", client: "Nakheel PJSC", status: "active", progress: 45, budget: 280000, spent: 189000, labourBudget: 230000, labourActual: 155000, team: "Structural", dueDate: "2026-08-22", startDate: "2025-11-15", risk: "medium" },
  { id: "PRJ-003", name: "DWTC Expansion â€“ Architecture", client: "DWTC Authority", status: "active", progress: 88, budget: 620000, spent: 545600, labourBudget: 490000, labourActual: 462000, team: "Architecture", dueDate: "2026-04-10", startDate: "2025-06-01", risk: "low" },
  { id: "PRJ-004", name: "Sharjah Waterfront â€“ Tender Docs", client: "Sharjah Investment Auth", status: "delayed", progress: 31, budget: 175000, spent: 122500, labourBudget: 140000, labourActual: 105000, team: "Tender", dueDate: "2026-03-30", startDate: "2025-10-01", risk: "high" },
  { id: "PRJ-005", name: "RAK Industrial Zone â€“ MEP+Struct", client: "RAK Free Zone", status: "active", progress: 56, budget: 340000, spent: 190400, labourBudget: 280000, labourActual: 152000, team: "Multi", dueDate: "2026-09-01", startDate: "2025-12-01", risk: "medium" },
  { id: "PRJ-006", name: "Ajman Mall Extension â€“ Full Design", client: "Ajman Retail Group", status: "review", progress: 95, budget: 520000, spent: 494000, labourBudget: 420000, labourActual: 410000, team: "Architecture", dueDate: "2026-03-25", startDate: "2025-04-15", risk: "low" },
  { id: "PRJ-007", name: "Abu Dhabi Metro Station â€“ Civil", client: "AD Transport", status: "active", progress: 18, budget: 890000, spent: 160200, labourBudget: 720000, labourActual: 130000, team: "Structural", dueDate: "2027-01-15", startDate: "2026-01-10", risk: "medium" },
  { id: "PRJ-008", name: "Dubai South Warehouse â€“ Electrical", client: "DP World", status: "on-hold", progress: 62, budget: 210000, spent: 130200, labourBudget: 170000, labourActual: 108000, team: "MEP", dueDate: "2026-07-01", startDate: "2025-08-20", risk: "high" },
];

export const EMPLOYEES: DashEmployee[] = [
  { id: "EMP-001", name: "Ahmad Al-Rashid", role: "Sr. MEP Engineer", dept: "MEP", avatar: "AR", utilization: 92, hoursToday: 6.5, hoursWeek: 34, hoursMonth: 148, baseCost: 55, overheadCost: 20, billableRate: 85, salary: 18000 },
  { id: "EMP-002", name: "Sarah Chen", role: "Structural Lead", dept: "Structural", avatar: "SC", utilization: 88, hoursToday: 7, hoursWeek: 38, hoursMonth: 162, baseCost: 62, overheadCost: 22, billableRate: 95, salary: 22000 },
  { id: "EMP-003", name: "Mohammed Farid", role: "Architect", dept: "Architecture", avatar: "MF", utilization: 76, hoursToday: 5, hoursWeek: 28, hoursMonth: 124, baseCost: 58, overheadCost: 20, billableRate: 90, salary: 20000 },
  { id: "EMP-004", name: "Priya Sharma", role: "MEP Designer", dept: "MEP", avatar: "PS", utilization: 95, hoursToday: 8, hoursWeek: 41, hoursMonth: 176, baseCost: 42, overheadCost: 18, billableRate: 70, salary: 14000 },
  { id: "EMP-005", name: "James Wilson", role: "Tender Specialist", dept: "Tender", avatar: "JW", utilization: 68, hoursToday: 4, hoursWeek: 22, hoursMonth: 96, baseCost: 50, overheadCost: 20, billableRate: 80, salary: 16500 },
  { id: "EMP-006", name: "Fatima Al-Zahra", role: "Project Coordinator", dept: "Architecture", avatar: "FZ", utilization: 84, hoursToday: 6, hoursWeek: 32, hoursMonth: 140, baseCost: 38, overheadCost: 16, billableRate: 65, salary: 12500 },
  { id: "EMP-007", name: "Chen Wei", role: "Electrical Engineer", dept: "MEP", avatar: "CW", utilization: 91, hoursToday: 7.5, hoursWeek: 37, hoursMonth: 158, baseCost: 48, overheadCost: 20, billableRate: 80, salary: 15800 },
  { id: "EMP-008", name: "Raj Patel", role: "Civil Engineer", dept: "Structural", avatar: "RP", utilization: 73, hoursToday: 5.5, hoursWeek: 29, hoursMonth: 128, baseCost: 45, overheadCost: 18, billableRate: 75, salary: 14800 },
  { id: "EMP-009", name: "Lisa Andersen", role: "Sr. Architect", dept: "Architecture", avatar: "LA", utilization: 87, hoursToday: 7, hoursWeek: 35, hoursMonth: 152, baseCost: 65, overheadCost: 24, billableRate: 100, salary: 24000 },
  { id: "EMP-010", name: "Omar Hassan", role: "HVAC Specialist", dept: "MEP", avatar: "OH", utilization: 82, hoursToday: 6, hoursWeek: 31, hoursMonth: 136, baseCost: 46, overheadCost: 18, billableRate: 75, salary: 15000 },
];

export const TASKS: DashTask[] = [
  { id: "TSK-1024", title: "HVAC Load Calculation â€“ Level 3-8", project: "PRJ-001", assignee: "EMP-001", status: "in-progress", priority: "high", progress: 65, dueDate: "2026-03-25", startDate: "2026-03-10", hours: 24, estimated: 32, deps: [] },
  { id: "TSK-1025", title: "Fire Alarm System Design", project: "PRJ-001", assignee: "EMP-007", status: "paused", priority: "medium", progress: 40, dueDate: "2026-04-05", startDate: "2026-03-15", hours: 16, estimated: 40, deps: ["TSK-1024"] },
  { id: "TSK-1026", title: "Foundation Analysis Report", project: "PRJ-002", assignee: "EMP-002", status: "in-progress", priority: "high", progress: 78, dueDate: "2026-03-20", startDate: "2026-03-01", hours: 42, estimated: 56, deps: [] },
  { id: "TSK-1027", title: "Seismic Load Assessment", project: "PRJ-002", assignee: "EMP-008", status: "todo", priority: "high", progress: 0, dueDate: "2026-04-15", startDate: "2026-03-28", hours: 0, estimated: 48, deps: ["TSK-1026"] },
  { id: "TSK-1028", title: "Interior Design â€“ Lobby", project: "PRJ-003", assignee: "EMP-003", status: "review", priority: "medium", progress: 92, dueDate: "2026-03-20", startDate: "2026-02-15", hours: 52, estimated: 56, deps: [] },
  { id: "TSK-1029", title: "BOQ Preparation", project: "PRJ-004", assignee: "EMP-005", status: "delayed", priority: "critical", progress: 25, dueDate: "2026-03-15", startDate: "2026-02-20", hours: 18, estimated: 64, deps: [] },
  { id: "TSK-1030", title: "Electrical SLD â€“ Main Distribution", project: "PRJ-005", assignee: "EMP-007", status: "paused", priority: "medium", progress: 55, dueDate: "2026-04-10", startDate: "2026-03-05", hours: 28, estimated: 48, deps: [] },
  { id: "TSK-1031", title: "Plumbing Layout â€“ Basement", project: "PRJ-001", assignee: "EMP-010", status: "todo", priority: "low", progress: 0, dueDate: "2026-04-20", startDate: "2026-04-01", hours: 0, estimated: 36, deps: ["TSK-1024"] },
  { id: "TSK-1032", title: "Facade Design Finalization", project: "PRJ-006", assignee: "EMP-009", status: "review", priority: "high", progress: 96, dueDate: "2026-03-22", startDate: "2026-02-01", hours: 68, estimated: 72, deps: [] },
  { id: "TSK-1033", title: "Site Coordination Report", project: "PRJ-003", assignee: "EMP-006", status: "complete", priority: "medium", progress: 100, dueDate: "2026-03-18", startDate: "2026-03-10", hours: 12, estimated: 12, deps: [] },
  { id: "TSK-1034", title: "Structural Steel Design â€“ Podium", project: "PRJ-007", assignee: "EMP-002", status: "paused", priority: "high", progress: 15, dueDate: "2026-05-01", startDate: "2026-03-01", hours: 14, estimated: 80, deps: [] },
  { id: "TSK-1035", title: "Tender Document Compilation", project: "PRJ-004", assignee: "EMP-005", status: "blocked", priority: "critical", progress: 10, dueDate: "2026-03-28", startDate: "2026-03-10", hours: 6, estimated: 56, deps: ["TSK-1029"] },
];

export const COST_CENTERS: CostCenter[] = [
  { id: "CC-01", name: "Travel & Transportation", budgeted: 45000, actual: 32100 },
  { id: "CC-02", name: "Printing & Reproduction", budgeted: 18000, actual: 14200 },
  { id: "CC-03", name: "Software Licenses", budgeted: 62000, actual: 58500 },
  { id: "CC-04", name: "Sub-Consultant Fees", budgeted: 120000, actual: 95000 },
  { id: "CC-05", name: "Permits & Approvals", budgeted: 28000, actual: 21800 },
  { id: "CC-06", name: "Equipment Rental", budgeted: 35000, actual: 29400 },
  { id: "CC-07", name: "Office Supplies", budgeted: 12000, actual: 9800 },
  { id: "CC-08", name: "Communication", budgeted: 8000, actual: 6200 },
];

export const NOTIFICATIONS = [
  { id: 1, type: "alert", text: "TSK-1029 BOQ Preparation is 4 days overdue", time: "10 min ago", read: false },
  { id: 2, type: "comment", text: "Sarah Chen commented on Foundation Analysis Report", time: "25 min ago", read: false },
  { id: 3, type: "approval", text: "Facade Design requires your review approval", time: "1 hr ago", read: false },
  { id: 4, type: "update", text: "PRJ-003 progress updated to 88%", time: "2 hrs ago", read: true },
  { id: 5, type: "system", text: "Timesheet reminder: Log hours before 6 PM", time: "3 hrs ago", read: true },
];

export const ACTIVITY_FEED = [
  { user: "Sarah Chen", action: "completed", target: "Foundation Analysis Report", project: "PRJ-002", time: "11:24 AM" },
  { user: "Ahmad Al-Rashid", action: "logged 2.5 hrs on", target: "HVAC Load Calculation", project: "PRJ-001", time: "11:10 AM" },
  { user: "James Wilson", action: "flagged delay on", target: "BOQ Preparation", project: "PRJ-004", time: "10:45 AM" },
  { user: "Mohammed Farid", action: "uploaded file to", target: "Interior Design â€“ Lobby", project: "PRJ-003", time: "10:30 AM" },
  { user: "Priya Sharma", action: "paused work on", target: "Chiller Plant Design", project: "PRJ-001", time: "10:15 AM" },
  { user: "Chen Wei", action: "started work on", target: "Electrical SLD", project: "PRJ-005", time: "9:30 AM" },
];

export const fmtK = (v: number): string =>
  v >= 1000000 ? `${(v / 1000000).toFixed(2)}M` : v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v.toString();

export const fmtDate = (d: string): string =>
  new Date(d).toLocaleDateString("en", { month: "short", day: "numeric" });

export const getDueDateInfo = (dateStr: string) => {
  // Whole calendar days from today, whatever the time of day.
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(new Date(dateStr)) - day(new Date())) / (1000 * 60 * 60 * 24));
  if (diff < 0) return { label: `${Math.abs(diff)}d overdue`, colorClass: "text-red-500", bgClass: "bg-red-50 border-red-200", urgent: true };
  if (diff === 0) return { label: "Due today", colorClass: "text-red-500", bgClass: "bg-red-50 border-red-200", urgent: true };
  if (diff === 1) return { label: "Due tomorrow", colorClass: "text-orange-500", bgClass: "bg-orange-50 border-orange-200", urgent: true };
  if (diff <= 7) return { label: `${diff}d left`, colorClass: "text-yellow-600", bgClass: "bg-yellow-50 border-yellow-200", urgent: false };
  return { label: `${diff}d left`, colorClass: "text-muted-foreground", bgClass: "bg-transparent border-transparent", urgent: false };
};
