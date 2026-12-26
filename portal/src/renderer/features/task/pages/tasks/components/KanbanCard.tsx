import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";
import { format } from "date-fns";
import { Task } from "@/types/task";

interface KanbanCardProps {
  task: Task;
}

const priorityColors: Record<string, string> = {
  low: "bg-indigo-100 text-indigo-700 hover:bg-indigo-100/80",
  medium: "bg-yellow-100 text-yellow-700 hover:bg-yellow-100/80",
  high: "bg-orange-100 text-orange-700 hover:bg-orange-100/80",
  urgent: "bg-red-100 text-red-700 hover:bg-red-100/80",
};

const categoryColors: Record<string, string> = {
  backend: "bg-indigo-100 text-indigo-700 hover:bg-indigo-100/80",
  frontend: "bg-green-100 text-green-700 hover:bg-green-100/80",
  database: "bg-purple-100 text-purple-700 hover:bg-purple-100/80",
  testing: "bg-pink-100 text-pink-700 hover:bg-pink-100/80",
  "stored-procedures": "bg-muted text-foreground hover:bg-muted/80",
  authentication: "bg-indigo-100 text-indigo-700 hover:bg-indigo-100/80",
  security: "bg-red-100 text-red-700 hover:bg-red-100/80",
  ui: "bg-yellow-100 text-yellow-700 hover:bg-yellow-100/80",
  responsive: "bg-cyan-100 text-cyan-700 hover:bg-cyan-100/80",
  api: "bg-violet-100 text-violet-700 hover:bg-violet-100/80",
  performance: "bg-orange-100 text-orange-700 hover:bg-orange-100/80",
  optimization: "bg-emerald-100 text-emerald-700 hover:bg-emerald-100/80",
};

export const KanbanCard = ({ task }: KanbanCardProps) => {
  const isCompleted = task.status === "done";
  const category = task.tags?.[0] || "General";
  const priority = task.priority || "medium";

  return (
    <div className="bg-card p-4 rounded-xl border shadow-sm hover:shadow-md transition-shadow cursor-grab active:cursor-grabbing space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 flex-1">
          {isCompleted && (
            <div className="mt-0.5 text-green-500 shrink-0">
              <Check className="h-4 w-4" />
            </div>
          )}
          <h3
            className={`font-medium text-[13px] leading-tight ${
              isCompleted ? "text-muted-foreground line-through" : "text-foreground"
            }`}
          >
            {task.title}
          </h3>
        </div>
      </div>

      {/* Description */}
      {task.description && (
        <p className="text-xs text-muted-foreground line-clamp-2">{task.description}</p>
      )}

      {/* Details: Assignee & Timeline */}
      <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground">
        <div className="space-y-1">
          <p className="text-[11px]">Assigned to:</p>
          <div className="flex -space-x-2">
            <Avatar className="h-6 w-6 border-2 border-white">
              <AvatarImage src={task.assignee?.avatar} />
              <AvatarFallback className="text-[8px]">
                {task.assignee?.name?.charAt(0) || "?"}
              </AvatarFallback>
            </Avatar>
          </div>
        </div>
        <div className="space-y-1">
          <p className="text-[11px]">Due Date</p>
          <p className="font-medium text-foreground">
            {task.dueDate ? format(task.dueDate, "MMM d") : "-"}
          </p>
        </div>
      </div>

      {/* Footer: Badges */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge
            variant="secondary"
            className={`font-normal text-xs ${priorityColors[priority] || "bg-muted text-foreground"}`}
          >
            {priority}
          </Badge>
          <Badge
            variant="secondary"
            className={`font-normal text-xs ${categoryColors[category] || "bg-muted text-foreground"}`}
          >
            {category}
          </Badge>
        </div>
      </div>
    </div>
  );
};

