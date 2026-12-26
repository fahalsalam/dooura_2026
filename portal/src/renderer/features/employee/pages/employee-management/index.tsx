import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, RowLink, useTableDensity } from "@/components/page/DataTable";
import { Dot, Message, Page, PageHeader, errorText } from "@/components/page/Page";
import { PageTabs } from "@/components/page/PageTabs";
import { RowMenu } from "@/components/page/RowMenu";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { useAdminDepartments } from "@/hooks/useAdminDepartments";
import { useRoles } from "@/hooks/useRoles";
import { useCurrency } from "@/lib/currency";
import {
  useCreateTeamMutation,
  useDeactivateTeamMutation,
  useEmployeesQuery,
  useTeamsQuery,
  useUpdateTeamMutation,
} from "@/renderer/features/employee/api/hooks";
import { isClosedStatus } from "@/lib/taskStatus";
import { useCompanyTasks } from "@/services/companyTasks";
import { useAppSelector } from "@/store/hooks";
import { hasPermission } from "@/utils/permission-utils";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";
import { useQuickCreate } from "@/store/quickCreateStore";
import { CreateEmployeeDialog } from "./components/CreateEmployeeDialog";
import { CreateTeamDialog } from "./components/CreateTeamDialog";
import { DeactivateEmployeeDialog } from "./components/DeactivateEmployeeDialog";
import { EditTeamDialog } from "./components/EditTeamDialog";
import { EMPLOYEE_STATUS_META } from "./employeeStatus";
import type { Employee, EmployeesPageProps } from "./types";
import { useEmployeeActions } from "./useEmployeeActions";
import { buildErrorMessage, employeeToFormInitialData, filterEmployees, getRoleLabelForPositionField, type TeamWithDetails } from "./utils";

type TabKey = "all" | Employee["status"] | "teams";

const STATUS_ORDER: Employee["status"][] = ["active", "on-leave", "inactive"];

export function EmployeeStatus({ status }: { status: Employee["status"] }) {
  const meta = EMPLOYEE_STATUS_META[status];
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <Dot className={meta.dot} />
      {meta.label}
    </span>
  );
}

export default function EmployeesPage({ onViewReport, onEmployeeClick }: EmployeesPageProps) {
  const isAdmin = useAppSelector(selectIsAdmin);
  const canCreate = isAdmin || hasPermission("employees", "create");
  const canEdit = isAdmin || hasPermission("employees", "edit");
  const ownId = Number(useAppSelector(selectAuthUser)?.userId ?? 0);
  const createPerson = useQuickCreate((state) => state.open);
  const density = useTableDensity();
  const { format: formatMoney } = useCurrency();
  const { data: roles = [] } = useRoles();
  const { data: departments = [] } = useAdminDepartments();
  const employeesQuery = useEmployeesQuery();
  const teamsQuery = useTeamsQuery();
  // The employee list counts only some task statuses, so open work comes from the task list (admins only).
  const tasksQuery = useCompanyTasks(isAdmin);
  const createTeam = useCreateTeamMutation();
  const updateTeam = useUpdateTeamMutation();
  const deactivateTeam = useDeactivateTeamMutation();
  const actions = useEmployeeActions();

  const [params, setFilters] = useUrlFilters();
  const [editing, setEditing] = useState<Employee | null>(null);
  const [deactivating, setDeactivating] = useState<Employee | null>(null);
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [editingTeam, setEditingTeam] = useState<TeamWithDetails | null>(null);

  const rawTab = params.get("status") as TabKey | null;
  const tab: TabKey = rawTab && (rawTab === "teams" || STATUS_ORDER.includes(rawTab as Employee["status"])) ? rawTab : "all";
  const search = params.get("q") ?? "";
  const department = params.get("department") ?? "";
  const openTeamId = params.get("team");

  const employees = useMemo(() => employeesQuery.data ?? [], [employeesQuery.data]);
  const teams = useMemo(
    () =>
      (teamsQuery.data ?? []).map((team) => ({
        ...team,
        managerName: team.managerName ?? employees.find((employee) => employee.id === team.managerId)?.name,
      })),
    [teamsQuery.data, employees]
  );
  /** Team rosters are the source of truth; the name typed on the profile is only a fallback. */
  const teamsByEmployee = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const team of teams) {
      if (team.isActive === false) continue;
      for (const member of team.employees) map.set(member.id, [...(map.get(member.id) ?? []), team.name]);
    }
    return map;
  }, [teams]);
  const teamOf = (employee: Employee) => teamsByEmployee.get(employee.id)?.join(", ") || employee.team?.trim() || "";
  const openTasks = useMemo(() => {
    if (!tasksQuery.data) return null;
    const counts = new Map<number, number>();
    for (const task of tasksQuery.data) {
      if (isClosedStatus(task.status)) continue;
      for (const id of task.assigneeIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }, [tasksQuery.data]);
  const departmentNames = useMemo(
    () => Array.from(new Set(employees.map((employee) => employee.department).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [employees]
  );

  const matching = useMemo(
    () => filterEmployees(employees, search.trim(), "all", department || undefined, undefined, roles),
    [employees, search, department, roles]
  );
  const shown = useMemo(() => (tab === "all" ? matching : matching.filter((employee) => employee.status === tab)), [matching, tab]);
  const shownTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter(
      (team) =>
        !q ||
        [team.name, team.managerName, ...team.departments, ...team.employees.map((member) => member.name)].some((text) =>
          text?.toLowerCase().includes(q)
        )
    );
  }, [teams, search]);
  const openTeam = openTeamId ? teams.find((team) => String(team.teamId) === openTeamId) : undefined;

  const tabs = [
    { key: "all" as TabKey, label: "All", count: matching.length },
    ...STATUS_ORDER.filter((status) => status !== "on-leave" || tab === status || employees.some((employee) => employee.status === status)).map(
      (status) => ({
        key: status as TabKey,
        label: EMPLOYEE_STATUS_META[status].label,
        count: matching.filter((employee) => employee.status === status).length,
      })
    ),
    { key: "teams" as TabKey, label: "Teams", count: teams.length },
  ];

  const columns = useMemo<ColumnDef<Employee>[]>(
    () => [
      {
        id: "name",
        accessorFn: (employee) => employee.name.toLowerCase(),
        header: "Name",
        meta: { className: "max-w-0 w-[18%]" },
        cell: ({ row }) => <RowLink onClick={() => onEmployeeClick?.(row.original)}>{row.original.name}</RowLink>,
      },
      { accessorKey: "email", header: "Email", meta: { className: "max-w-0 w-[20%] truncate text-muted-foreground" } },
      {
        id: "role",
        accessorFn: (employee) => employee.roleName?.trim() || getRoleLabelForPositionField(employee.position, roles),
        header: "Role",
        meta: { className: "max-w-0 w-[12%] truncate" },
      },
      { accessorKey: "department", header: "Department", meta: { className: "max-w-0 w-[13%] truncate" }, cell: ({ row }) => row.original.department || <span className="text-muted-foreground">Not set</span> },
      {
        id: "team",
        accessorFn: (employee) => teamOf(employee) || undefined,
        sortUndefined: "last",
        header: "Team",
        meta: { className: "max-w-0 w-[12%] truncate" },
        cell: ({ row }) => teamOf(row.original) || <span className="text-muted-foreground">No team</span>,
      },
      {
        id: "status",
        accessorFn: (employee) => STATUS_ORDER.indexOf(employee.status),
        header: "Status",
        cell: ({ row }) => <EmployeeStatus status={row.original.status} />,
      },
      ...(isAdmin
        ? [
            {
              id: "tasks",
              accessorFn: (employee) => openTasks?.get(employee.id) ?? 0,
              header: "Open tasks",
              meta: { className: "whitespace-nowrap tabular-nums" },
              cell: ({ row }) => (openTasks ? openTasks.get(row.original.id) ?? 0 : "–"),
            } satisfies ColumnDef<Employee>,
          ]
        : []),
      {
        id: "hours",
        accessorFn: (employee) => employee.hoursThisWeek ?? 0,
        header: "This week",
        meta: { className: "whitespace-nowrap tabular-nums" },
        cell: ({ row }) => `${row.original.hoursThisWeek ?? 0}h`,
      },
      // The API sends pay only to people who can edit it.
      ...(canEdit
        ? [
            {
              id: "rate",
              accessorFn: (employee) => employee.hourlyRate ?? 0,
              header: "Hourly rate",
              meta: { className: "whitespace-nowrap tabular-nums" },
              cell: ({ row }) => (row.original.hourlyRate ? formatMoney(row.original.hourlyRate, { decimals: 0 }) : "–"),
            } satisfies ColumnDef<Employee>,
          ]
        : []),
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="sr-only">Actions</span>,
        meta: { className: "w-12" },
        cell: ({ row: { original: employee } }) => (
          <RowMenu label={employee.name}>
            {onViewReport && (
              <DropdownMenuItem onSelect={() => onViewReport(employee.id, employee.name, employee.deviceName)}>Activity report</DropdownMenuItem>
            )}
            {canEdit && employee.accountActive !== false && <DropdownMenuItem onSelect={() => setEditing(employee)}>Edit</DropdownMenuItem>}
            {isAdmin && employee.id !== ownId && (
              employee.accountActive === false ? (
                <DropdownMenuItem onSelect={() => void actions.setActive(employee, true)}>Reactivate</DropdownMenuItem>
              ) : (
                <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeactivating(employee)}>
                  Deactivate
                </DropdownMenuItem>
              )
            )}
          </RowMenu>
        ),
      },
    ],
    // The callbacks only wrap navigation and mutations.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roles, teamsByEmployee, openTasks, formatMoney, isAdmin, canEdit, ownId]
  );

  const teamColumns = useMemo<ColumnDef<TeamWithDetails>[]>(
    () => [
      {
        id: "name",
        accessorFn: (team) => team.name.toLowerCase(),
        header: "Team",
        meta: { className: "max-w-0 w-[30%]" },
        cell: ({ row }) => <RowLink onClick={() => setFilters({ team: String(row.original.teamId) })}>{row.original.name}</RowLink>,
      },
      {
        id: "manager",
        accessorFn: (team) => team.managerName,
        sortUndefined: "last",
        header: "Manager",
        cell: ({ row }) => row.original.managerName ?? <span className="text-muted-foreground">No manager</span>,
      },
      { id: "members", accessorFn: (team) => team.employees.length, header: "Members", meta: { className: "tabular-nums" } },
      {
        id: "departments",
        accessorFn: (team) => team.departments.join(", "),
        header: "Departments",
        meta: { className: "max-w-0 w-[26%] truncate" },
        cell: ({ row }) => row.original.departments.join(", ") || "–",
      },
      {
        id: "status",
        accessorFn: (team) => (team.isActive === false ? 1 : 0),
        header: "Status",
        cell: ({ row }) => <EmployeeStatus status={row.original.isActive === false ? "inactive" : "active"} />,
      },
    ],
    [setFilters]
  );

  const saveTeam = async (memberIds: number[], managerId: number | undefined, run: (managerId: number) => Promise<unknown>, done: string) => {
    if (!managerId || managerId <= 0) {
      toast.error("Choose a team manager first");
      return;
    }
    try {
      await run(managerId);
      toast.success(done, memberIds.length === 0 ? { description: "Edit the team to add members." } : undefined);
      setEditingTeam(null);
      await Promise.all([employeesQuery.refetch(), teamsQuery.refetch()]);
    } catch (error) {
      toast.error(buildErrorMessage(error));
    }
  };

  const showingTeams = tab === "teams";
  const query = showingTeams ? teamsQuery : employeesQuery;
  const count = showingTeams ? shownTeams.length : shown.length;
  const noun = showingTeams ? (count === 1 ? "team" : "teams") : count === 1 ? "employee" : "employees";
  const teamNames = teams.map((team) => team.name);

  return (
    <Page>
      <PageHeader
        title="Employees"
        description="People, roles and teams"
        actions={
          canCreate && (
            <>
              <Button variant="outline" onClick={() => setCreatingTeam(true)}>New team</Button>
              <Button onClick={() => createPerson("user")}>New employee</Button>
            </>
          )
        }
      />
      <PageTabs value={tab} onChange={(key) => setFilters({ status: key === "all" ? null : key, team: null })} tabs={tabs} />

      <div className="flex min-h-9 flex-wrap items-center gap-2">
        <Input
          type="search"
          aria-label={showingTeams ? "Filter teams" : "Filter employees"}
          placeholder={showingTeams ? "Filter by team, manager or member" : "Filter by name, email or role"}
          value={search}
          onChange={(event) => setFilters({ q: event.target.value })}
          className="w-full shadow-none sm:w-64"
        />
        {!showingTeams && (
          <Select value={department || "all"} onValueChange={(value) => setFilters({ department: value === "all" ? null : value })}>
            <SelectTrigger className="w-full shadow-none sm:w-48" aria-label="Department"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {departmentNames.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <span className="ml-auto text-sm text-muted-foreground">{query.data && `${count} ${noun}`}</span>
        <Button variant="outline" className="hidden shadow-none sm:inline-flex" onClick={density.toggle}>{density.label}</Button>
      </div>

      {query.error ? (
        <div className="rounded-lg border bg-card">
          <Message
            title={showingTeams ? "Teams could not be loaded" : "Employees could not be loaded"}
            description={errorText(query.error)}
            action={{ label: "Try again", onClick: () => void query.refetch() }}
          />
        </div>
      ) : query.isLoading ? (
        <Skeleton className="h-96 w-full rounded-lg" />
      ) : count === 0 ? (
        <div className="rounded-lg border bg-card">
          {search || department || (tab !== "all" && !showingTeams) ? (
            <Message
              title={`No ${noun} match these filters`}
              action={{ label: "Clear filters", onClick: () => setFilters({ q: null, department: null, status: showingTeams ? "teams" : null }) }}
            />
          ) : showingTeams ? (
            <Message title="No teams yet" description="Group people under a manager." action={canCreate ? { label: "New team", onClick: () => setCreatingTeam(true) } : undefined} />
          ) : (
            <Message title="No employees yet" description="Add people so you can assign work to them." action={{ label: "New employee", onClick: () => createPerson("user") }} />
          )}
        </div>
      ) : showingTeams ? (
        <DataTable
          key="teams"
          label="Teams"
          columns={teamColumns}
          data={shownTeams}
          getRowId={(team) => String(team.teamId ?? team.name)}
          initialSorting={[{ id: "name", desc: false }]}
          onRowClick={(team) => setFilters({ team: String(team.teamId) })}
          activeId={openTeamId}
          compact={density.compact}
        />
      ) : (
        <DataTable
          key="employees"
          label="Employees"
          columns={columns}
          data={shown}
          getRowId={(employee) => String(employee.id)}
          initialSorting={[{ id: "status", desc: false }, { id: "name", desc: false }]}
          onRowClick={onEmployeeClick}
          compact={density.compact}
          minWidth={1080}
        />
      )}

      <Sheet open={!!openTeam} onOpenChange={(open) => !open && setFilters({ team: null })}>
        <SheetContent className="inset-y-0 bottom-0 right-0 top-0 w-full overflow-y-auto p-0 sm:max-w-[440px]">
          {openTeam && (
            <div className="flex flex-col gap-5 p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-lg font-semibold leading-6">{openTeam.name}</SheetTitle>
                  <SheetDescription>
                    {openTeam.managerName ? `Managed by ${openTeam.managerName}` : "No manager"}
                  </SheetDescription>
                </div>
                <SheetClose asChild>
                  <Button variant="ghost" size="icon" aria-label="Close details"><X /></Button>
                </SheetClose>
              </div>
              {openTeam.employees.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nobody is in this team yet.</p>
              ) : (
                <ul className="divide-y rounded-lg border text-sm" aria-label="Members">
                  {openTeam.employees.map((member) => {
                    const employee = employees.find((item) => item.id === member.id) ?? member;
                    return (
                      <li key={member.id} className="flex items-center gap-3 px-3 py-2.5">
                        <span className="min-w-0 flex-1">
                          <RowLink onClick={() => onEmployeeClick?.(employee)}>{employee.name}</RowLink>
                          <span className="block truncate text-muted-foreground">
                            {employee.roleName?.trim() || getRoleLabelForPositionField(employee.position, roles)}
                          </span>
                        </span>
                        <EmployeeStatus status={employee.status} />
                      </li>
                    );
                  })}
                </ul>
              )}
              {canEdit && <div><Button onClick={() => setEditingTeam(openTeam)}>Edit team</Button></div>}
            </div>
          )}
        </SheetContent>
      </Sheet>

      <CreateEmployeeDialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        initialData={editing ? employeeToFormInitialData(editing) : undefined}
        onSave={(payload, portalEmail, portalPassword) => {
          if (editing) void actions.save(editing.id, payload, portalEmail, portalPassword).then((saved) => saved && setEditing(null));
        }}
        teamOptions={teamNames}
        departmentOptions={departments.map(({ departmentId, departmentName }) => ({ departmentId, departmentName }))}
        managerOptions={employees.map(({ id, name }) => ({ id, name }))}
        currentEmployeeId={editing?.id}
      />
      <DeactivateEmployeeDialog
        employee={deactivating}
        busy={actions.changingActive}
        onClose={() => setDeactivating(null)}
        onConfirm={(employee) => void actions.setActive(employee, false).then((saved) => saved && setDeactivating(null))}
      />
      <CreateTeamDialog
        open={creatingTeam}
        onOpenChange={setCreatingTeam}
        existingNames={teamNames}
        allEmployees={employees}
        onSave={(teamName, memberIds, managerId) =>
          void saveTeam(memberIds, managerId, (manager) => createTeam.mutateAsync({ teamName, memberIds, managerId: manager }), "Team created")
        }
      />
      <EditTeamDialog
        open={!!editingTeam}
        onOpenChange={(open) => !open && setEditingTeam(null)}
        team={editingTeam}
        allEmployees={employees}
        existingNames={teamNames}
        isDeactivating={deactivateTeam.isLoading}
        onSave={(_oldName, teamName, memberIds, managerId) => {
          const teamId = editingTeam?.teamId;
          if (!teamId) return;
          void saveTeam(memberIds, managerId, (manager) => updateTeam.mutateAsync({ teamId, teamName, memberIds, managerId: manager }), "Team updated");
        }}
        onDeactivate={async (teamId) => {
          try {
            await deactivateTeam.mutateAsync({ teamId, isActive: false });
            toast.success("Team deactivated");
            setEditingTeam(null);
            setFilters({ team: null });
            await teamsQuery.refetch();
          } catch (error) {
            toast.error(buildErrorMessage(error));
          }
        }}
      />
    </Page>
  );
}
