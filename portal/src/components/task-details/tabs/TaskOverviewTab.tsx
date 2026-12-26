import { Panel } from "@/components/page/Page";
import { RichText } from "@/components/page/RichText";
import { TaskFiles } from "../TaskFiles";
import { getPlainTextFromHtml } from "../taskDetailsUtils";

export function TaskOverviewTab({ taskId, description, notes }: { taskId: number; description?: string | null; notes?: string | null }) {
  return (
    <div className="flex flex-col gap-4">
      <Panel title="Description">
        <div className="px-[18px] pb-5 pt-1">
          {description && getPlainTextFromHtml(description) ? (
            <RichText html={description} />
          ) : (
            <p className="text-sm text-muted-foreground">No description. Edit the task to add one.</p>
          )}
        </div>
      </Panel>
      {notes?.trim() && (
        <Panel title="Notes">
          <p className="whitespace-pre-wrap break-words px-[18px] pb-5 pt-1 text-sm leading-6">{notes}</p>
        </Panel>
      )}
      <TaskFiles taskId={taskId} />
    </div>
  );
}
