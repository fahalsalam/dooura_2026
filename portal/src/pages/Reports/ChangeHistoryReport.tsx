import { format, isValid, parseISO } from "date-fns";
import { statusLabel } from "@/lib/taskHistory";
import { fetchChangeHistory, fetchPresence, type ChangeHistoryEntry } from "./api";
import { ReportPage } from "./ReportPage";
import { dateText, plural, textColumn } from "./reportParts";

const LIMIT = 500;
const FIELD_LABELS: Record<string, string> = { status: "Status", priority: "Priority", title: "Name", duedate: "Due date", assigneeid: "Assignee" };
const fieldLabel = (field: string) => FIELD_LABELS[field.toLowerCase()] ?? field.charAt(0).toUpperCase() + field.slice(1);

/** Stored values are codes: a status id, a user number, an ISO date. */
function readable(field: string, value: string | null, names: Map<string, string>): string | null {
  const text = value?.trim();
  if (!text) return null;
  switch (field.toLowerCase()) {
    case "status":
      return statusLabel(text);
    case "priority":
      return text.charAt(0).toUpperCase() + text.slice(1);
    case "duedate":
      return isValid(parseISO(text)) ? dateText(text) : text;
    case "assigneeid":
      return text === "0" ? null : names.get(text) ?? `User ${text}`;
    default:
      return text;
  }
}

async function load(scope: Parameters<typeof fetchChangeHistory>[0]): Promise<ChangeHistoryEntry[]> {
  const rows = await fetchChangeHistory(scope);
  const names = new Map<string, string>();
  if (rows.some((row) => row.fieldName.toLowerCase() === "assigneeid")) {
    // Without the names the report still works, with user numbers.
    for (const person of await fetchPresence().catch(() => [])) names.set(String(person.userId), person.userName);
  }
  return rows.map((row) => ({ ...row, oldValue: readable(row.fieldName, row.oldValue, names), newValue: readable(row.fieldName, row.newValue, names) }));
}

export default function ChangeHistoryReport() {
  return (
    <ReportPage<ChangeHistoryEntry>
      id="change-history"
      period="month"
      byProject
      load={load}
      stats={(rows) => {
        const people = new Set(rows.map((row) => row.actorName)).size;
        return [
          { value: rows.length, label: plural(rows.length, "change") },
          { value: people, label: plural(people, "person", "people") },
        ];
      }}
      columns={() => [
        {
          id: "when",
          accessorFn: (row) => new Date(row.occurredAt).getTime(),
          header: "When",
          meta: { className: "whitespace-nowrap pl-4" },
          cell: ({ row }) => format(new Date(row.original.occurredAt), "d MMM, h:mm aaa"),
        },
        textColumn("who", "Employee", (row) => row.actorName, "max-w-0 w-[14%] truncate"),
        textColumn("task", "Task", (row) => row.taskTitle, "max-w-0 w-[24%] truncate"),
        textColumn("field", "Field", (row) => fieldLabel(row.fieldName), "whitespace-nowrap"),
        textColumn("old", "From", (row) => row.oldValue, "max-w-0 w-[16%] truncate text-muted-foreground"),
        textColumn("new", "To", (row) => row.newValue, "max-w-0 w-[16%] truncate"),
      ]}
      rowId={(row) => row.historyId}
      sort={[{ id: "when", desc: true }]}
      minWidth={940}
      empty={{ title: "No fields changed in this period" }}
      note={(rows) => rows.length === LIMIT && `Showing the latest ${LIMIT} changes. Choose a shorter period or one project to see earlier ones.`}
    />
  );
}
