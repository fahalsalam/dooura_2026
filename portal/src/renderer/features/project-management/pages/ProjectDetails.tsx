import { useState } from "react";
import { Outlet, useLocation, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { differenceInCalendarDays, format } from "date-fns";
import { MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Message, PageHeader, errorText } from "@/components/page/Page";
import { PageTabs } from "@/components/page/PageTabs";
import { cn } from "@/lib/utils";
import { normalizeTaskStatus } from "@/lib/taskStatus";
import { useBoard, type Board } from "@/pages/Board/useBoard";
import { TaskDialog } from "@/renderer/features/task/pages/task-form/TaskDialog";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";
import { canViewModule, hasPermission } from "@/utils/permission-utils";
import { useProjectDeleteMutation, useProjectDetailsQuery, useProjectPinMutation } from "../api/hooks";
import type { ProjectSummary } from "./types";

export interface ProjectContext {
  project: ProjectSummary;
  /** Every task of the project, and its lists. */
  board: Board;
  isAdmin: boolean;
  /** May change the project: its people and board lists. */
  canEditProject: boolean;
  canEditTasks: boolean;
  openTask: (taskId: string | number) => void;
}

export const useProject = () => useOutletContext<ProjectContext>();

/** The addresses are older than the labels; links to them exist. */
const TABS = [
  { key: "overview", label: "Overview" },
  { key: "list", label: "Tasks" },
  { key: "kanban", label: "Board" },
  { key: "timeline", label: "Timeline" },
  { key: "files", label: "Files" },
  { key: "collaborators", label: "People" },
  { key: "logs", label: "Activity" },
] as const;

function summary(project: ProjectSummary, board: Board) {
  const parts: string[] = [];
  if (!board.isLoading && !board.error) {
    const done = board.tasks.filter((task) => normalizeTaskStatus(task.rawStatus) === "completed").length;
    parts.push(board.tasks.length ? `${done} of ${board.tasks.length} tasks completed` : "No tasks yet");
  }
  if (project.dueDate) {
    const days = differenceInCalendarDays(project.dueDate, new Date());
    const open = project.status !== "completed" && project.status !== "archived";
    const left = !open ? "" : days < 0 ? `, ${-days} ${days === -1 ? "day" : "days"} overdue` : days === 0 ? ", today" : `, ${days} ${days === 1 ? "day" : "days"} left`;
    parts.push(`due ${format(project.dueDate, "d MMM yyyy")}${left}`);
  }
  return parts.join(", ") || "No due date";
}

function Notice({ title, description, action }: { title: string; description?: string; action: { label: string; onClick: () => void } }) {
  return (
    <div className="p-4 md:p-6">
      <div className="rounded-lg border bg-card"><Message title={title} description={description} action={action} /></div>
    </div>
  );
}

export default function ProjectDetails() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const isAdmin = useAppSelector(selectIsAdmin);
  const roleContext = useAppSelector(selectAuthUser)?.roleContext ?? null;
  const canView = isAdmin || canViewModule("projectmanagement", roleContext);
  const query = useProjectDetailsQuery(canView ? projectId : undefined);

  if (!canView) {
    return (
      <Notice
        title="You don't have access to projects"
        description="Ask a company admin to change your role."
        action={{ label: "Go to dashboard", onClick: () => navigate("/app/dashboard") }}
      />
    );
  }
  if (query.isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4 md:p-6" aria-label="Loading project">
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    );
  }
  if (query.error) {
    return <Notice title="The project could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />;
  }
  if (!query.data) {
    return (
      <Notice
        title="This project is not available"
        description="It may have been deleted."
        action={{ label: "See all projects", onClick: () => navigate("/app/projects") }}
      />
    );
  }
  return <ProjectPage key={query.data.id} project={query.data} isAdmin={isAdmin} />;
}

function ProjectPage({ project, isAdmin }: { project: ProjectSummary; isAdmin: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const board = useBoard(project.id, true);
  const pin = useProjectPinMutation();
  const remove = useProjectDeleteMutation();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const canEditProject = hasPermission("projectmanagement", "edit");
  const canDelete = hasPermission("projectmanagement", "delete");
  const canEditTasks = hasPermission("taskmanagement", "create");

  const tab = TABS.find(({ key }) => location.pathname.split("/")[4] === key)?.key ?? "overview";
  const fillsHeight = tab === "kanban";

  const togglePin = async () => {
    try {
      await pin.mutateAsync({ projectId: Number(project.id), isPinned: !project.isPinned });
      await board.refresh();
      toast.success(project.isPinned ? "Project unpinned" : "Project pinned");
    } catch (error) {
      toast.error("The pin could not be changed", { description: errorText(error) });
    }
  };

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(Number(project.id));
      toast.success(`${project.name} deleted`);
      navigate("/app/projects", { replace: true });
    } catch (error) {
      toast.error("The project could not be deleted", { description: errorText(error) });
    }
  };

  const context: ProjectContext = {
    project,
    board,
    isAdmin,
    canEditProject,
    canEditTasks,
    openTask: (taskId) =>
      navigate(`${isAdmin ? "/app/task-management" : "/app/tasks"}/${taskId}`, {
        state: { projectId: project.id, from: location.pathname + location.search },
      }),
  };

  return (
    <div className={cn("flex w-full flex-col gap-4 px-4 pt-5 md:px-6", fillsHeight ? "h-full min-h-0" : "max-w-[1520px] pb-8")}>
      <div>
        <Button variant="link" className="h-auto p-0 text-sm font-normal text-muted-foreground" onClick={() => navigate("/app/projects")}>
          Projects
        </Button>
        <PageHeader
          title={project.name}
          description={summary(project, board)}
          actions={
            <>
              {canEditProject && <Button variant="outline" onClick={() => navigate(`/app/projects/${project.id}/edit`)}>Edit project</Button>}
              {canEditTasks && <Button onClick={() => setCreating(true)}>New task</Button>}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => void togglePin()}>{project.isPinned ? "Unpin project" : "Pin project"}</DropdownMenuItem>
                  {canDelete && (
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleting(true)}>
                      Delete project
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
        />
      </div>

      <PageTabs value={tab} onChange={(key) => navigate(`/app/projects/${project.id}/${key}`)} tabs={[...TABS]} />

      <Outlet context={context} />

      {canEditTasks && (
        <TaskDialog open={creating} onOpenChange={setCreating} project={project} />
      )}

      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {project.name}?</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isLoading}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={remove.isLoading} onClick={() => void confirmDelete()}>
              {remove.isLoading ? "Deleting…" : "Delete project"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
