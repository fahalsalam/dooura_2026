import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Message, PageHeader, errorText } from "@/components/page/Page";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { normalizeTaskStatus } from "@/lib/taskStatus";
import { useProjectSummariesQuery } from "@/renderer/features/project-management/api/hooks";
import type { ProjectSummary } from "@/renderer/features/project-management/pages/types";
import { TaskDialog } from "@/renderer/features/task/pages/task-form/TaskDialog";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";
import { hasPermission } from "@/utils/permission-utils";
import { BoardSkeleton, ProjectBoard } from "./ProjectBoard";
import { useBoard, type BoardTask } from "./useBoard";

/** Old project board addresses (`…/project/:projectId`) open the same board here. */
export function ProjectBoardRedirect() {
  const { projectId } = useParams<{ projectId: string }>();
  const { state } = useLocation();
  return <Navigate to={`/app/board?project=${projectId}`} state={state} replace />;
}

function summary(project: ProjectSummary, tasks: BoardTask[], isAdmin: boolean) {
  const done = tasks.filter((task) => normalizeTaskStatus(task.rawStatus) === "completed").length;
  const count = `${done} of ${isAdmin ? "" : "your "}${tasks.length} tasks completed`;
  return project.dueDate ? `${count}, project due ${format(project.dueDate, "d MMM yyyy")}` : count;
}

/** One project's tasks by status. */
export default function BoardPage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const user = useAppSelector(selectAuthUser);
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setFilters] = useUrlFilters();
  const projectsQuery = useProjectSummariesQuery();

  const [creating, setCreating] = useState(false);

  const projects = useMemo(() => [...(projectsQuery.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)), [projectsQuery.data]);
  const wantedId = params.get("project");
  const project = wantedId
    ? projects.find((item) => item.id === wantedId)
    : projects.find((item) => item.status === "active") ?? projects[0];
  const board = useBoard(project?.id);

  const canEdit = hasPermission("taskmanagement", "create", user?.roleContext ?? null);

  const wantsCreate = (location.state as { openCreateTask?: boolean } | null)?.openCreateTask;
  useEffect(() => {
    if (!wantsCreate || !project) return;
    if (canEdit) setCreating(true);
    navigate(location.pathname + location.search, { replace: true, state: null });
  }, [wantsCreate, project, canEdit, navigate, location.pathname, location.search]);

  const picker = projects.length > 0 && (
    <Select value={project?.id ?? ""} onValueChange={(id) => setFilters({ project: id, q: null, assignee: null, tag: null })}>
      <SelectTrigger className="col-span-2 shadow-none sm:w-60" aria-label="Project"><SelectValue placeholder="Choose a project" /></SelectTrigger>
      <SelectContent>
        {projects.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 px-4 pt-5 md:px-6">
      <PageHeader
        title="Board"
        description={project && !board.isLoading && !board.error ? summary(project, board.tasks, isAdmin) : "Tasks by status, one project at a time"}
        actions={canEdit && project && <Button onClick={() => setCreating(true)}>New task</Button>}
      />

      {project ? (
        <ProjectBoard project={project} board={board} canEdit={canEdit} picker={picker} />
      ) : projectsQuery.isLoading ? (
        <BoardSkeleton />
      ) : (
        <>
          {picker}
          <div className="rounded-lg border bg-card">
            {projectsQuery.error ? (
              <Message
                title="The board could not be loaded"
                description={errorText(projectsQuery.error)}
                action={{ label: "Try again", onClick: () => void projectsQuery.refetch() }}
              />
            ) : projects.length === 0 ? (
              <Message title="No projects yet" description="Tasks appear here once there is a project." />
            ) : (
              <Message title="This project is not available" description="It may have been deleted. Choose another project above." />
            )}
          </div>
        </>
      )}

      {canEdit && project && (
        <TaskDialog open={creating} onOpenChange={setCreating} project={project} />
      )}
    </div>
  );
}
