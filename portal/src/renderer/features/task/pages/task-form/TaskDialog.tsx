import { useEffect, useMemo, useRef, useState, type FormEvent, type MutableRefObject } from "react";
import { X } from "lucide-react";
import { useQuery, useQueryClient } from "react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CustomFieldsEditor } from "@/components/form/CustomFieldsEditor";
import { DatePicker } from "@/components/form/DatePicker";
import { Field, focusFirstError, type ControlProps } from "@/components/form/Field";
import { ChecklistInput, RemoveButton, TagsInput } from "@/components/form/ListInput";
import { Picker } from "@/components/form/Picker";
import { Dot, Message, errorText } from "@/components/page/Page";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useUsers } from "@/contexts/UsersContext";
import { taskDetailsQueryKeys } from "@/hooks/useTaskDetailsQuery";
import { boardLists, listForStatus, moveTargets } from "@/lib/board";
import { TASK_FILE_TYPES, sizeText, taskFileProblem, uploadProblem } from "@/lib/files";
import {
  useProjectKanbanColumnsQuery,
  useProjectSummariesQuery,
} from "@/renderer/features/project-management/api/hooks";
import { taskFeatureQueryKeys } from "@/renderer/features/task/api/queryKeys";
import { COMPANY_TASKS_KEY } from "@/services/companyTasks";
import { MY_TASKS_KEY } from "@/services/myTasks";
import { uploadFile } from "@/services/fileService";
import { projectTaskApi } from "@/services/project-task-service";
import { taskDetailsApi } from "@/services/task-details-service";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";
import { useAppSelector } from "@/store/hooks";
import { FILE_SCOPE } from "@/types/file";
import { TASK_PRIORITIES, fromTask, isRequired, newTask, toCreateRequest, toUpdateRequest, validateTask, type TaskForm } from "./taskForm";

interface TaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Business id of the task to edit; left out for a new one. */
  taskId?: string;
  /** Set when the task belongs to the project on screen. */
  project?: { id: string; name: string };
}

/** Everywhere a task is listed. */
const TASK_QUERIES = [
  ["board-tasks"],
  [COMPANY_TASKS_KEY],
  [MY_TASKS_KEY],
  ["my-activity"],
  ["company-overview"],
  ["project-management"],
  taskDetailsQueryKeys.all,
  taskFeatureQueryKeys.all,
  ["admin-tasks"],
  ["project-tasks"],
  ["admin-dashboard-cards"],
  ["team-member-assigned-tasks"],
  ["team-manager-dashboard-cards"],
  ["team-manager-pending-approvals"],
  ["team-manager-team-progress"],
];

/** Side panel for a new task or for editing one. */
export function TaskDialog({ open, onOpenChange, taskId, project }: TaskDialogProps) {
  const [asking, setAsking] = useState(false);
  const isAdmin = useAppSelector(selectIsAdmin);
  const userId = Number(useAppSelector(selectAuthUser)?.userId ?? 0);
  const state = useRef<"clean" | "changed" | "saving">("clean");

  useEffect(() => {
    if (!open) return;
    state.current = "clean";
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (state.current !== "clean") event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [open]);

  const request = (next: boolean) => {
    if (next || state.current === "clean") onOpenChange(next);
    else if (state.current === "changed") setAsking(true);
  };
  const close = () => {
    setAsking(false);
    onOpenChange(false);
  };

  return (
    <>
      <Sheet open={open} onOpenChange={request}>
        <SheetContent className="bottom-0 right-0 top-0 flex w-full flex-col gap-0 p-0 sm:max-w-[560px]">
          <div className="flex items-start gap-3 border-b px-5 py-4">
            <div className="min-w-0 flex-1">
              <SheetTitle className="text-base">{taskId ? "Edit task" : "New task"}</SheetTitle>
              <SheetDescription className="break-words">
                {taskId ? `Task #${taskId}` : project ? `In ${project.name}` : "Add work to one of your projects."}
              </SheetDescription>
            </div>
            <SheetClose asChild>
              <Button type="button" variant="ghost" size="icon" className="-mr-2 -mt-1 h-8 w-8" aria-label="Close"><X /></Button>
            </SheetClose>
          </div>
          {taskId ? <StoredTask taskId={taskId} state={state} onCancel={() => request(false)} onDone={close} /> : (
            <TaskFormBody initial={newTask(project?.id, isAdmin ? 0 : userId)} fixedProject={!!project} state={state} onCancel={() => request(false)} onDone={close} />
          )}
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={taskId ? "Discard your changes?" : "Discard this task?"}
        description="What you entered has not been saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={close}
      />
    </>
  );
}

interface BodyProps {
  state: MutableRefObject<"clean" | "changed" | "saving">;
  onCancel: () => void;
  onDone: () => void;
}

/** Loaded again each time, so the form never starts from old values. */
function StoredTask({ taskId, ...body }: BodyProps & { taskId: string }) {
  const query = useQuery(["task-form", taskId], () => taskDetailsApi.getTaskDetails(taskId), { cacheTime: 0, staleTime: Infinity, retry: 1 });
  if (query.error) {
    return <Message title="The task could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />;
  }
  if (!query.data) {
    return (
      <div className="flex flex-col gap-5 p-5" role="status" aria-label="Loading the task">
        <Skeleton className="h-14" />
        <Skeleton className="h-40" />
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
      </div>
    );
  }
  const { task, subtasks } = query.data;
  const initial = fromTask(task, subtasks);
  return <TaskFormBody {...body} taskId={taskId} initial={initial} people={task.assignee} fixedProject={!!initial.projectId} />;
}

function TaskFormBody({
  initial: given,
  taskId,
  people = [],
  fixedProject,
  state,
  onCancel,
  onDone,
}: BodyProps & {
  initial: TaskForm;
  taskId?: string;
  /** Who the task is assigned to now; they may have left the company. */
  people?: Array<{ id?: string | number; name?: string }>;
  fixedProject: boolean;
}) {
  const [initial] = useState(given);
  const [form, setForm] = useState(initial);
  const [files, setFiles] = useState<File[]>([]);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const root = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const isAdmin = useAppSelector(selectIsAdmin);
  const userId = Number(useAppSelector(selectAuthUser)?.userId ?? 0);
  const { users, loading, loadUsers } = useUsers();

  useEffect(() => void loadUsers(), [loadUsers]);

  const changed = files.length > 0 || JSON.stringify(form) !== JSON.stringify(initial);
  state.current = saving ? "saving" : changed ? "changed" : "clean";

  const set = (part: Partial<TaskForm>) => setForm((current) => ({ ...current, ...part }));
  const before = taskId ? initial : undefined;
  // After the first try, messages follow what is typed.
  const errors = checked ? validateTask(form, before) : {};

  const lists = useProjectKanbanColumnsQuery(form.projectId || undefined);
  const statuses = useMemo(
    () => moveTargets(boardLists(lists.data?.map((list) => ({ id: list.columnId, title: list.title })), [form.status])),
    [lists.data, form.status]
  );
  const userOptions = useMemo(() => {
    const known = users.map((user) => ({ value: String(user.id), label: user.name, hint: user.email }));
    const gone = people.filter((person) => !known.some((option) => option.value === String(person.id)));
    return [...known, ...gone.map((person) => ({ value: String(person.id), label: person.name?.trim() || `Former employee ${person.id}`, hint: undefined }))];
  }, [users, people]);

  const addFiles = (chosen: File[]) => {
    const good = chosen.filter((file) => {
      const problem = taskFileProblem(file);
      if (problem) toast.error(`${file.name} cannot be added`, { description: problem });
      return !problem;
    });
    setFiles((current) => [...current, ...good.filter((file) => !current.some((other) => other.name === file.name && other.size === file.size))]);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setChecked(true);
    if (Object.keys(validateTask(form, before)).length) return focusFirstError(root.current);
    if (taskId && !changed) return onDone();
    setSaving(true);
    let key = taskId;
    try {
      if (taskId) await projectTaskApi.updateTask(taskId, toUpdateRequest(form, initial, userId));
      else key = String(await projectTaskApi.createTask(toCreateRequest(form)));
    } catch (error) {
      toast.error(taskId ? "The task could not be saved" : "The task could not be created", { description: errorText(error) });
      setSaving(false);
      return;
    }
    // The task exists from here on: a refused file must not lead to a second one.
    for (const file of files) {
      try {
        await uploadFile(file, FILE_SCOPE.TaskAttachment, Number(key));
      } catch (error) {
        toast.error(`${file.name} could not be uploaded`, { description: `${uploadProblem(error, "Use an image or a PDF.")} You can add it again on the task's page.`, duration: 10000 });
      }
    }
    for (const queryKey of TASK_QUERIES) void queryClient.invalidateQueries(queryKey);
    if (taskId) toast.success("Task saved");
    else toast.success("Task created", { duration: 8000, action: { label: "Open", onClick: () => navigate(`${isAdmin ? "/app/task-management" : "/app/tasks"}/${key}`) } });
    onDone();
  };

  return (
    <form ref={root} noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <Field label="Name" required error={errors.title}>
          {(control) => <Input {...control} autoFocus={!taskId} maxLength={500} value={form.title} onChange={(event) => set({ title: event.target.value })} className="shadow-none" />}
        </Field>
        {!fixedProject && (
          <Field label="Project" required={isRequired("projectId", before)} error={errors.projectId}>
            {(control) => <ProjectPicker {...control} value={form.projectId} onChange={(projectId) => set({ projectId, status: taskId ? form.status : "to-do" })} />}
          </Field>
        )}
        <Field label="Description" required={isRequired("description", before)} error={errors.description}>
          {(control) => <RichTextEditor {...control} value={form.description} onChange={(description) => set({ description })} placeholder="What has to be done?" />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Status">
            {(control) => (
              <Select value={listForStatus(statuses, form.status) ?? ""} onValueChange={(status) => status && set({ status })}>
                <SelectTrigger {...control} className="shadow-none"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {statuses.map((list) => (
                    <SelectItem key={list.id} value={list.id}><span className="flex items-center gap-2"><Dot className={list.dot} />{list.title}</span></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Priority">
            {(control) => (
              <Select value={form.priority} onValueChange={(priority) => priority && set({ priority })}>
                <SelectTrigger {...control} className="shadow-none"><SelectValue /></SelectTrigger>
                <SelectContent>{TASK_PRIORITIES.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </Field>
          <Field label="Start date" required={isRequired("start", before)} error={errors.start}>{(control) => <DatePicker {...control} value={form.start} onChange={(start) => set({ start })} />}</Field>
          <Field label="Due date" required={isRequired("due", before)} error={errors.due}>{(control) => <DatePicker {...control} min={form.start} value={form.due} onChange={(due) => set({ due })} />}</Field>
          <Field label="Estimated hours" required={isRequired("estimatedHours", before)} error={errors.estimatedHours}>
            {(control) => <Input {...control} type="number" inputMode="decimal" min={0} step="any" value={form.estimatedHours} onChange={(event) => set({ estimatedHours: event.target.value })} className="shadow-none" />}
          </Field>
        </div>
        <Field label="Assignees">
          {(control) => (
            <Picker {...control} multiple clearable options={userOptions} value={form.assigneeIds} onChange={(assigneeIds) => set({ assigneeIds })} placeholder="Nobody yet" searchLabel="Find a person" emptyText="There are no employees to choose from." loading={loading} />
          )}
        </Field>
        <Field label="Tags">{(control) => <TagsInput {...control} value={form.tags} onChange={(tags) => set({ tags })} />}</Field>
        <Field label="Subtasks">
          {(control) => <ChecklistInput {...control} value={form.checklist} onChange={(checklist) => set({ checklist })} placeholder="Add a subtask" />}
        </Field>
        {!taskId && (
          <Field label="Files" hint="Images and PDFs, up to 10 MB each.">
            {(control) => (
              <div className="flex flex-col items-start gap-2">
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  hidden
                  accept={TASK_FILE_TYPES.join(",")}
                  onChange={(event) => {
                    const chosen = Array.from(event.target.files ?? []);
                    // Cleared, so the same file can be chosen again.
                    event.target.value = "";
                    addFiles(chosen);
                  }}
                />
                {files.length > 0 && (
                  <ul className="flex w-full flex-col gap-1 text-sm">
                    {files.map((file) => (
                      <li key={`${file.name}-${file.size}`} className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate">{file.name}</span>
                        <span className="whitespace-nowrap text-muted-foreground">{sizeText(file.size)}</span>
                        <RemoveButton label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((other) => other !== file))} />
                      </li>
                    ))}
                  </ul>
                )}
                <Button {...control} type="button" variant="outline" className="shadow-none" onClick={() => fileInput.current?.click()}>Choose files</Button>
              </div>
            )}
          </Field>
        )}
        <div className="flex flex-col gap-3" role="group" aria-label="Extra fields">
          <p className="text-sm font-medium">Extra fields</p>
          <CustomFieldsEditor fields={form.fields} onChange={(fields) => set({ fields })} errors={errors} />
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t px-5 py-3">
        <Button type="button" variant="outline" className="shadow-none" disabled={saving} onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : taskId ? "Save changes" : "Create task"}</Button>
      </div>
    </form>
  );
}

function ProjectPicker({ value, onChange, ...control }: ControlProps & { value: string; onChange: (id: string) => void }) {
  const query = useProjectSummariesQuery();
  if (query.error) {
    return <Button {...control} type="button" variant="outline" className="justify-start font-normal shadow-none" onClick={() => void query.refetch()}>Projects could not be loaded. Try again</Button>;
  }
  return (
    <Picker
      {...control}
      options={(query.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
      value={value ? [value] : []}
      onChange={([id = ""]) => onChange(id)}
      placeholder={query.isLoading ? "Loading…" : "Choose a project"}
      searchLabel="Find a project"
      emptyText="There are no projects yet."
      loading={query.isLoading}
    />
  );
}
