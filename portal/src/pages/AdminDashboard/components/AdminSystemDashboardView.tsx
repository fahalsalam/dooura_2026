import { Fragment, useState, useMemo, useEffect } from "react";
import { TableShimmer, PanelShimmer } from "@/components/ui/content-shimmer";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "react-query";
import {
  Search,
  UserPlus,
  Users,
  Shield,
  Building2,
  Settings2,
  KeyRound,
  Layers,
  CalendarDays,
} from "lucide-react";
import { DashboardHero, HeroButton, HeroChip } from "./DashboardHero";
import {
  KPICard, AvatarCircle, StatusBadge,
  Panel, PanelBody, SectionHeader,
} from "./DashboardShared";
import { CreateEmployeeDialog } from "@/renderer/features/employee/pages/employee-management/components/CreateEmployeeDialog";
import { DeactivateEmployeeDialog } from "@/renderer/features/employee/pages/employee-management/components/DeactivateEmployeeDialog";
import { useEmployeeActions } from "@/renderer/features/employee/pages/employee-management/useEmployeeActions";
import {
  employeeToFormInitialData,
  getRoleLabelForPositionField,
} from "@/renderer/features/employee/pages/employee-management/utils";
import type { Employee } from "@/renderer/features/employee/pages/employee-management/types";
import { DepartmentSheet } from "@/pages/Settings/components/DepartmentSheet";
import { useQuickCreate } from "@/store/quickCreateStore";
import { useCurrency } from "@/lib/currency";
import { useAdminDashboardCards } from "../hooks/useAdminDashboardCards";
import { useAdminDepartments } from "@/hooks/useAdminDepartments";
import { useCompanyProfile } from "@/hooks/useCompanyProfile";
import { useRoles } from "@/hooks/useRoles";
import { useEmployeesQuery, useTeamsQuery } from "@/renderer/features/employee/api/hooks";
import { isBuiltInAdminRole, permissionsForRole } from "@/pages/Settings/roleFormUtils";
import {
  PERMISSION_ACTIONS,
  PERMISSION_SECTIONS,
  defaultActionFlags,
  type PermissionAction,
} from "@/constants/permissionRoutes";
import type { AdminDepartmentDto } from "@/types/department";
import type { RoleDto } from "@/types/role";

const ShimmerValue = () => (
  <div className="h-7 w-16 rounded bg-muted animate-pulse" />
);

function departmentDetailsPreview(json: string | null): string | null {
  if (json == null) return null;
  const t = String(json).trim();
  if (!t || t === "{}") return null;
  return t.length > 40 ? `${t.slice(0, 40)}…` : t;
}

function formatDepartmentDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

const WEEK_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const SYS_TABS = ["users", "roles", "teams", "settings"] as const;
type SysTab = typeof SYS_TABS[number];

const ROLE_COLOR_CLASSES = [
  "bg-red-500",
  "bg-orange-500",
  "bg-indigo-500",
  "bg-violet-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-indigo-400",
  "bg-rose-500",
  "bg-indigo-500",
  "bg-gray-400",
];

const ACTION_SHORT: Record<PermissionAction, { short: string; onClass: string }> = {
  view:   { short: "V", onClass: "bg-emerald-500 text-white" },
  create: { short: "C", onClass: "bg-indigo-500 text-white" },
  edit:   { short: "E", onClass: "bg-amber-500 text-white" },
  delete: { short: "D", onClass: "bg-rose-500 text-white" },
};

/** Sidebar modules only: keeps the admin preview matrix readable (reports stay in Settings). */
const MATRIX_SECTIONS = PERMISSION_SECTIONS.filter(
  (s) => s.id === "dashboard" || s.id === "modules"
);

function rolePermissionSummary(role: RoleDto): string {
  if (isBuiltInAdminRole(role.roleName)) return "Full access";
  const map = permissionsForRole(role);
  const pageIds = MATRIX_SECTIONS.flatMap((s) => s.pages.map((p) => p.pageId));
  const enabled = pageIds.filter((id) => {
    const f = map[id] ?? defaultActionFlags();
    return PERMISSION_ACTIONS.some((a) => f[a]);
  }).length;
  if (!role.detailsJson?.trim()) return "No permissions configured";
  return `${enabled} of ${pageIds.length} modules granted`;
}

function initialsOfName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "?";
}

export default function AdminSystemDashboardView() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: adminCards, isLoading: adminCardsLoading } = useAdminDashboardCards();
  const { data: adminDepartments = [], isLoading: departmentsLoading } = useAdminDepartments();
  // Same people, same save paths as the Employees page: nothing here is local-only.
  const { data: employees = [], isLoading: usersLoading } = useEmployeesQuery();
  const actions = useEmployeeActions();
  const createPerson = useQuickCreate((state) => state.open);
  const { format: formatMoney } = useCurrency();
  const { data: companyProfile } = useCompanyProfile();
  const { data: liveRoles = [], isLoading: rolesLoading } = useRoles();
  const { data: liveTeams = [], isLoading: teamsLoading } = useTeamsQuery();
  const [activeTab, setActiveTab]       = useState<SysTab>("users");
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [deactivating, setDeactivating] = useState<Employee | null>(null);
  const [addDeptOpen, setAddDeptOpen] = useState(false);
  const [searchTerm, setSearchTerm]     = useState("");

  const roleOf = (employee: Employee) =>
    employee.roleName?.trim() || getRoleLabelForPositionField(employee.position, liveRoles);
  const money = (value: number | undefined) => (value ? formatMoney(value) : "–");
  const refreshCards = () => void queryClient.invalidateQueries(["admin-dashboard-cards"]);

  // Default the permission matrix to the first live role from Settings > Roles.
  useEffect(() => {
    if (selectedRoleId != null) return;
    if (liveRoles.length === 0) return;
    setSelectedRoleId(liveRoles[0].roleId);
  }, [liveRoles, selectedRoleId]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((employee) =>
      [employee.name, roleOf(employee), employee.department, String(employee.id), employee.email]
        .some((value) => (value ?? "").toLowerCase().includes(q))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, searchTerm, liveRoles]);

  const usersByRole = useMemo(() => {
    const counts = new Map<string, number>();
    for (const employee of employees) {
      const key = roleOf(employee).trim().toLowerCase();
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, liveRoles]);

  const selectedRole = useMemo(
    () => liveRoles.find((r) => r.roleId === selectedRoleId) ?? null,
    [liveRoles, selectedRoleId]
  );

  const selectedRolePermissions = useMemo(
    () =>
      selectedRole
        ? permissionsForRole(selectedRole)
        : permissionsForRole({ roleName: "", detailsJson: null }),
    [selectedRole]
  );

  // Same team source as Employees > Team (useTeamsQuery / fetchTeams).
  const teamsSorted = useMemo(() => {
    return [...liveTeams].sort((a, b) => b.employees.length - a.employees.length);
  }, [liveTeams]);

  const totalUsersDisplay = adminCards?.totalUsers ?? employees.length;
  const activeTeamsDisplay = adminCards?.activeTeams ?? 0;
  const rolesDisplay = adminCards?.roles ?? 0;
  // Count the real department list; the server figure only counts names typed on employee profiles.
  const departmentsDisplay = adminDepartments.filter((dept) => dept.isActive).length;
  const addedThisMonth = adminCards?.usersAddedThisMonth ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
      <DashboardHero
        variant="slate"
        chips={
          <>
            <HeroChip>
              <CalendarDays className="h-3.5 w-3.5" />
              {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
            </HeroChip>
          </>
        }
        title="Admin & system"
        subtitle="Manage users, roles, teams and system settings from one place."
        actions={
          <div className="flex flex-wrap gap-2">
            <HeroButton onClick={() => createPerson("user")}>
              <UserPlus className="h-3.5 w-3.5" />
              Add user
            </HeroButton>
            <HeroButton variant="ghost" onClick={() => setActiveTab("roles")}>
              <Shield className="h-3.5 w-3.5" />
              Roles &amp; permissions
            </HeroButton>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KPICard
          accent="indigo"
          icon={<Users className="h-4 w-4" />}
          label="Total Users"
          value={adminCardsLoading && adminCards == null ? "" : String(totalUsersDisplay)}
          change={addedThisMonth > 0 ? `+${addedThisMonth} this month` : undefined}
          changeType={addedThisMonth > 0 ? "up" : undefined}
        >
          {adminCardsLoading && adminCards == null ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="violet"
          icon={<Layers className="h-4 w-4" />}
          label="Active Teams"
          value={adminCardsLoading && adminCards == null ? "" : String(activeTeamsDisplay)}
        >
          {adminCardsLoading && adminCards == null ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="amber"
          icon={<Shield className="h-4 w-4" />}
          label="Roles"
          value={adminCardsLoading && adminCards == null ? "" : String(rolesDisplay)}
        >
          {adminCardsLoading && adminCards == null ? <ShimmerValue /> : null}
        </KPICard>
        <KPICard
          accent="emerald"
          icon={<Building2 className="h-4 w-4" />}
          label="Departments"
          value={adminCardsLoading && adminCards == null ? "" : String(departmentsDisplay)}
        >
          {adminCardsLoading && adminCards == null ? <ShimmerValue /> : null}
        </KPICard>
      </div>

      <Panel className="p-0">
        <PanelBody className="flex flex-wrap gap-1.5 py-2.5">
          {(
            [
              { key: "users" as SysTab, label: "Users", icon: Users },
              { key: "roles" as SysTab, label: "Roles & Permissions", icon: Shield },
              { key: "teams" as SysTab, label: "Teams & Departments", icon: Building2 },
              { key: "settings" as SysTab, label: "System Settings", icon: Settings2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-[12px] font-semibold transition-colors ${
                  active
                    ? "border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                    : "border-transparent text-muted-foreground hover:border-border hover:bg-muted/50 hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.key === "users" && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? "bg-white/25 text-white" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {employees.length}
                  </span>
                )}
              </button>
            );
          })}
        </PanelBody>
      </Panel>

      {activeTab === "users" && (
        <Panel className="p-0">
          <div className="flex flex-col gap-3 border-b border-border/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Users className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tracking-tight text-foreground">
                    User Management
                  </span>
                  <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    {filteredUsers.length}
                    {searchTerm ? ` of ${employees.length}` : ""}
                  </span>
                </div>
                <p className="text-[12px] text-muted-foreground">Everyone in the company, with role and hourly cost</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="search-field flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 transition-colors">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search by name, role, dept…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-48 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
                />
                {searchTerm ? (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="text-sm leading-none text-muted-foreground hover:text-foreground"
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => createPerson("user")}
                className="flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
              >
                <UserPlus className="h-4 w-4" />
                Add user
              </button>
            </div>
          </div>

          <PanelBody>
          <div className="h-[360px] overflow-auto -mx-1">
            <table className="w-full border-collapse text-[13px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-muted">
                  {["", "ID", "Name", "Role", "Dept", "Base/hr", "Overhead/hr", "Total/hr", "Status", ""].map((h, i) => (
                    <th key={i} className={`whitespace-nowrap border-b border-border px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground ${i >= 5 && i <= 7 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {usersLoading && !employees.length ? (
                  <tr>
                    <td colSpan={10} className="p-0">
                      <TableShimmer rows={6} />
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 h-[300px] text-center text-[13px] text-muted-foreground align-middle">
                      {searchTerm
                        ? `No users match "${searchTerm}"`
                        : "No users found."}
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((employee) => {
                    const inactive = employee.accountActive === false;
                    const total =
                      employee.hourlyRate ||
                      (employee.remuneration ?? 0) + (employee.otherOverheads ?? 0);
                    return (
                      <tr
                        key={employee.id}
                        className="border-b border-border/40 transition-colors last:border-0 hover:bg-muted/40"
                      >
                        <td className="px-3 py-2.5">
                          <AvatarCircle initials={initialsOfName(employee.name)} size={28} />
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[12px] text-muted-foreground">{employee.id}</td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/app/employees/${employee.id}`)}
                            className="text-left font-semibold text-foreground hover:underline"
                          >
                            {employee.name}
                          </button>
                          {employee.email && <div className="text-[12px] text-muted-foreground">{employee.email}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-foreground">{roleOf(employee) || "–"}</td>
                        <td className="px-3 py-2.5 text-foreground">{employee.department || "Unassigned"}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-foreground">{money(employee.remuneration)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-foreground">{money(employee.otherOverheads)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-foreground">{money(total)}</td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={inactive ? "inactive" : "active"} />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-1.5">
                            {inactive ? (
                              <button
                                type="button"
                                disabled={actions.changingActive}
                                onClick={() => void actions.setActive(employee, true).then((saved) => saved && refreshCards())}
                                className="rounded border border-border px-2.5 py-1 text-[12px] font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60"
                              >
                                Reactivate
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEditing(employee)}
                                  className="rounded border border-border px-2.5 py-1 text-[12px] font-medium text-foreground transition-colors hover:bg-muted"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeactivating(employee)}
                                  className="rounded border border-destructive/30 px-2.5 py-1 text-[12px] font-medium text-destructive transition-colors hover:bg-destructive/10"
                                >
                                  Deactivate
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 text-[12px] text-muted-foreground">
            Showing {filteredUsers.length} of {employees.length} users
          </div>
          </PanelBody>
        </Panel>
      )}

      {activeTab === "roles" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel className="p-0">
            <SectionHeader
              title="Roles"
              description="Select a role to preview its grants"
              count={liveRoles.length}
              actionLabel="+ Add Role"
              action={() => navigate("/app/settings/roles/new")}
              icon={<Shield className="h-4 w-4" />}
              flush
            />
            <PanelBody>
            <div className="max-h-[min(28rem,55vh)] overflow-y-auto pr-1 -mr-1">
              {rolesLoading && liveRoles.length === 0 ? (
                <div className="space-y-2 py-1">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3 py-2.5">
                      <div className="h-8 w-1 animate-pulse rounded-full bg-indigo-100" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 w-36 animate-pulse rounded bg-indigo-100/80" />
                        <div className="h-2.5 w-48 animate-pulse rounded bg-indigo-100/50" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : liveRoles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-indigo-200/80 bg-indigo-50/30 py-8 text-center text-[13px] text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80">
                  No roles yet. Add one in Settings, Roles.
                </div>
              ) : (
                liveRoles.map((role, idx) => {
                  const userCount = usersByRole.get(role.roleName.trim().toLowerCase()) ?? 0;
                  const selected = role.roleId === selectedRoleId;
                  return (
                    <div
                      key={role.roleId}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedRoleId(role.roleId)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedRoleId(role.roleId);
                        }
                      }}
                      className={`flex w-full cursor-pointer items-center gap-3 border-b border-border/50 py-2.5 text-left transition-colors last:border-0 ${
                        selected
                          ? "-mx-1 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 px-2"
                          : "hover:bg-muted/40"
                      }`}
                    >
                      <div
                        className={`h-8 w-1 rounded-full ${ROLE_COLOR_CLASSES[idx % ROLE_COLOR_CLASSES.length]}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13px] font-semibold text-foreground">
                            {role.roleName}
                          </span>
                          {!role.isActive && (
                            <span className="rounded border border-rose-100 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                              Inactive
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[12px] text-muted-foreground">
                          {rolePermissionSummary(role)}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[12px] font-semibold text-muted-foreground">
                        {userCount} users
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/app/settings/roles/${role.roleId}/edit`);
                        }}
                        className="shrink-0 rounded-lg border border-border px-2.5 py-1 text-[12px] text-muted-foreground hover:bg-muted"
                      >
                        Edit
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            </PanelBody>
          </Panel>
          <Panel className="p-0">
            <SectionHeader
              title="Permission Matrix"
              description="Module grants for the selected role"
              icon={<KeyRound className="h-4 w-4" />}
              flush
            />
            <PanelBody>
            {!selectedRole ? (
              <div className="py-8 text-center text-[13px] text-muted-foreground">
                {rolesLoading ? <PanelShimmer rows={5} /> : "Select a role to preview permissions."}
              </div>
            ) : (
              <>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-[13px] text-muted-foreground">
                    Showing grants for{" "}
                    <span className="font-semibold text-foreground">{selectedRole.roleName}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(`/app/settings/roles/${selectedRole.roleId}/edit`)}
                    className="text-[12px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
                  >
                    {isBuiltInAdminRole(selectedRole.roleName) ? "View in Settings" : "Edit in Settings"}
                  </button>
                </div>
                <div className="max-h-[min(28rem,55vh)] -mx-1 overflow-auto">
                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr>
                        <th className="border-b border-border px-2.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Module
                        </th>
                        {PERMISSION_ACTIONS.map((a) => (
                          <th
                            key={a}
                            className="border-b border-border px-2.5 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                          >
                            {ACTION_SHORT[a].short}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {MATRIX_SECTIONS.map((section) => (
                        <Fragment key={section.id}>
                          <tr>
                            <td
                              colSpan={PERMISSION_ACTIONS.length + 1}
                              className="border-b border-indigo-100 bg-indigo-50/70 dark:bg-indigo-950/40 px-2.5 py-2 text-[10px] font-bold uppercase tracking-widest text-indigo-700 dark:text-indigo-300"
                            >
                              {section.title}
                            </td>
                          </tr>
                          {section.pages.map((page) => {
                            const flags =
                              selectedRolePermissions[page.pageId] ?? defaultActionFlags();
                            const reportRow = page.pageId.startsWith("report:");
                            return (
                              <tr
                                key={page.pageId}
                                className="border-b border-border/40 last:border-0"
                              >
                                <td className="px-2.5 py-2.5 font-semibold text-foreground">
                                  {page.title}
                                </td>
                                {PERMISSION_ACTIONS.map((action) => {
                                  if (reportRow && action !== "view") {
                                    return (
                                      <td
                                        key={action}
                                        className="px-2.5 py-2.5 text-center text-muted-foreground"
                                      >
                                        –
                                      </td>
                                    );
                                  }
                                  const on = Boolean(flags[action]);
                                  return (
                                    <td key={action} className="px-2.5 py-2.5 text-center">
                                      <span
                                        className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                                          on
                                            ? ACTION_SHORT[action].onClass
                                            : "bg-muted text-muted-foreground"
                                        }`}
                                      >
                                        {on ? ACTION_SHORT[action].short : "–"}
                                      </span>
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            </PanelBody>
          </Panel>
        </div>
      )}

      {activeTab === "teams" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel className="p-0">
            <SectionHeader
              title="Departments"
              description="Org units from company settings"
              count={adminDepartments.length}
              actionLabel="+ Add Dept"
              action={() => setAddDeptOpen(true)}
              icon={<Building2 className="h-4 w-4" />}
              flush
            />
            <PanelBody>
            <div className="max-h-[min(24rem,50vh)] -mr-1 overflow-y-auto pr-1">
              {departmentsLoading && adminDepartments.length === 0 ? (
                <div className="space-y-2 py-1">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center gap-3 py-2.5">
                      <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-indigo-100/70" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 w-40 animate-pulse rounded bg-indigo-100/70" />
                        <div className="h-2.5 w-56 animate-pulse rounded bg-indigo-100/50" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : adminDepartments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-indigo-200/80 bg-indigo-50/30 py-8 text-center text-[13px] text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80">
                  No departments yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {adminDepartments.map((dept: AdminDepartmentDto) => {
                    const preview = departmentDetailsPreview(dept.departmentDetailsJson);
                    return (
                      <div
                        key={dept.departmentId}
                        className="flex items-center gap-3 rounded-xl border border-border/50 bg-gradient-to-br from-indigo-50/50 via-card to-card dark:from-indigo-950/30 p-2.5"
                      >
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-base font-semibold text-indigo-700 dark:text-indigo-300"
                          aria-hidden
                        >
                          {dept.departmentName.trim().charAt(0).toUpperCase() || "D"}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className="truncate text-[14px] font-semibold text-foreground"
                            title={dept.departmentName}
                          >
                            {dept.departmentName}
                          </div>
                          <div className="mt-0.5 text-[12px] leading-snug text-muted-foreground">
                            ID {dept.departmentId}
                            {preview ? ` · ${preview}` : ""}
                            {` · ${formatDepartmentDate(dept.createdAt)}`}
                          </div>
                        </div>
                        <StatusBadge status={dept.isActive ? "active" : "on-hold"} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            </PanelBody>
          </Panel>
          <Panel className="p-0">
            <SectionHeader
              title="Teams"
              description="Live teams from Employees"
              count={teamsSorted.length}
              actionLabel="Open Employees"
              action={() => navigate("/app/employees")}
              icon={<Users className="h-4 w-4" />}
              flush
            />
            <PanelBody>
            <div className="max-h-[min(28rem,55vh)] -mr-1 space-y-3 overflow-y-auto pr-1">
              {teamsLoading && teamsSorted.length === 0 ? (
                <div className="space-y-2 py-1">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="space-y-2 rounded-xl border border-border/50 p-3">
                      <div className="h-3.5 w-32 animate-pulse rounded bg-indigo-100/80" />
                      <div className="h-2.5 w-48 animate-pulse rounded bg-indigo-100/50" />
                    </div>
                  ))}
                </div>
              ) : teamsSorted.length === 0 ? (
                <div className="rounded-xl border border-dashed border-indigo-200/80 bg-indigo-50/30 py-8 text-center text-[13px] text-indigo-800/70 dark:border-indigo-800/40 dark:bg-indigo-950/30 dark:text-indigo-300/80">
                  No teams yet. Create them on the Employees page.
                </div>
              ) : (
                teamsSorted.map((team) => {
                  const managerName =
                    team.managerName ||
                    (team.managerId != null
                      ? team.employees.find((e) => e.id === team.managerId)?.name
                      : undefined);
                  const preview = team.employees.slice(0, 6);
                  const extra = Math.max(0, team.employees.length - preview.length);
                  return (
                    <div
                      key={team.teamId ?? team.name}
                      className="rounded-xl border border-border/50 bg-gradient-to-br from-indigo-50/40 via-card to-card dark:from-indigo-950/30 p-3"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[14px] font-semibold text-foreground">
                              {team.name}
                            </span>
                            {team.isActive === false && (
                              <span className="rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                Inactive
                              </span>
                            )}
                          </div>
                          {managerName && (
                            <p className="mt-0.5 text-[12px] text-muted-foreground">
                              Manager:{" "}
                              <span className="font-medium text-foreground">{managerName}</span>
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-md border border-indigo-100 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                            {team.employees.length} members
                          </span>
                          {team.activeCount > 0 && (
                            <span className="rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              {team.activeCount} active
                            </span>
                          )}
                        </div>
                      </div>
                      {team.departments.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1">
                          {team.departments.slice(0, 3).map((d) => (
                            <span
                              key={d}
                              className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                      )}
                      {team.employees.length === 0 ? (
                        <p className="text-[12px] text-muted-foreground">No members</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {preview.map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-1.5"
                            >
                              <AvatarCircle
                                initials={initialsOfName(m.name)}
                                size={24}
                                colorClass="bg-indigo-100 text-indigo-700 dark:text-indigo-300"
                              />
                              <span className="text-[13px] font-medium text-foreground">
                                {m.name}
                              </span>
                            </div>
                          ))}
                          {extra > 0 && (
                            <span className="self-center text-[12px] font-semibold text-muted-foreground">
                              +{extra} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            </PanelBody>
          </Panel>
        </div>
      )}

      {activeTab === "settings" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel className="p-0">
            <SectionHeader
              title="System Configuration"
              description="From Settings, Company Profile"
              icon={<Settings2 className="h-4 w-4" />}
              flush
            />
            <PanelBody>
            <div className="space-y-1">
              {[
                { label: "Company Name", value: companyProfile?.companyName || "Not set" },
                { label: "Default Currency", value: companyProfile?.currency || "Not set" },
                { label: "Default Timezone", value: companyProfile?.timeZone || "Not set" },
                {
                  label: "Week starts on",
                  value:
                    companyProfile?.weekStartsOn != null
                      ? WEEK_DAYS[companyProfile.weekStartsOn] ?? "Not set"
                      : "Not set",
                },
                {
                  label: "Screenshot every",
                  value: companyProfile?.screenshotMinute
                    ? `${companyProfile.screenshotMinute} min`
                    : "Not set",
                },
              ].map((s, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-3 border-b border-border/40 py-2.5 last:border-0"
                >
                  <span className="text-[13px] font-medium text-muted-foreground">{s.label}</span>
                  <div className="min-w-[140px] rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-right text-[13px] font-semibold text-foreground">
                    {s.value}
                  </div>
                </div>
              ))}
            </div>
            </PanelBody>
          </Panel>
        </div>
      )}

      <CreateEmployeeDialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        initialData={editing ? employeeToFormInitialData(editing) : undefined}
        onSave={(payload, portalEmail, portalPassword) => {
          if (!editing) return;
          void actions.save(editing.id, payload, portalEmail, portalPassword).then((saved) => {
            if (!saved) return;
            setEditing(null);
            refreshCards();
          });
        }}
        teamOptions={liveTeams.map((team) => team.name)}
        departmentOptions={adminDepartments.map(({ departmentId, departmentName }) => ({ departmentId, departmentName }))}
        managerOptions={employees.map(({ id, name }) => ({ id, name }))}
        currentEmployeeId={editing?.id}
      />
      <DeactivateEmployeeDialog
        employee={deactivating}
        busy={actions.changingActive}
        onClose={() => setDeactivating(null)}
        onConfirm={(employee) =>
          void actions.setActive(employee, false).then((saved) => {
            if (!saved) return;
            setDeactivating(null);
            refreshCards();
          })
        }
      />
      <DepartmentSheet open={addDeptOpen} onOpenChange={setAddDeptOpen} />
    </div>
  );
}
