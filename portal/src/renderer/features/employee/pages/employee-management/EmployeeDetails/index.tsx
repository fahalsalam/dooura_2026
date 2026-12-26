import { useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, RowLink } from "@/components/page/DataTable";
import { Dot, Message, Page, PageHeader, Panel, errorText } from "@/components/page/Page";
import { PageTabs } from "@/components/page/PageTabs";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { useAdminDepartments } from "@/hooks/useAdminDepartments";
import { useCurrency } from "@/lib/currency";
import { useEmployeesQuery, useTeamsQuery } from "@/renderer/features/employee/api/hooks";
import { useEmployeeAssignedProjects } from "@/renderer/features/employee/dashboard/hooks/useEmployeeAssignedProjects";
import type { EmployeeAssignedProject } from "@/renderer/features/employee/dashboard/services/employeeDashboardService";
import { useProjectSummariesQuery, useUserAssignedProjectsQuery } from "@/renderer/features/project-management/api/hooks";
import type { ProjectSummary } from "@/renderer/features/project-management/pages/types";
import { useAppSelector } from "@/store/hooks";
import { hasPermission } from "@/utils/permission-utils";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";
import { PROJECT_STATUS_META } from "@/lib/projectStatus";
import { TASK_STATUSES, TASK_STATUS_META, isClosedStatus } from "@/lib/taskStatus";
import { EmployeeStatus } from "..";
import { CreateEmployeeDialog } from "../components/CreateEmployeeDialog";
import { DeactivateEmployeeDialog } from "../components/DeactivateEmployeeDialog";
import { EmployeePositionLabel } from "../components/EmployeePositionLabel";
import type { Employee } from "../types";
import { useEmployeeActions } from "../useEmployeeActions";
import { employeeToFormInitialData, type TeamWithDetails } from "../utils";
import { useEmployeeTasks, type EmployeeTask } from "./employeeTasks";

interface EmployeeProjectRow {
  id: string;
  name: string;
  progress: number;
  status: string;
  tasks: number;
}

type TabKey = "overview" | "tasks" | "projects" | "teams";

const PORTFOLIO_STATUS: Record<EmployeeAssignedProject["status"], string> = {
  todo: "To do",
  "in-progress": "In progress",
  paused: "On hold",
  review: "In review",
  delayed: "Delayed",
  blocked: "Blocked",
  complete: "Completed",
};

/** Projects reach a person through project membership, their portfolio or their tasks. */
function mergeProjects(assigned: ProjectSummary[], portfolio: EmployeeAssignedProject[], tasks: EmployeeTask[]): EmployeeProjectRow[] {
  const rows = new Map<string, EmployeeProjectRow>();
  const put = (row: EmployeeProjectRow) => {
    const existing = rows.get(row.id);
    rows.set(
      row.id,
      existing ? { ...existing, progress: Math.max(existing.progress, row.progress), tasks: Math.max(existing.tasks, row.tasks) } : row
    );
  };
  for (const project of assigned) {
    put({ id: project.id, name: project.name, progress: project.progress, status: PROJECT_STATUS_META[project.status].label, tasks: 0 });
  }
  for (const project of portfolio) {
    put({
      id: String(project.id),
      name: project.projectName,
      progress: project.progress ?? 0,
      status: PORTFOLIO_STATUS[project.status] ?? project.status,
      tasks: project.assignedTaskCount ?? 0,
    });
  }
  const taskCounts = new Map<string, { name: string; count: number }>();
  for (const task of tasks) {
    const id = task.projectId;
    if (!id) continue;
    taskCounts.set(id, { name: task.projectName ?? `Project ${id}`, count: (taskCounts.get(id)?.count ?? 0) + 1 });
  }
  taskCounts.forEach(({ name, count }, id) => put({ id, name, progress: 0, status: "In progress", tasks: count }));
  return Array.from(rows.values());
}

function teamsOf(teams: TeamWithDetails[], employee: Employee): TeamWithDetails[] {
  const matched = teams.filter((team) => team.managerId === employee.id || team.employees.some((member) => member.id === employee.id));
  if (matched.length > 0) return matched;
  const name = employee.team?.trim().toLowerCase();
  return name ? teams.filter((team) => team.name.trim().toLowerCase() === name) : [];
}

const formatDay = (value: string | Date | null | undefined) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? format(date, "d MMM yyyy") : "–";
};

export default function EmployeeDetailsPage() {
  const { employeeId } = useParams<{ employeeId: string }>();
  const navigate = useNavigate();
  const isAdmin = useAppSelector(selectIsAdmin);
  const canEdit = isAdmin || hasPermission("employees", "edit");
  const tasksPath = isAdmin ? "/app/task-management" : "/app/tasks";
  const ownId = Number(useAppSelector(selectAuthUser)?.userId ?? 0);
  const { format: formatMoney } = useCurrency();
  const [params, setFilters] = useUrlFilters();
  const [editing, setEditing] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  const id = Number(employeeId) > 0 ? Number(employeeId) : null;
  const employeesQuery = useEmployeesQuery();
  const teamsQuery = useTeamsQuery();
  const tasksQuery = useEmployeeTasks(id);
  const projectsQuery = useProjectSummariesQuery();
  const membershipQuery = useUserAssignedProjectsQuery(id);
  const portfolioQuery = useEmployeeAssignedProjects(id);
  const { data: departments = [] } = useAdminDepartments();
  const actions = useEmployeeActions();

  const employee = employeesQuery.data?.find((item) => item.id === id);
  // The assigned-tasks API sends the project's id without its name.
  const tasks = useMemo<EmployeeTask[]>(() => {
    const names = new Map((projectsQuery.data ?? []).map((project) => [String(project.id), project.name]));
    return (tasksQuery.data ?? []).map((task) => ({
      ...task,
      projectName: task.projectId ? task.projectName ?? names.get(task.projectId) ?? `Project ${task.projectId}` : null,
    }));
  }, [tasksQuery.data, projectsQuery.data]);
  const projects = useMemo(
    () => mergeProjects(membershipQuery.data ?? [], portfolioQuery.data ?? [], tasks),
    [membershipQuery.data, portfolioQuery.data, tasks]
  );
  const teams = useMemo(() => (employee ? teamsOf(teamsQuery.data ?? [], employee) : []), [teamsQuery.data, employee]);

  const taskColumns = useMemo<ColumnDef<EmployeeTask>[]>(
    () => [
      {
        id: "title",
        accessorFn: (task) => task.title.toLowerCase(),
        header: "Task",
        meta: { className: "max-w-0 w-[44%]" },
        cell: ({ row }) => <RowLink onClick={() => navigate(`${tasksPath}/${row.original.id}`)}>{row.original.title}</RowLink>,
      },
      {
        id: "project",
        accessorFn: (task) => task.projectName || undefined,
        sortUndefined: "last",
        header: "Project",
        meta: { className: "max-w-0 w-[24%] truncate" },
        cell: ({ row }) => row.original.projectName || <span className="text-muted-foreground">No project</span>,
      },
      {
        id: "status",
        accessorFn: (task) => TASK_STATUSES.indexOf(task.status),
        header: "Status",
        cell: ({ row }) => (
          <span className="flex items-center gap-2 whitespace-nowrap">
            <Dot className={TASK_STATUS_META[row.original.status].dot} />
            {TASK_STATUS_META[row.original.status].label}
          </span>
        ),
      },
      {
        id: "due",
        accessorFn: (task) => task.dueDate?.getTime(),
        sortUndefined: "last",
        header: "Due",
        meta: { className: "whitespace-nowrap" },
        cell: ({ row }) => formatDay(row.original.dueDate),
      },
    ],
    [navigate, tasksPath]
  );
  const projectColumns = useMemo<ColumnDef<EmployeeProjectRow>[]>(
    () => [
      {
        id: "name",
        accessorFn: (project) => project.name.toLowerCase(),
        header: "Project",
        meta: { className: "max-w-0 w-[44%]" },
        cell: ({ row }) => <RowLink onClick={() => navigate(`/app/projects/${row.original.id}`)}>{row.original.name}</RowLink>,
      },
      { accessorKey: "status", header: "Status" },
      { accessorKey: "tasks", header: "Their tasks", meta: { className: "tabular-nums" } },
      { accessorKey: "progress", header: "Progress", meta: { className: "tabular-nums" }, cell: ({ row }) => `${row.original.progress}%` },
    ],
    [navigate]
  );

  if (!employee) {
    return (
      <Page>
        <PageHeader title="Employee" />
        {employeesQuery.isLoading ? (
          <Skeleton className="h-96 w-full rounded-lg" />
        ) : (
          <div className="rounded-lg border bg-card">
            {employeesQuery.error ? (
              <Message title="This employee could not be loaded" description={errorText(employeesQuery.error)} action={{ label: "Try again", onClick: () => void employeesQuery.refetch() }} />
            ) : (
              <Message title="Employee not found" description="They may belong to another company." action={{ label: "All employees", onClick: () => navigate("/app/employees") }} />
            )}
          </div>
        )}
      </Page>
    );
  }

  const deactivated = employee.accountActive === false;
  const username = employee.portalUserEmail?.trim() || employee.email?.trim() || "";

  const copyUsername = async () => {
    try {
      await navigator.clipboard.writeText(username);
      toast.success("Portal username copied");
    } catch {
      toast.error("The portal username could not be copied");
    }
  };

  const rawTab = params.get("tab");
  const tab: TabKey = rawTab === "tasks" || rawTab === "projects" || rawTab === "teams" ? rawTab : "overview";

  return (
    <Page>
      <div>
        <Button variant="link" className="h-auto p-0 text-sm font-normal text-muted-foreground" onClick={() => navigate("/app/employees")}>
          Employees
        </Button>
        <PageHeader
          title={employee.name}
          description={<EmployeePositionLabel position={employee.position} roleName={employee.roleName} />}
          actions={
            <>
              <Button
                variant="outline"
                onClick={() =>
                  navigate(`/app/employees/${employee.id}/report`, {
                    state: { reportUser: { id: employee.id, name: employee.name, deviceName: employee.deviceName } },
                  })
                }
              >
                Activity report
              </Button>
              {canEdit && <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline">More</Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem disabled={!username} onSelect={() => void copyUsername()}>Copy portal username</DropdownMenuItem>
                  {isAdmin && !deactivated && employee.id !== ownId && (
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeactivating(true)}>
                      Deactivate
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>}
              {deactivated ? (
                isAdmin && <Button disabled={actions.changingActive} onClick={() => void actions.setActive(employee, true)}>Reactivate</Button>
              ) : (
                canEdit && <Button onClick={() => setEditing(true)}>Edit</Button>
              )}
            </>
          }
        />
      </div>

      <PageTabs
        value={tab}
        onChange={(key) => setFilters({ tab: key === "overview" ? null : key })}
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "tasks", label: "Tasks", count: tasksQuery.data && tasks.length },
          { key: "projects", label: "Projects", count: membershipQuery.isLoading || portfolioQuery.isLoading ? undefined : projects.length },
          { key: "teams", label: "Teams", count: teamsQuery.data && teams.length },
        ]}
      />

      {tab === "overview" && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="Work">
            <DetailList>
              <dt>Status</dt>
              <dd><EmployeeStatus status={employee.status} /></dd>
              <dt>Department</dt>
              <dd>{employee.department || "Not set"}</dd>
              <dt>Team</dt>
              <dd>{teams.map((team) => team.name).join(", ") || employee.team || "No team"}</dd>
              <dt>Reports to</dt>
              <dd>{employeesQuery.data?.find((item) => item.id === employee.managerId)?.name || employee.manager || "Not set"}</dd>
              <dt>Hired</dt>
              <dd>{employee.hireDate ? formatDay(employee.hireDate) : "Not set"}</dd>
              {canEdit && (
                <>
                  <dt>Hourly rate</dt>
                  <dd>{employee.hourlyRate ? formatMoney(employee.hourlyRate) : "Not set"}</dd>
                </>
              )}
              <dt>Open tasks</dt>
              <dd>{tasksQuery.data ? tasks.filter((task) => !isClosedStatus(task.status)).length : "–"}</dd>
              <dt>Hours this week</dt>
              <dd>{employee.hoursThisWeek ?? 0}h</dd>
            </DetailList>
          </Panel>
          <Panel title="Contact and access">
            <DetailList>
              <dt>Email</dt>
              <dd className="break-words">{employee.email || "–"}</dd>
              <dt>Phone</dt>
              <dd>{employee.phone && employee.phone !== "N/A" ? employee.phone : "Not set"}</dd>
              <dt>Address</dt>
              <dd className="break-words">{employee.address || "Not set"}</dd>
              <dt>Portal username</dt>
              <dd className="break-words">{username || "Not set"}</dd>
              <dt>Portal sign-in</dt>
              <dd>{deactivated ? "Blocked" : "Allowed"}</dd>
              <dt>Computer</dt>
              <dd>{employee.deviceName || "None linked"}</dd>
            </DetailList>
          </Panel>
        </div>
      )}

      {tab === "tasks" && (
        <ListState loading={tasksQuery.isLoading} error={tasksQuery.error} empty={tasks.length === 0} title="No tasks assigned" retry={() => void tasksQuery.refetch()}>
          <DataTable
            label="Tasks"
            columns={taskColumns}
            data={tasks}
            getRowId={(task) => task.id}
            initialSorting={[{ id: "status", desc: false }, { id: "due", desc: false }]}
            onRowClick={(task) => navigate(`${tasksPath}/${task.id}`)}
          />
        </ListState>
      )}

      {tab === "projects" && (
        <ListState
          loading={membershipQuery.isLoading || portfolioQuery.isLoading}
          error={projects.length === 0 ? membershipQuery.error ?? portfolioQuery.error : null}
          empty={projects.length === 0}
          title="No projects assigned"
          retry={() => {
            void membershipQuery.refetch();
            void portfolioQuery.refetch();
          }}
        >
          <DataTable
            label="Projects"
            columns={projectColumns}
            data={projects}
            getRowId={(project) => project.id}
            initialSorting={[{ id: "name", desc: false }]}
            onRowClick={(project) => navigate(`/app/projects/${project.id}`)}
            minWidth={640}
          />
        </ListState>
      )}

      {tab === "teams" && (
        <ListState loading={teamsQuery.isLoading} error={teamsQuery.error} empty={teams.length === 0} title="Not in a team" retry={() => void teamsQuery.refetch()}>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {teams.map((team) => (
              <Panel
                key={team.teamId ?? team.name}
                title={team.name}
                aside={<span className="text-sm text-muted-foreground">{team.managerId === employee.id ? "Manager" : team.managerName && `Managed by ${team.managerName}`}</span>}
              >
                <ul className="divide-y border-t text-sm">
                  {team.employees.map((member) => (
                    <li key={member.id} className="flex items-center gap-3 px-[18px] py-2.5">
                      <span className="min-w-0 flex-1">
                        {member.id === employee.id ? (
                          <span className="font-medium">{member.name}</span>
                        ) : (
                          <RowLink onClick={() => navigate(`/app/employees/${member.id}`)}>{member.name}</RowLink>
                        )}
                      </span>
                      <EmployeeStatus status={member.status} />
                    </li>
                  ))}
                </ul>
              </Panel>
            ))}
          </div>
        </ListState>
      )}

      <CreateEmployeeDialog
        open={editing}
        onOpenChange={setEditing}
        initialData={employeeToFormInitialData(employee)}
        onSave={(payload, portalEmail, portalPassword) =>
          void actions.save(employee.id, payload, portalEmail, portalPassword).then((saved) => saved && setEditing(false))
        }
        departmentOptions={departments.map(({ departmentId, departmentName }) => ({ departmentId, departmentName }))}
        managerOptions={(employeesQuery.data ?? []).filter((item) => item.id !== employee.id).map(({ id: value, name }) => ({ id: value, name }))}
        teamOptions={Array.from(new Set((teamsQuery.data ?? []).map((team) => team.name).filter(Boolean)))}
        currentEmployeeId={employee.id}
      />
      <DeactivateEmployeeDialog
        employee={deactivating ? employee : null}
        busy={actions.changingActive}
        onClose={() => setDeactivating(false)}
        onConfirm={(target) => void actions.setActive(target, false).then((saved) => saved && setDeactivating(false))}
      />
    </Page>
  );
}

function DetailList({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[130px_minmax(0,1fr)] gap-x-3 gap-y-3 px-[18px] pb-5 pt-1.5 text-sm [&_dt]:text-muted-foreground">{children}</dl>
  );
}

function ListState({
  loading,
  error,
  empty,
  title,
  retry,
  children,
}: {
  loading: boolean;
  error: unknown;
  empty: boolean;
  title: string;
  retry: () => void;
  children: ReactNode;
}) {
  if (loading) return <Skeleton className="h-64 w-full rounded-lg" />;
  if (!error && !empty) return <>{children}</>;
  return (
    <div className="rounded-lg border bg-card">
      {error ? (
        <Message title="This list could not be loaded" description={errorText(error)} action={{ label: "Try again", onClick: retry }} />
      ) : (
        <Message title={title} />
      )}
    </div>
  );
}
