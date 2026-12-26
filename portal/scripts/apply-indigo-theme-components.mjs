import fs from "fs";
import path from "path";

const roots = [
  "src/components",
  "src/presentation",
  "src/pages/CheckInOutPage",
  "src/pages/Timer.tsx",
  "src/services/toast-service.ts",
];

const pairs = [
  ["#0ea5e9", "#4F46E5"],
  ["#3b82f6", "#4F46E5"],
  ["text-blue-600", "text-indigo-600"],
  ["text-blue-800", "text-indigo-800"],
  ["bg-blue-500", "bg-indigo-500"],
  ["bg-blue-600", "bg-indigo-600"],
  ["hover:bg-blue-500", "hover:bg-indigo-500"],
  ["bg-blue-50", "bg-indigo-50"],
  ["bg-blue-100", "bg-indigo-100"],
  ["focus:ring-blue-500", "focus:ring-indigo-500"],
  ["shadow-blue-600", "shadow-indigo-600"],
  ["text-sky-", "text-indigo-"],
  ["bg-sky-", "bg-indigo-"],
  ["border-sky-", "border-indigo-"],
];

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (["node_modules", "dist", ".git", "ui"].includes(ent.name)) continue;
      walk(p, acc);
    } else if (/\.(tsx|ts)$/.test(ent.name)) acc.push(p);
  }
  return acc;
}

let files = [];
for (const r of roots) {
  if (!fs.existsSync(r)) continue;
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
