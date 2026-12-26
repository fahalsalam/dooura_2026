import { useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorText } from "@/components/page/Page";
import { isStatusList, listForStatus, newListId } from "@/lib/board";
import { projectTaskApi } from "@/services/project-task-service";
import type { Board } from "./useBoard";

/** `id` is empty for a list that is being added. */
interface Row {
  key: string;
  id: string;
  title: string;
}

export function EditListsDialog({ projectId, board, onClose }: { projectId: string; board: Board; onClose: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => board.ownLists.map(({ id, title }) => ({ key: id, id, title })));
  const [saving, setSaving] = useState(false);
  const taskCount = (id: string) => board.tasks.filter((task) => listForStatus(board.ownLists, task.rawStatus) === id).length;

  const move = (index: number, by: number) =>
    setRows((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  const names = rows.map((row) => row.title.trim().toLowerCase());
  const problem = names.some((name) => !name) ? "Every list needs a name." : new Set(names).size < names.length ? "Two lists have the same name." : "";

  const save = async () => {
    setSaving(true);
    const taken = [...board.lists.map((list) => list.id), ...rows.map((row) => row.id)];
    const columns = rows.map((row, index) => {
      const columnId = row.id || newListId(row.title, taken);
      taken.push(columnId);
      return { columnId, order: index + 1, title: row.title.trim() };
    });
    try {
      await projectTaskApi.putProjectKanbanColumnsOrder({ projectId: Number(projectId), columns });
      await board.refresh();
      toast.success("Lists saved");
      onClose();
    } catch (error) {
      toast.error("The lists could not be saved", { description: errorText(error) });
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit lists</DialogTitle>
          <DialogDescription>Rename or reorder the lists, or add your own. Lists you added can be removed once they are empty.</DialogDescription>
        </DialogHeader>
        <ul className="-mx-1 flex max-h-[50vh] flex-col gap-2 overflow-y-auto px-1 py-1">
          {rows.map((row, index) => {
            const name = row.title.trim() || "new list";
            const count = row.id ? taskCount(row.id) : 0;
            return (
              <li key={row.key} className="flex items-center gap-1">
                <Input
                  aria-label={`Name of list ${index + 1}`}
                  autoFocus={!row.id}
                  maxLength={60}
                  value={row.title}
                  onChange={(event) => setRows(rows.map((item) => (item === row ? { ...row, title: event.target.value } : item)))}
                  className="mr-1 shadow-none"
                />
                <Button variant="ghost" size="icon" className="shrink-0" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp /></Button>
                <Button variant="ghost" size="icon" className="shrink-0" aria-label={`Move ${name} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)}><ArrowDown /></Button>
                {isStatusList(row.id) ? (
                  <span className="w-9 shrink-0" />
                ) : (
                  <span title={count > 0 ? `Move its ${count === 1 ? "task" : `${count} tasks`} to another list first` : undefined}>
                    <Button variant="ghost" size="icon" className="shrink-0" aria-label={`Remove ${name}`} disabled={count > 0} onClick={() => setRows(rows.filter((item) => item !== row))}><X /></Button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <Button variant="outline" className="self-start shadow-none" onClick={() => setRows([...rows, { key: `new-${Date.now()}`, id: "", title: "" }])}>Add list</Button>
        <DialogFooter className="items-center gap-2 sm:gap-0">
          <p role="status" className="mr-auto text-sm text-muted-foreground">{problem}</p>
          <Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button disabled={saving || !!problem} onClick={() => void save()}>{saving ? "Saving…" : "Save lists"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
