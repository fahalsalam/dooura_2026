import { Calendar, ArrowUp, FileText, FolderKanban, User } from "lucide-react";
import { Task } from "@/types/task";
import { TeamAvatar } from "./TeamAvatar";
import { safeFormatDate } from "../dateFormat";

interface ProjectInfoPanelProps {
  task: Task;
  /** Project id from task details API when available. */
  projectId?: string;
}

export function ProjectInfoPanel({ task, projectId }: ProjectInfoPanelProps) {
  const projectNumber = projectId?.trim() ? projectId : "";
  const description =
    task.description?.trim().length > 0
      ? task.description.length > 160
        ? `${task.description.slice(0, 157)}â€¦`
        : task.description
      : "";
  const reporterName = task.creatorName?.trim() ?? "";
  const teamMembers =
    task.assignee?.name && task.assignee.name !== "Unassigned"
      ? [
          {
            id: task.assignee.id || "assignee",
            name: task.assignee.name,
            avatar: task.assignee.avatar ?? "",
          },
        ]
      : [];
  const priority = task.priority || "medium";
  const deadline = safeFormatDate(task.dueDate, "MMM dd, yyyy") ?? "";
  const createdDate = safeFormatDate(task.createdDate, "MMM dd, yyyy") ?? "";

  const priorityColors: Record<string, string> = {
    low: "text-indigo-600",
    medium: "text-yellow-600",
    high: "text-orange-600",
    urgent: "text-red-600",
  };

  return (
    <div className="p-4 space-y-4">
      <div className="rounded-xl border bg-muted/20 p-4 space-y-4">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Project Details
        </p>

        {projectNumber && (
          <div className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-[11px] text-muted-foreground">Project ID</p>
              <p className="text-sm font-medium text-foreground">{projectNumber}</p>
            </div>
          </div>
        )}

        {description && (
          <div className="flex items-start gap-2">
            <FileText className="h-4 w-4 text-muted-foreground mt-0.5" />
            <div>
              <p className="text-[11px] text-muted-foreground">Description</p>
              <p className="text-sm text-foreground leading-relaxed">{description}</p>
            </div>
          </div>
        )}

        {reporterName && (
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-[11px] text-muted-foreground">Reporter</p>
              <p className="text-sm text-foreground">{reporterName}</p>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-background p-4 space-y-4">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Assignment
        </p>
        {teamMembers.length > 0 ? (
          <div className="flex items-center justify-between">
            <p className="text-sm text-foreground">Assignee</p>
            <div className="flex -space-x-2">
              {teamMembers.map((member) => (
                <TeamAvatar key={member.id} member={member} />
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No assignee</p>
        )}

        <div className="flex items-center justify-between">
          <p className="text-sm text-foreground">Priority</p>
          <div className="flex items-center gap-1.5">
            <ArrowUp className={`h-4 w-4 ${priorityColors[priority] || "text-muted-foreground"}`} />
            <span className="text-sm text-foreground capitalize">{priority}</span>
          </div>
        </div>

        {deadline && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-foreground">Deadline</p>
            <p className="text-sm text-foreground">{deadline}</p>
          </div>
        )}

        {createdDate && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>Created {createdDate}</span>
          </div>
        )}
      </div>
    </div>
  );
}

