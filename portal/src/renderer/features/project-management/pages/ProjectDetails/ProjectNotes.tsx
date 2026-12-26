import { useState } from "react";
import { format } from "date-fns";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Panel, errorText } from "@/components/page/Page";
import { RowMenu } from "@/components/page/RowMenu";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";
import { useAddProjectNoteMutation, useDeleteProjectNoteMutation, useProjectNotesQuery, useUpdateProjectNoteMutation } from "../../api/hooks";
import type { ProjectNote } from "./types";

const MAX = 4000;

function NoteForm({ label, text = "", saving, onSave, onCancel }: { label: string; text?: string; saving: boolean; onSave: (text: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(text);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (draft.trim()) onSave(draft);
      }}
    >
      <Textarea aria-label={label} autoFocus rows={4} maxLength={MAX} value={draft} onChange={(event) => setDraft(event.target.value)} className="shadow-none" />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" className="text-sm" disabled={saving} onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" className="text-sm" disabled={saving || !draft.trim()}>{saving ? "Saving…" : "Save note"}</Button>
      </div>
    </form>
  );
}

export function ProjectNotes({ projectId, isAdmin }: { projectId: string; isAdmin: boolean }) {
  const userId = Number(useAppSelector(selectAuthUser)?.userId ?? 0);
  const query = useProjectNotesQuery(projectId);
  const add = useAddProjectNoteMutation(projectId);
  const update = useUpdateProjectNoteMutation(projectId);
  const remove = useDeleteProjectNoteMutation(projectId);
  const [open, setOpen] = useState<"new" | string | null>(null);
  const [toDelete, setToDelete] = useState<ProjectNote | null>(null);
  const [all, setAll] = useState(false);
  const notes = query.data ?? [];

  const save = async (text: string, noteId?: string) => {
    try {
      if (noteId) await update.mutateAsync({ noteId, text });
      else await add.mutateAsync(text);
      setOpen(null);
      toast.success("Note saved");
    } catch (error) {
      toast.error("The note could not be saved", { description: errorText(error) });
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      setToDelete(null);
      toast.success("Note deleted");
    } catch (error) {
      toast.error("The note could not be deleted", { description: errorText(error) });
    }
  };

  return (
    <Panel
      title="Notes"
      aside={open !== "new" && !query.error && <Button variant="ghost" size="sm" className="-mr-2 text-sm" onClick={() => setOpen("new")}>Add note</Button>}
    >
      <div className="flex flex-col gap-4 px-[18px] pb-5 text-sm">
        {open === "new" && <NoteForm label="New note" saving={add.isLoading} onSave={(text) => void save(text)} onCancel={() => setOpen(null)} />}
        {query.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : query.error ? (
          <p className="text-muted-foreground">
            Notes could not be loaded.{" "}
            <Button variant="link" className="h-auto p-0 text-sm" onClick={() => void query.refetch()}>Try again</Button>
          </p>
        ) : notes.length === 0 ? (
          open !== "new" && <p className="text-muted-foreground">No notes yet. Everyone on the project can read them.</p>
        ) : (
          <ul className="divide-y">
            {(all ? notes : notes.slice(0, 5)).map((note) => (
              <li key={note.id} className="py-3 first:pt-0 last:pb-0">
                {open === note.id ? (
                  <NoteForm label="Edit note" text={note.text} saving={update.isLoading} onSave={(text) => void save(text, note.id)} onCancel={() => setOpen(null)} />
                ) : (
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="whitespace-pre-wrap leading-6 [overflow-wrap:anywhere]">{note.text}</p>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">{note.author}, {format(note.createdAt, "d MMM yyyy, h:mm aaa")}</p>
                    </div>
                    {(isAdmin || note.authorId === userId) && (
                      <RowMenu label={`note by ${note.author}`}>
                        <DropdownMenuItem onSelect={() => setOpen(note.id)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setToDelete(note)}>Delete</DropdownMenuItem>
                      </RowMenu>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {!all && notes.length > 5 && <Button variant="outline" size="sm" className="self-start text-sm" onClick={() => setAll(true)}>Show all {notes.length} notes</Button>}
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(next) => !next && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this note?</AlertDialogTitle>
            <AlertDialogDescription>It is removed for everyone on the project. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isLoading}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={remove.isLoading} onClick={() => void confirmDelete()}>{remove.isLoading ? "Deleting…" : "Delete note"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}
