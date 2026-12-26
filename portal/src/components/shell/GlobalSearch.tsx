import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CircleUserRound, ClipboardList, FolderOpenDot, Search } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";
import { useUsers } from "@/contexts/UsersContext";
import { useAppNavItems } from "@/hooks/useAppNavItems";
import { useCompanyTasks } from "@/services/companyTasks";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";

const LIMIT = 6;

/** Top-bar search (Ctrl+K). Admins search tasks, projects and people; everyone can jump to a page. */
export function GlobalSearch({ onPageChange }: { onPageChange: (page: string) => void }) {
  const navigate = useNavigate();
  const { attemptNavigation } = useUnsavedChanges();
  const isAdmin = useAppSelector(selectIsAdmin);
  const role = useAppSelector(selectAuthUser)?.role;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { sections, otherDashboards } = useAppNavItems(role);
  const tasks = useCompanyTasks(isAdmin && open);
  const { users, loadUsers } = useUsers();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) setQuery("");
    else if (isAdmin && users.length === 0) void loadUsers();
  }, [open, isAdmin, users.length, loadUsers]);

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    const has = (text: string) => text.toLowerCase().includes(q);
    const pages = [...sections.flatMap((section) => section.items), ...otherDashboards].filter((item) => has(item.title));
    if (!isAdmin || !q) return { pages, tasks: [], projects: [], people: [] };
    const all = tasks.data ?? [];
    const projects = new Map<number, string>();
    for (const task of all) {
      if (task.projectId != null && task.projectName && has(task.projectName)) projects.set(task.projectId, task.projectName);
    }
    return {
      pages,
      tasks: all.filter((task) => has(task.title) || String(task.taskId) === q.replace(/^#/, "")).slice(0, LIMIT),
      projects: Array.from(projects, ([id, name]) => ({ id, name })).slice(0, LIMIT),
      people: users.filter((user) => has(user.name ?? "")).slice(0, LIMIT),
    };
  }, [sections, otherDashboards, isAdmin, q, tasks.data, users]);

  const go = (path: string) => {
    setOpen(false);
    attemptNavigation(() => navigate(path));
  };

  const placeholder = isAdmin ? "Search tasks, projects and people" : "Go to a page";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border bg-card px-3 text-left text-sm text-muted-foreground transition-colors hover:border-neutral-mark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-sm"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{placeholder}</span>
        <kbd className="hidden shrink-0 rounded border bg-muted px-1.5 font-sans text-xs sm:block">Ctrl K</kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description={placeholder} shouldFilter={false}>
        <CommandInput value={query} onValueChange={setQuery} placeholder={placeholder} />
        <CommandList>
          <CommandEmpty>{tasks.isLoading ? "Searching…" : `Nothing matches "${query}"`}</CommandEmpty>
          {results.tasks.length > 0 && (
            <CommandGroup heading="Tasks">
              {results.tasks.map((task) => (
                <CommandItem key={task.taskId} value={`task-${task.taskId}`} onSelect={() => go(`/app/task-management?task=${task.taskId}`)}>
                  <ClipboardList />
                  <span className="min-w-0 flex-1 truncate">{task.title}</span>
                  <span className="shrink-0 text-muted-foreground">{task.projectName ?? `#${task.taskId}`}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {results.projects.length > 0 && (
            <CommandGroup heading="Projects">
              {results.projects.map((project) => (
                <CommandItem key={project.id} value={`project-${project.id}`} onSelect={() => go(`/app/projects/${project.id}`)}>
                  <FolderOpenDot />
                  <span className="truncate">{project.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {results.people.length > 0 && (
            <CommandGroup heading="People">
              {results.people.map((user) => (
                <CommandItem key={user.id} value={`person-${user.id}`} onSelect={() => go(`/app/reports/task-activity?person=u:${user.id}`)}>
                  <CircleUserRound />
                  <span className="min-w-0 flex-1 truncate">{user.name}</span>
                  <span className="shrink-0 text-muted-foreground">Today's activity</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {results.pages.length > 0 && (
            <CommandGroup heading="Pages">
              {results.pages.map((item) => (
                <CommandItem
                  key={item.href}
                  value={`page-${item.href}`}
                  onSelect={() => {
                    setOpen(false);
                    onPageChange(item.href);
                  }}
                >
                  <item.icon />
                  {item.title}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
