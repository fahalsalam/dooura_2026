import fs from "fs";

const files = [
  "src/pages/AdminDashboard/components/TeamManagerDashboardView.tsx",
  "src/pages/AdminDashboard/components/AdminSystemDashboardView.tsx",
];

const pairs = [
  [
    "border-indigo-300 bg-indigo-50 text-indigo-800 dark:text-indigo-300 dark:border-indigo-700/50 dark:bg-indigo-950/50 dark:text-indigo-300",
    "border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700/50 dark:bg-indigo-950/50 dark:text-indigo-300",
  ],
  [
    "border-indigo-300 bg-indigo-50 text-indigo-900 dark:text-indigo-200 dark:border-indigo-700/50 dark:bg-indigo-950/50 dark:text-indigo-200",
    "border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-700/50 dark:bg-indigo-950/50 dark:text-indigo-200",
  ],
  [
    "border-dashed border-indigo-200/80 bg-indigo-50/30 text-xs text-indigo-800 dark:text-indigo-300/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80",
    "border-dashed border-indigo-200/80 bg-indigo-50/30 text-xs text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80",
  ],
  [
    "border-dashed border-indigo-200/80 bg-indigo-50/30 px-4 text-center text-xs text-indigo-800 dark:text-indigo-300/70",
    "border-dashed border-indigo-200/80 bg-indigo-50/30 px-4 text-center text-xs text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80",
  ],
  [
    "border-dashed border-indigo-200/80 bg-indigo-50/30 text-xs text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80 dark:border-indigo-800/40 dark:bg-indigo-950/30",
    "border-dashed border-indigo-200/80 bg-indigo-50/30 text-xs text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80",
  ],
  [
    "py-8 text-center text-[13px] text-indigo-800 dark:text-indigo-300/70",
    "py-8 text-center text-[13px] text-indigo-800/70 dark:text-indigo-300/80",
  ],
  [
    "toneClass=\"border-indigo-200/80 bg-indigo-50/30 text-indigo-800 dark:text-indigo-300/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80\"",
    "toneClass=\"border-indigo-200/80 bg-indigo-50/30 text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80\"",
  ],
  [
    "toneClass=\"border-indigo-200/80 bg-indigo-50/30 text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80\"",
    "toneClass=\"border-indigo-200/80 bg-indigo-50/30 text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80\"",
  ],
];

for (const f of files) {
  let c = fs.readFileSync(f, "utf8");
  for (const [a, b] of pairs) c = c.split(a).join(b);
  fs.writeFileSync(f, c);
  console.log("cleaned", f);
}
