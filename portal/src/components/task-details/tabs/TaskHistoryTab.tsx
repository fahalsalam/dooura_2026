import { Message } from "@/components/page/Page";
import type { TaskHistoryEvent } from "@/services/task-details-service";
import { formatDate } from "../taskDetailsUtils";

const metadataText = (metadata: TaskHistoryEvent["metadata"]) =>
  Object.entries(metadata ?? {})
    .filter(([, value]) => value != null && value !== "" && typeof value !== "object")
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(", ");

export function TaskHistoryTab({ initialHistory }: { initialHistory: TaskHistoryEvent[] }) {
  if (initialHistory.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        <Message title="No history yet" description="Changes to this task will be listed here." />
      </div>
    );
  }
  return (
    <ol className="divide-y rounded-lg border bg-card text-sm">
      {initialHistory.map((event) => {
        const details = metadataText(event.metadata);
        return (
          <li key={event.id} className="flex flex-col gap-0.5 px-[18px] py-3 sm:flex-row sm:gap-4">
            <span className="min-w-0 flex-1">
              <span className="block break-words">{event.description || event.action.replace(/-/g, " ")}</span>
              {details && <span className="block break-words text-muted-foreground">{details}</span>}
            </span>
            <span className="shrink-0 text-muted-foreground sm:text-right">
              <span className="sm:block">{event.user}</span>
              <span className="sm:hidden">, </span>
              <span className="sm:block">{formatDate(event.timestamp)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
