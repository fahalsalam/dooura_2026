import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  Edit,
  Plus,
  Calendar,
  Paperclip,
  ArrowUp,
  X,
  MessageSquare,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Task } from "@/types/task";
import { format } from "date-fns";
import { AddSubtaskDialog } from "./AddSubtaskDialog";
import { TeamAvatar } from "./TeamAvatar";
import { Textarea } from "@/components/ui/textarea";
import {
  mapTaskCommentItemsToPanel,
  mapTaskCommentItemToPanel,
  type PanelComment,
} from "../mapTaskDetailsComments";
import { taskDetailsApi } from "@/services/task-details-service";
import { apiService } from "@/services/api";
import { toast } from "sonner";
import { useUsers } from "@/contexts/UsersContext";
import { extractMentions } from "@/lib/mentions";
import type { TaskDetailsPanelSubtask as Subtask } from "../mapTaskDetailsSubtasks";
import { safeFormatDate } from "../dateFormat";

interface TaskDetailsPanelProps {
  task: Task;
  /** Comments returned from getTask/{id} (mapped by parent). */
  initialComments?: PanelComment[];
  /** Subtasks from task DetailsJson / API (mapped by parent). */
  initialSubtasks?: Subtask[];
  /** Admins/managers: add/remove subtasks. Employees: read-only list. */
  canManageSubtasks?: boolean;
  /** Required to post comments to the API. */
  projectId?: string;
  /** Notifies parent header/widgets with latest comment count. */
  onCommentsCountChange?: (count: number) => void;
}

// Mock available assignees
const availableAssignees = [
  { id: "1", name: "NAFEESATHUL", avatar: "" },
  { id: "2", name: "John Doe", avatar: "" },
  { id: "3", name: "Jane Smith", avatar: "" },
  { id: "4", name: "Mike Johnson", avatar: "" },
];

export function TaskDetailsPanel({
  task,
  initialComments,
  initialSubtasks,
  canManageSubtasks = true,
  projectId,
  onCommentsCountChange,
}: TaskDetailsPanelProps) {
  const { users, loadUsers } = useUsers();
  useEffect(() => {
    loadUsers();
  }, [loadUsers]);
  const currentUserName = useMemo(
    () => apiService.getUserData()?.userName?.trim() || "You",
    []
  );
  const normalizeAuthor = useCallback(
    (author: string | undefined) => {
      const trimmed = author?.trim();
      const lowered = trimmed?.toLowerCase();
      if (!trimmed || lowered === "user" || lowered === "admin user") {
        return currentUserName;
      }
      return trimmed;
    },
    [currentUserName]
  );
  const normalizePanelComment = useCallback(
    (comment: { id: string; author: string; content: string; createdAt: Date }) => ({
      ...comment,
      author: normalizeAuthor(comment.author),
    }),
    [normalizeAuthor]
  );

  const [subtasks, setSubtasks] = useState<Subtask[]>(() => initialSubtasks ?? []);
  useEffect(() => {
    setSubtasks(initialSubtasks ?? []);
  }, [task.id, initialSubtasks]);
  const [attachments, setAttachments] = useState<
    { id: string; name: string; size: string }[]
  >([]);
  const [comments, setComments] = useState<
    { id: string; author: string; content: string; createdAt: Date }[]
  >(() => (initialComments ?? []).map(normalizePanelComment));
  useEffect(() => {
    setComments((initialComments ?? []).map(normalizePanelComment));
  }, [task.id, initialComments, normalizePanelComment]);
  useEffect(() => {
    onCommentsCountChange?.(comments.length);
  }, [comments.length, onCommentsCountChange]);
  useEffect(() => {
    let cancelled = false;
    const syncCommentsFromApi = async () => {
      const numericTaskId = Number(task.id);
      const numericProjectId = Number(projectId ?? "");
      if (!Number.isFinite(numericTaskId) || numericTaskId <= 0) return;
      if (!Number.isFinite(numericProjectId) || numericProjectId <= 0) return;

      try {
        const apiComments = await taskDetailsApi.getTaskComments(numericTaskId, numericProjectId);
        if (cancelled) return;
        setComments(mapTaskCommentItemsToPanel(apiComments).map(normalizePanelComment));
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to load task comments:", error);
      }
    };

    void syncCommentsFromApi();
    return () => {
      cancelled = true;
    };
  }, [task.id, projectId, normalizePanelComment]);
  const [newComment, setNewComment] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isAddSubtaskOpen, setIsAddSubtaskOpen] = useState(false);

  const priorityColors: Record<string, string> = {
    low: "bg-green-100 text-green-700",
    medium: "bg-yellow-100 text-yellow-700",
    high: "bg-orange-100 text-orange-700",
    urgent: "bg-red-100 text-red-700",
  };

  const statusColors: Record<string, string> = {
    "to-do": "bg-muted text-foreground",
    planned: "bg-slate-100 text-slate-700",
    pending: "bg-muted text-foreground",
    "in-progress": "bg-indigo-100 text-indigo-700",
    review: "bg-purple-100 text-purple-700",
    done: "bg-green-100 text-green-700",
    completed: "bg-green-100 text-green-700",
  };

  const handleAddSubtask = (subtaskData: Omit<Subtask, "id">) => {
    const newSubtask: Subtask = {
      ...subtaskData,
      id: `subtask-${Date.now()}`,
    };
    setSubtasks([...subtasks, newSubtask]);
  };

  const handleDeleteSubtask = (subtaskId: string) => {
    setSubtasks(subtasks.filter((s) => s.id !== subtaskId));
  };

  const handleAttachmentAdd = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next = Array.from(files).map((file) => ({
      id: `att-${Date.now()}-${file.name}`,
      name: file.name,
      size: `${Math.round(file.size / 1024)} KB`,
    }));
    setAttachments((prev) => [...prev, ...next]);
  };

  const handleAddComment = useCallback(async () => {
    const plain = newComment.trim();
    if (!plain || isPostingComment) return;

    const numericTaskId = Number(task.id);
    const numericProjectId = Number(projectId ?? "");
    if (!Number.isFinite(numericTaskId) || numericTaskId <= 0) {
      toast.error("Cannot post comment", { description: "Invalid task id." });
      return;
    }
    if (!Number.isFinite(numericProjectId) || numericProjectId <= 0) {
      toast.error("Cannot post comment", {
        description: "Project context is missing. Open this task from a project board.",
      });
      return;
    }

    const escapeHtml = (s: string) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const contentHtml = `<p>${escapeHtml(plain).replace(/\n/g, "<br/>")}</p>`;

    setIsPostingComment(true);
    const optimisticComment = {
      id: `c-${Date.now()}`,
      author: currentUserName,
      content: plain,
      createdAt: new Date(),
    };
    setComments((prev) => [optimisticComment, ...prev]);
    try {
      const saved = await taskDetailsApi.postTaskComment({
        taskId: numericTaskId,
        projectId: numericProjectId,
        contentHtml,
        contentText: plain,
        mentions: extractMentions(plain, users),
        attachments: [],
      });

      if (saved) {
        const serverMapped = normalizePanelComment(mapTaskCommentItemToPanel(saved));
        const merged = {
          ...serverMapped,
          author: normalizeAuthor(serverMapped.author),
          content: serverMapped.content?.trim() || optimisticComment.content,
        };
        setComments((prev) => [merged, ...prev.filter((c) => c.id !== optimisticComment.id)]);
      }
      setNewComment("");
      toast.success("Comment posted");
    } catch (e) {
      setComments((prev) => prev.filter((comment) => comment.id !== optimisticComment.id));
      console.error("Failed to post task comment:", e);
      toast.error("Failed to post comment", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setIsPostingComment(false);
    }
  }, [
    newComment,
    isPostingComment,
    task.id,
    projectId,
    currentUserName,
    normalizePanelComment,
    normalizeAuthor,
  ]);

  return (
    <div className="p-6 space-y-6">
      {/* Task Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground mb-1">Task ID</p>
          <p className="text-sm font-medium text-foreground">{task.id}</p>
        </div>
        {canManageSubtasks && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="bg-gray-900 text-white hover:bg-gray-800"
              onClick={() => setIsAddSubtaskOpen(true)}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Subtask
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <Edit className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        )}
      </div>

      {/* Task Title */}
      <div>
        <h2 className="text-xl font-semibold text-foreground mb-2">{task.title}</h2>
      </div>

      {/* Task Description */}
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-2">TASK DESCRIPTION</h3>
        <div className="bg-muted rounded-lg p-4">
          <p className="text-sm text-foreground whitespace-pre-wrap">
            {task.description || "No description provided."}
          </p>
        </div>
      </div>

      {/* Subtasks */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-foreground">
            SUBTASKS ({subtasks.length})
          </h3>
        </div>
        <div className="space-y-3">
          {subtasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No subtasks</p>
          ) : (
            subtasks.map((subtask) => (
              <div
                key={subtask.id}
                className="bg-muted rounded-lg p-4 border border-border"
              >
                <div className="flex items-start justify-between mb-3">
                  <h4 className="text-sm font-medium text-foreground">{subtask.title}</h4>
                  <ArrowUp className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-xs text-muted-foreground mb-1">Assigned to:</p>
                      <div className="flex items-center gap-2">
                        <TeamAvatar member={subtask.assignee} className="h-6 w-6" />
                        <span className="text-xs text-foreground">{subtask.assignee.name}</span>
                      </div>
                    </div>
                    {canManageSubtasks && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-red-600"
                        onClick={() => handleDeleteSubtask(subtask.id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={`text-xs ${priorityColors[subtask.priority] || "bg-muted text-foreground"}`}>
                      {subtask.priority}
                    </Badge>
                    <Badge className={`text-xs ${statusColors[subtask.status] || "bg-muted text-foreground"}`}>
                      {subtask.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    <span>
                      Due: {safeFormatDate(subtask.dueDate, "MM/dd/yyyy") ?? "â€”"}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Attachments */}
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-2">
          Attachments ({attachments.length})
        </h3>
        <div className="flex items-center gap-2 mb-3">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            multiple
            onChange={(e) => handleAttachmentAdd(e.target.files)}
          />
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            Add Attachment
          </Button>
        </div>
        {attachments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No attachments</p>
        ) : (
          <div className="space-y-2">
            {attachments.map((attachment) => (
              <div
                key={attachment.id}
                className="flex items-center gap-2 p-2 bg-muted rounded border border-border"
              >
                <Paperclip className="h-4 w-4 text-muted-foreground" />
                <div className="flex-1">
                  <p className="text-sm text-foreground">{attachment.name}</p>
                  <p className="text-xs text-muted-foreground">{attachment.size}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Comments */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">Comments</h3>
        </div>
        {comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No comments yet.</p>
        ) : (
          <div className="space-y-3">
            {comments.map((comment) => (
              <div
                key={comment.id}
                className="p-3 rounded-lg border border-border bg-muted"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-semibold text-foreground">
                    {comment.author}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {format(comment.createdAt, "MMM d, yyyy")}
                  </span>
                </div>
                <p className="text-sm text-foreground whitespace-pre-wrap">
                  {comment.content}
                </p>
              </div>
            ))}
          </div>
        )}
        <div className="space-y-2">
          <Textarea
            placeholder="Add a comment..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            rows={3}
          />
          <Button
            size="sm"
            className="self-end bg-gray-900 text-white hover:bg-gray-800"
            disabled={isPostingComment || !newComment.trim()}
            onClick={() => void handleAddComment()}
          >
            {isPostingComment ? "Postingâ€¦" : "Post Comment"}
          </Button>
        </div>
      </div>

      {canManageSubtasks && (
        <AddSubtaskDialog
          open={isAddSubtaskOpen}
          onOpenChange={setIsAddSubtaskOpen}
          onAddSubtask={handleAddSubtask}
          availableAssignees={availableAssignees}
        />
      )}
    </div>
  );
}

