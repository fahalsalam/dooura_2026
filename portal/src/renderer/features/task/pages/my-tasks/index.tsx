import { useMemo, useState } from "react";
import { useQueryClient } from "react-query";
import { useNavigate } from "react-router-dom";
import type { ColumnDef, RowSelectionState } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, useTableDensity } from "@/components/page/DataTable";
import { Message, Page, PageHeader, errorText } from "@/components/page/Page";
import { PageTabs } from "@/components/page/PageTabs";
import { useUrlFilters } from "@/components/page/useUrlFilters";
import { TASK_STATUSES, TASK_STATUS_META, isClosedStatus } from "@/lib/taskStatus";
import { MY_TASKS_KEY, isDueToday, useMyTasks, type MyTask } from "@/services/myTasks";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";
import { useQuickCreate } from "@/store/quickCreateStore";
import type { AdminTaskStatus } from "@/types/adminTask";
import { hasPermission } from "@/utils/permission-utils";
import { TaskPanel, canChangeStatus, changeTaskStatus, matchesSearch, taskColumns } from "../task-list/taskList";

type TabKey = "open" | "today" | "overdue" | "all" | AdminTaskStatus;

const TABS: TabKey[] = ["open", "today", "overdue", ...TASK_STATUSES, "all"];
/** These only take up space when there is something in them. */
const OPTIONAL: TabKey[] = ["re-work", "on-hold", "cancelled"];
const LABELS: Partial<Record<TabKey, string>> = { open: "Open", today: "Due today", overdue: "Overdue", all: "All" };
const tabLabel = (tab: TabKey) => LABELS[tab] ?? TASK_STATUS_META[tab as AdminTaskStatus].label;

function inTab(task: MyTask, tab: TabKey) {
  if (tab === "all") return true;
  if (tab === "open") return !isClosedStatus(task.status);
  if (tab === "today") return isDueToday(task);
  return tab === "overdue" ? task.overdue : task.status === tab;
}

/** The tasks assigned to the signed-in employee. */
export default function MyTasksPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAppSelector(selectAuthUser);
  const createTask = useQuickCreate((state) => state.open);
  const canCreate = hasPermission("taskmanagement", "create", user?.roleContext ?? null);
  const density = useTableDensity();
  const query = useMyTasks();
  const [params, setParam] = useUrlFilters();
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [saving, setSaving] = useState(false);

  const rawTab = params.get("status") as TabKey | null;
  const tab: TabKey = rawTab && TABS.includes(rawTab) ? rawTab : "open";
  const search = params.get("q") ?? "";
  const project = params.get("project") ?? "";
  const openId = params.get("task");

  const setFilter = (changes: Record<string, string | null>) => {
    // Never leave hidden rows selected for a bulk action.
    setSelection({});
    setParam(changes);
  };

  const tasks = useMemo(() => query.tasks ?? [], [query.tasks]);
  const projects = useMemo(() => {
    const names = new Map(tasks.filter((task) => task.projectId != null).map((task) => [String(task.projectId), task.projectName ?? `Project ${task.projectId}`]));
    return [...names].sort((a, b) => a[1].localeCompare(b[1]));
  }, [tasks]);
  const matching = useMemo(
    () => tasks.filter((task) => (!project || String(task.projectId) === project) && matchesSearch(task, search)),
    [tasks, search, project]
  );
  const shown = useMemo(() => matching.filter((task) => inTab(task, tab)), [matching, tab]);
  const tabs = TABS.filter((key) => key === tab || !OPTIONAL.includes(key) || tasks.some((task) => task.status === key));
  const openTask = openId ? tasks.find((task) => String(task.taskId) === openId) : undefined;
  const selected = shown.filter((task) => selection[String(task.taskId)]);

  const columns = useMemo<ColumnDef<MyTask>[]>(() => {
    const shared = taskColumns<MyTask>((task) => setParam({ task: String(task.taskId) }));
    return [shared.title, shared.project, shared.status, shared.priority, shared.due];
  }, [setParam]);

  const changeStatus = async (targets: MyTask[], status: AdminTaskStatus) => {
    setSaving(true);
    await changeTaskStatus(targets, status, () =>
      Promise.all([[MY_TASKS_KEY], ["my-activity"], ["my-hours"], ["board-tasks"]].map((key) => queryClient.invalidateQueries(key)))
    );
    setSaving(false);
    setSelection({});
  };

  return (
    <Page>
      <PageHeader
        title="Tasks"
        description="Everything assigned to you"
        actions={
          <>
            <Button variant="outline" onClick={() => navigate(project ? `/app/board?project=${project}` : "/app/board")}>Open board</Button>
            {canCreate && <Button onClick={() => createTask("task")}>New task</Button>}
          </>
        }
      />

      <PageTabs
        value={tab}
        onChange={(key) => setFilter({ status: key === "open" ? null : key })}
        tabs={tabs.map((key) => ({ key, label: tabLabel(key), count: matching.filter((task) => inTab(task, key)).length }))}
      />

      <div className="flex min-h-9 flex-wrap items-center gap-2">
        {selected.length > 0 ? (
          <>
            <strong className="mr-1 text-sm font-semibold">{selected.length} selected</strong>
            <Button variant="outline" disabled={saving} onClick={() => void changeStatus(selected, "on-review")}>Send to review</Button>
            <Button variant="outline" disabled={saving} onClick={() => void changeStatus(selected, "completed")}>Mark completed</Button>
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
            {(projects.length > 1 || project) && (
              <Select value={project || "all"} onValueChange={(value) => setFilter({ project: value === "all" ? null : value })}>
                <SelectTrigger className="w-full shadow-none sm:w-56" aria-label="Project"><SelectValue placeholder="Project" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All projects</SelectItem>
                  {projects.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <span className="ml-auto text-sm text-muted-foreground">{query.tasks && `${shown.length} ${shown.length === 1 ? "task" : "tasks"}`}</span>
            <Button variant="outline" className="hidden shadow-none sm:inline-flex" onClick={density.toggle}>{density.label}</Button>
          </>
        )}
      </div>

      {query.error ? (
        <div className="rounded-lg border bg-card">
          <Message title="Your tasks could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
        </div>
      ) : !query.tasks ? (
        <Skeleton className="h-96 w-full rounded-lg" />
      ) : shown.length === 0 ? (
        <div className="rounded-lg border bg-card">
          {search || project ? (
            <Message title="No tasks match these filters" action={{ label: "Clear filters", onClick: () => setFilter({ q: null, project: null, status: null }) }} />
          ) : tasks.length === 0 ? (
            <Message title="No tasks yet" description="Tasks appear here as soon as someone assigns one to you." />
          ) : tab === "open" ? (
            <Message title="Nothing open" description="All your tasks are finished." action={{ label: "See all tasks", onClick: () => setFilter({ status: "all" }) }} />
          ) : (
            <Message title={`No tasks under ${tabLabel(tab).toLowerCase()}`} action={{ label: "See open tasks", onClick: () => setFilter({ status: null }) }} />
          )}
        </div>
      ) : (
        <DataTable
          label="Your tasks"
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
          minWidth={760}
        />
      )}

      <Sheet open={!!openTask} onOpenChange={(open) => !open && setParam({ task: null })}>
        <SheetContent className="inset-y-0 bottom-0 right-0 top-0 w-full overflow-y-auto p-0 sm:max-w-[440px]">
          {openTask && <TaskPanel task={openTask} saving={saving} path="/app/tasks" onStatusChange={(status) => void changeStatus([openTask], status)} />}
        </SheetContent>
      </Sheet>
    </Page>
  );
}
