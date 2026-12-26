import fs from "fs";

const files = [
  "src/pages/AdminDashboard/components/TeamManagerDashboardView.tsx",
  "src/pages/AdminDashboard/components/AdminSystemDashboardView.tsx",
  "src/pages/AdminDashboard/components/ManagementDashboardView.tsx",
  "src/pages/AdminDashboard/components/EmployeeDashboardView.tsx",
  "src/pages/AdminDashboard/components/FinanceDashboardView.tsx",
  "src/pages/AdminDashboard/components/ProjectManagerDashboardView.tsx",
];

const pairs = [
  [
    "border-indigo-200/80 bg-indigo-50/30 text-indigo-800/70",
    "border-indigo-200/80 bg-indigo-50/30 text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80",
  ],
  [
    "border-indigo-200/80 bg-indigo-50/30 text-xs text-indigo-800/70",
    "border-indigo-200/80 bg-indigo-50/30 text-xs text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80",
  ],
  [
    "border-indigo-300 bg-indigo-50 text-indigo-800",
    "border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700/50 dark:bg-indigo-950/50 dark:text-indigo-300",
  ],
  [
    "border-indigo-300 bg-indigo-50 text-indigo-900",
    "border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-700/50 dark:bg-indigo-950/50 dark:text-indigo-200",
  ],
  ["text-slate-800", "text-foreground"],
  ["text-slate-700", "text-foreground"],
  ["text-slate-600", "text-muted-foreground"],
  ["text-slate-500", "text-muted-foreground"],
  ["text-slate-400", "text-muted-foreground"],
  ["border-slate-200", "border-border"],
  ["bg-slate-50/50", "bg-muted/40"],
  ["bg-slate-100", "bg-muted"],
  ["text-slate-400", "text-muted-foreground"],
  [" bg-white ", " bg-card "],
  ["bg-white/", "bg-card/"],
  ['bg-white"', 'bg-card"'],
  ["bg-white p-", "bg-card p-"],
  ["sticky top-0 z-[1] bg-white", "sticky top-0 z-[1] bg-card"],
  ["tr className=\"bg-white/95", "tr className=\"bg-card/95"],
  ["focus-within:bg-white", "focus-within:bg-card"],
  ["via-white to-white", "via-card to-card"],
  ["from-indigo-50/50 via-card to-card", "from-indigo-50/50 via-card to-card dark:from-indigo-950/30"],
  ["from-indigo-50/40 via-card to-card", "from-indigo-50/40 via-card to-card dark:from-indigo-950/30"],
  ["hover:bg-indigo-50/40", "hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30"],
  ["bg-indigo-50/80", "bg-indigo-50/80 dark:bg-indigo-950/40"],
  ["bg-indigo-50/70", "bg-indigo-50/70 dark:bg-indigo-950/40"],
  ["text-indigo-900", "text-indigo-900 dark:text-indigo-200"],
  ["text-indigo-800", "text-indigo-800 dark:text-indigo-300"],
  ["text-indigo-700", "text-indigo-700 dark:text-indigo-300"],
  [
    'toneClass="border-indigo-200/80 bg-indigo-50/30 text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80"',
    'toneClass="border-indigo-200/80 bg-indigo-50/30 text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80"',
  ],
];

for (const f of files) {
  if (!fs.existsSync(f)) {
    console.log("MISSING", f);
    continue;
  }
  let c = fs.readFileSync(f, "utf8");
  const o = c;
  for (const [a, b] of pairs) c = c.split(a).join(b);
  // Fix doubled dark: if any catastrophic replace happened — skip for now
  if (c !== o) {
    fs.writeFileSync(f, c);
    console.log("U", f);
  } else {
    console.log("noop", f);
  }
}
