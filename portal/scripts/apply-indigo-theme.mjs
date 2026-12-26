import fs from "fs";
import path from "path";

const roots = [
  "src/pages/RunningTasks",
  "src/pages/Reports",
  "src/pages/OrgChart",
  "src/pages/Productivity",
  "src/pages/Activities",
  "src/pages/Settings",
  "src/components/task-details",
  "src/components/Header",
  "src/components/Layout.tsx",
  "src/renderer/features",
];

const pairs = [
  ["#0ea5e9", "#4F46E5"],
  ["#3b82f6", "#4F46E5"],
  ["#0284c7", "#4F46E5"],
  ["#14b8a6", "#059669"],
  ["#0d9488", "#059669"],
  ["text-sky-", "text-indigo-"],
  ["bg-sky-", "bg-indigo-"],
  ["border-sky-", "border-indigo-"],
  ["from-sky-", "from-indigo-"],
  ["to-sky-", "to-indigo-"],
  ["via-sky-", "via-indigo-"],
  ["ring-sky-", "ring-indigo-"],
  ["fill-sky-", "fill-indigo-"],
  ["stroke-sky-", "stroke-indigo-"],
  ["text-teal-", "text-emerald-"],
  ["bg-teal-", "bg-emerald-"],
  ["border-teal-", "border-emerald-"],
  ["from-teal-", "from-emerald-"],
  ["to-teal-", "to-emerald-"],
  ["via-teal-", "via-emerald-"],
  ["ring-teal-", "ring-indigo-"],
  ["bg-blue-500", "bg-indigo-500"],
  ["bg-blue-600", "bg-indigo-600"],
  ["bg-blue-700", "bg-indigo-700"],
  ["text-blue-500", "text-indigo-500"],
  ["text-blue-600", "text-indigo-600"],
  ["text-blue-700", "text-indigo-700"],
  ["border-blue-500", "border-indigo-500"],
  ["border-blue-600", "border-indigo-600"],
  ["border-blue-200", "border-indigo-200"],
  ["border-blue-100", "border-indigo-100"],
  ["bg-blue-50", "bg-indigo-50"],
  ["bg-blue-100", "bg-indigo-100"],
  ["from-blue-", "from-indigo-"],
  ["to-blue-", "to-indigo-"],
  ["via-blue-", "via-indigo-"],
  ["ring-blue-", "ring-indigo-"],
  ["focus:ring-blue-", "focus:ring-indigo-"],
  ["focus-visible:ring-blue-", "focus-visible:ring-indigo-"],
];

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (["node_modules", "dist", ".git"].includes(ent.name)) continue;
      walk(p, acc);
    } else if (/\.(tsx|ts|jsx|js)$/.test(ent.name)) {
      acc.push(p);
    }
  }
  return acc;
}

let files = [];
for (const r of roots) {
  if (!fs.existsSync(r)) {
    console.log("MISSING", r);
    continue;
  }
  const st = fs.statSync(r);
  if (st.isFile()) files.push(r);
  else files = files.concat(walk(r));
}

let updated = 0;
for (const f of files) {
  let c = fs.readFileSync(f, "utf8");
  const o = c;
  for (const [a, b] of pairs) c = c.split(a).join(b);
  if (c !== o) {
    fs.writeFileSync(f, c);
    updated++;
    console.log("U", f);
  }
}
console.log(`DONE updated=${updated} total=${files.length}`);
