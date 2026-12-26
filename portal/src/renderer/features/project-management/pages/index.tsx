import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { differenceInCalendarDays, format } from "date-fns";
import { Pin } from "lucide-react";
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
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, RowLink, useTableDensity } from "@/components/page/DataTable";
import { Dot, Message, Page, PageHeader, errorText } from "@/components/page/Page";
import { PageTabs } from "@/components/page/PageTabs";
import { RowMenu } from "@/components/page/RowMenu";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { PROJECT_STATUSES, PROJECT_STATUS_META } from "@/lib/projectStatus";
import { isClosedStatus } from "@/lib/taskStatus";
import { cn } from "@/lib/utils";
import { useCompanyTasks } from "@/services/companyTasks";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";
import { canViewModule, hasPermission } from "@/utils/permission-utils";
import { useProjectDeleteMutation, useProjectPinMutation, useProjectSummariesQuery } from "../api/hooks";
import type { ProjectStatus, ProjectSummary } from "./types";

type TabKey = "all" | "pinned" | ProjectStatus;

const PRIORITY_RANK = { High: 2, Medium: 1, Low: 0 };

const inTab = (project: ProjectSummary, tab: TabKey) => tab === "all" || (tab === "pinned" ? project.isPinned : project.status === tab);
const isLate = (project: ProjectSummary) =>
  !!project.dueDate &&
  project.status !== "completed" &&
  project.status !== "archived" &&
  differenceInCalendarDays(project.dueDate, new Date()) < 0;

export default function ProjectsPage() {
  const navigate = useNavigate();
  const user = useAppSelector(selectAuthUser);
  const isAdmin = useAppSelector(selectIsAdmin);
  const roleContext = user?.roleContext ?? null;
  const canView = isAdmin || canViewModule("projectmanagement", roleContext);
  const canCreate = isAdmin || hasPermission("projectmanagement", "create", roleContext);
  const canDelete = isAdmin || hasPermission("projectmanagement", "delete", roleContext);

  const density = useTableDensity();
  const query = useProjectSummariesQuery();
  // The project list carries no task numbers; they come from the company task list, which only admins may read.
  const tasksQuery = useCompanyTasks(isAdmin);
  const pin = useProjectPinMutation();
  const remove = useProjectDeleteMutation();
  const [toDelete, setToDelete] = useState<ProjectSummary | null>(null);
  const [params, setFilters] = useUrlFilters();

  const rawTab = params.get("status") as TabKey | null;
  const tab: TabKey = rawTab && (rawTab === "pinned" || PROJECT_STATUSES.includes(rawTab as ProjectStatus)) ? rawTab : "all";
  const search = params.get("q") ?? "";

  const projects = useMemo(() => query.data ?? [], [query.data]);
  const matching = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter(
      (project) =>
        !q ||
        project.name.toLowerCase().includes(q) ||
        project.description.toLowerCase().includes(q) ||
        project.category.toLowerCase().includes(q)
    );
  }, [projects, search]);
  const shown = useMemo(() => matching.filter((project) => inTab(project, tab)), [matching, tab]);

  const openTasks = useMemo(() => {
    if (!tasksQuery.data) return null;
    const counts = new Map<string, { open: number; overdue: number }>();
    for (const task of tasksQuery.data) {
      if (task.projectId == null || isClosedStatus(task.status)) continue;
      const count = counts.get(String(task.projectId)) ?? { open: 0, overdue: 0 };
      count.open += 1;
      if (task.overdue) count.overdue += 1;
      counts.set(String(task.projectId), count);
    }
    return counts;
  }, [tasksQuery.data]);

  // Planning and Archived only take up space when there is something in them.
  const tabs = (["all", "pinned", ...PROJECT_STATUSES] as TabKey[])
    .filter((key) => key === tab || (key !== "planning" && key !== "archived") || projects.some((project) => project.status === key))
    .map((key) => ({
      key,
      label: key === "all" ? "All" : key === "pinned" ? "Pinned" : PROJECT_STATUS_META[key].label,
      count: matching.filter((project) => inTab(project, key)).length,
    }));

  const togglePin = async (project: ProjectSummary) => {
    try {
      await pin.mutateAsync({ projectId: Number(project.id), isPinned: !project.isPinned });
      toast.success(project.isPinned ? "Project unpinned" : "Project pinned");
    } catch (error) {
      toast.error("The pin could not be changed", { description: errorText(error) });
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(Number(toDelete.id));
      toast.success(`${toDelete.name} deleted`);
      setToDelete(null);
    } catch (error) {
      toast.error("The project could not be deleted", { description: errorText(error) });
    }
  };

  const columns = useMemo<ColumnDef<ProjectSummary>[]>(
    () => [
      {
        id: "name",
        accessorFn: (project) => project.name.toLowerCase(),
        header: "Project",
        meta: { className: "max-w-0 w-[34%]" },
        cell: ({ row: { original: project } }) => (
          <span className="flex min-w-0 items-center gap-2">
            <RowLink note={project.category || undefined} onClick={() => navigate(`/app/projects/${project.id}`)}>
              {project.name}
            </RowLink>
            {project.isPinned && <Pin aria-label="Pinned" className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
          </span>
        ),
      },
      {
        id: "status",
        accessorFn: (project) => PROJECT_STATUSES.indexOf(project.status),
        header: "Status",
        cell: ({ row }) => {
          const meta = PROJECT_STATUS_META[row.original.status];
          return (
            <span className="flex items-center gap-2 whitespace-nowrap">
              <Dot className={meta.dot} />
              {meta.label}
            </span>
          );
        },
      },
      {
        id: "progress",
        accessorFn: (project) => project.progress,
        header: "Progress",
        cell: ({ row }) => (
          <span className="flex items-center gap-2.5">
            <span aria-hidden className="h-1.5 w-24 overflow-hidden rounded-full bg-track">
              <span className="block h-full rounded-full bg-brand" style={{ width: `${row.original.progress}%` }} />
            </span>
            <span className="tabular-nums">{row.original.progress}%</span>
          </span>
        ),
      },
      ...(isAdmin
        ? [
            {
              id: "tasks",
              accessorFn: (project) => openTasks?.get(project.id)?.open ?? 0,
              header: "Open tasks",
              meta: { className: "whitespace-nowrap" },
              cell: ({ row }) => {
                if (!openTasks) return "–";
                const count = openTasks.get(row.original.id);
                return (
                  <span className="tabular-nums">
                    {count?.open ?? 0}
                    {!!count?.overdue && <span className="text-destructive">, {count.overdue} overdue</span>}
                  </span>
                );
              },
            } satisfies ColumnDef<ProjectSummary>,
          ]
        : []),
      {
        id: "priority",
        accessorFn: (project) => PRIORITY_RANK[project.priority],
        header: "Priority",
        cell: ({ row }) => row.original.priority,
      },
      {
        id: "due",
        accessorFn: (project) => project.dueDate?.getTime(),
        sortUndefined: "last",
        header: "Due",
        meta: { className: "whitespace-nowrap" },
        cell: ({ row: { original: project } }) =>
          project.dueDate ? (
            <span className={cn(isLate(project) && "text-destructive")}>{format(project.dueDate, "d MMM yyyy")}</span>
          ) : (
            "–"
          ),
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="sr-only">Actions</span>,
        meta: { className: "w-12" },
        cell: ({ row: { original: project } }) => (
          <RowMenu label={project.name}>
            <DropdownMenuItem onSelect={() => navigate(`/app/projects/${project.id}/edit`)}>Edit</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void togglePin(project)}>{project.isPinned ? "Unpin" : "Pin"}</DropdownMenuItem>
            {canDelete && (
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setToDelete(project)}>
                Delete
              </DropdownMenuItem>
            )}
          </RowMenu>
        ),
      },
    ],
    // togglePin only wraps a mutation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAdmin, openTasks, canDelete, navigate]
  );

  const createProject = () => navigate("/app/projects/new");

  if (!canView) {
    return (
      <Page>
        <PageHeader title="Projects" />
        <div className="rounded-lg border bg-card">
          <Message title="You don't have access to projects" description="Ask a company admin to change your role." />
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        title="Projects"
        description="Progress, open work and due dates"
        actions={canCreate && <Button onClick={createProject}>New project</Button>}
      />
      <PageTabs value={tab} onChange={(key) => setFilters({ status: key === "all" ? null : key })} tabs={tabs} />

      <div className="flex min-h-9 flex-wrap items-center gap-2">
        <Input
          type="search"
          aria-label="Filter projects"
          placeholder="Filter by name or category"
          value={search}
          onChange={(event) => setFilters({ q: event.target.value })}
          className="w-full shadow-none sm:w-64"
        />
        <span className="ml-auto text-sm text-muted-foreground">
          {query.data && `${shown.length} ${shown.length === 1 ? "project" : "projects"}`}
        </span>
        <Button variant="outline" className="hidden shadow-none sm:inline-flex" onClick={density.toggle}>{density.label}</Button>
      </div>

      {query.error ? (
        <div className="rounded-lg border bg-card">
          <Message title="Projects could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        </div>
      ) : query.isLoading ? (
        <Skeleton className="h-96 w-full rounded-lg" />
      ) : shown.length === 0 ? (
        <div className="rounded-lg border bg-card">
          {search || tab !== "all" ? (
            <Message title="No projects match these filters" action={{ label: "Clear filters", onClick: () => setFilters({ q: null, status: null }) }} />
          ) : (
            <Message
              title="No projects yet"
              description={canCreate ? "Create one to group tasks and track progress." : "Projects you can see will appear here."}
              action={canCreate ? { label: "New project", onClick: createProject } : undefined}
            />
          )}
        </div>
      ) : (
        <DataTable
          label="Projects"
          columns={columns}
          data={shown}
          getRowId={(project) => project.id}
          initialSorting={[{ id: "status", desc: false }, { id: "due", desc: false }]}
          onRowClick={(project) => navigate(`/app/projects/${project.id}`)}
          compact={density.compact}
          minWidth={900}
        />
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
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
    </Page>
  );
}
