import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { useNavigate } from "react-router-dom";
import type { ColumnDef, RowSelectionState } from "@tanstack/react-table";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, useTableDensity } from "@/components/page/DataTable";
import { Message, Page, PageHeader, errorText } from "@/components/page/Page";
import { PageTabs } from "@/components/page/PageTabs";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { formatDuration } from "@/lib/formatDuration";
import { TASK_STATUSES, TASK_STATUS_META } from "@/lib/taskStatus";
import { COMPANY_TASKS_KEY, useCompanyTasks, type CompanyTask } from "@/services/companyTasks";
import { TEAM_DAY_KEY, getTeamDay } from "@/services/taskActivity";
import { useQuickCreate } from "@/store/quickCreateStore";
import type { AdminTaskStatus } from "@/types/adminTask";
import { TaskPanel, canChangeStatus, changeTaskStatus, matchesSearch, taskColumns } from "../task-list/taskList";

type TabKey = "all" | "overdue" | AdminTaskStatus;

const PROJECT_LIST_PATH = "/app/task-management/project";

const tabLabel = (tab: TabKey) => (tab === "all" ? "All" : tab === "overdue" ? "Overdue" : TASK_STATUS_META[tab].label);
const inTab = (task: CompanyTask, tab: TabKey) => tab === "all" || (tab === "overdue" ? task.overdue : task.status === tab);
/** Every task in the company, with bulk status changes. Company admins only. */
export default function CompanyTasksPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createTask = useQuickCreate((state) => state.open);
  const density = useTableDensity();
  const query = useCompanyTasks();
  const [params, setParam] = useUrlFilters();
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [saving, setSaving] = useState(false);

  const rawTab = params.get("status") as TabKey | null;
  const tab: TabKey = rawTab && (rawTab === "overdue" || TASK_STATUSES.includes(rawTab as AdminTaskStatus)) ? rawTab : "all";
  const search = params.get("q") ?? "";
  const assignee = params.get("assignee") ?? "";
  const openId = params.get("task");

  const setFilter = (changes: Record<string, string | null>) => {
    // Never leave hidden rows selected for a bulk action.
    setSelection({});
    setParam(changes);
  };

  const tasks = useMemo(() => query.data ?? [], [query.data]);
  const people = useMemo(() => Array.from(new Set(tasks.flatMap((task) => task.assignees))).sort((a, b) => a.localeCompare(b)), [tasks]);
  const matching = useMemo(() => {
    return tasks.filter((task) => (!assignee || task.assignees.includes(assignee)) && matchesSearch(task, search));
  }, [tasks, search, assignee]);
  const shown = useMemo(() => matching.filter((task) => inTab(task, tab)), [matching, tab]);

  // Rework and Cancelled only take up space when there is something in them.
  const tabs = (["all", "overdue", ...TASK_STATUSES] as TabKey[]).filter(
    (key) => key === tab || (key !== "re-work" && key !== "cancelled") || tasks.some((task) => task.status === key)
  );
  const openTask = openId ? tasks.find((task) => String(task.taskId) === openId) : undefined;

  const columns = useMemo<ColumnDef<CompanyTask>[]>(() => {
    const shared = taskColumns<CompanyTask>((task) => setParam({ task: String(task.taskId) }));
    return [
      shared.title,
      shared.project,
      {
        id: "assignee",
        accessorFn: (task) => task.assignees[0],
        sortUndefined: "last",
        header: "Assignee",
        meta: { className: "max-w-0 w-[15%] truncate" },
        cell: ({ row: { original: task } }) =>
          task.assignees.length === 0 ? (
            <span className="text-muted-foreground">Unassigned</span>
          ) : (
            <span title={task.assignees.join(", ")}>
              {task.assignees[0]}
              {task.assignees.length > 1 && <span className="text-muted-foreground"> +{task.assignees.length - 1}</span>}
            </span>
          ),
      },
      shared.status,
      shared.priority,
      shared.due,
    ];
  }, [setParam]);

  const changeStatus = async (targets: CompanyTask[], status: AdminTaskStatus) => {
    setSaving(true);
    await changeTaskStatus(targets, status, () =>
      Promise.all([queryClient.invalidateQueries([COMPANY_TASKS_KEY]), queryClient.invalidateQueries(["company-overview"])])
    );
    setSaving(false);
    setSelection({});
  };

  const selected = shown.filter((task) => selection[String(task.taskId)]);
  const filtered = !!search || !!assignee || tab !== "all";

  return (
    <Page>
      <PageHeader
        title="Tasks"
        description="Everything assigned across the company"
        actions={
          <>
            <Button variant="outline" onClick={() => navigate(PROJECT_LIST_PATH)}>View by project</Button>
            <Button onClick={() => createTask("task")}>New task</Button>
          </>
        }
      />

      <PageTabs
        value={tab}
        onChange={(key) => setFilter({ status: key === "all" ? null : key })}
        tabs={tabs.map((key) => ({ key, label: tabLabel(key), count: matching.filter((task) => inTab(task, key)).length }))}
      />

      <div className="flex min-h-9 flex-wrap items-center gap-2">
        {selected.length > 0 ? (
          <>
            <strong className="mr-1 text-sm font-semibold">{selected.length} selected</strong>
            <Button variant="outline" disabled={saving} onClick={() => void changeStatus(selected, "completed")}>Mark completed</Button>
            <Button variant="outline" disabled={saving} onClick={() => void changeStatus(selected, "on-hold")}>Put on hold</Button>
            <Button variant="ghost" disabled={saving} onClick={() => setSelection({})}>Clear selection</Button>
          </>
        ) : (
          <>
            <Input
              type="search"
              aria-label="Filter tasks"
              placeholder="Filter by name, ID or project"
              value={search}
              onChange={(event) => setFilter({ q: event.target.value })}
              className="w-full shadow-none sm:w-64"
            />
            <Select value={assignee || "all"} onValueChange={(value) => setFilter({ assignee: value === "all" ? null : value })}>
              <SelectTrigger className="w-full shadow-none sm:w-48" aria-label="Assignee"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All assignees</SelectItem>
                {people.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
            <span className="ml-auto text-sm text-muted-foreground">{query.data && `${shown.length} ${shown.length === 1 ? "task" : "tasks"}`}</span>
            <Button variant="outline" className="hidden shadow-none sm:inline-flex" onClick={density.toggle}>{density.label}</Button>
          </>
        )}
      </div>

      {query.error ? (
        <div className="rounded-lg border bg-card">
          <Message title="Tasks could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        </div>
      ) : query.isLoading ? (
        <Skeleton className="h-96 w-full rounded-lg" />
      ) : shown.length === 0 ? (
        <div className="rounded-lg border bg-card">
          {filtered ? (
            <Message title="No tasks match these filters" action={{ label: "Clear filters", onClick: () => setFilter({ q: null, assignee: null, status: null }) }} />
          ) : (
            <Message title="No tasks yet" description="Create the first one and assign it to someone." action={{ label: "New task", onClick: () => createTask("task") }} />
          )}
        </div>
      ) : (
        <DataTable
          label="Tasks"
          columns={columns}
          data={shown}
          getRowId={(task) => String(task.taskId)}
          initialSorting={[{ id: "due", desc: false }]}
          selection={selection}
          onSelectionChange={setSelection}
          canSelect={canChangeStatus}
          rowLabel={(task) => task.title}
          onRowClick={(task) => setParam({ task: String(task.taskId) })}
          activeId={openId}
          compact={density.compact}
          minWidth={900}
        />
      )}

      <Sheet open={!!openTask} onOpenChange={(open) => !open && setParam({ task: null })}>
        <SheetContent className="inset-y-0 bottom-0 right-0 top-0 w-full overflow-y-auto p-0 sm:max-w-[440px]">
          {openTask && <CompanyTaskPanel task={openTask} saving={saving} onStatusChange={(status) => void changeStatus([openTask], status)} />}
        </SheetContent>
      </Sheet>
    </Page>
  );
}

function CompanyTaskPanel({ task, saving, onStatusChange }: { task: CompanyTask; saving: boolean; onStatusChange: (status: AdminTaskStatus) => void }) {
  const today = format(new Date(), "yyyy-MM-dd");
  const team = useQuery([TEAM_DAY_KEY, today], () => getTeamDay(today), { staleTime: 60 * 1000 });
  // Time between the start and end of each block, across everyone who worked on it.
  const seconds = (team.data ?? [])
    .flatMap((person) => person.blocks)
    .filter((block) => block.taskId === String(task.taskId))
    .reduce((sum, block) => sum + (block.end.getTime() - block.start.getTime()) / 1000, 0);

  return (
    <TaskPanel
      task={task}
      saving={saving}
      path="/app/task-management"
      onStatusChange={onStatusChange}
      assignee={<><dt>Assignee</dt><dd>{task.assignees.join(", ") || "Unassigned"}</dd></>}
      extra={<><dt>Worked today</dt><dd>{team.isLoading ? "…" : team.error ? "Not available" : seconds ? formatDuration(seconds) : "None"}</dd></>}
    />
  );
}
