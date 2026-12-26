import { useRef, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Message, Panel } from "@/components/page/Page";
import { RowMenu } from "@/components/page/RowMenu";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useTaskFiles } from "@/hooks/useProjectFiles";
import { TASK_FILE_TYPES, sizeText, taskFileProblem, uploadProblem } from "@/lib/files";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";
import { useAppSelector } from "@/store/hooks";
import type { FileRecordDto } from "@/types/file";

const ALLOWED = "Use an image or a PDF.";

/** Files on the task itself and in its comments. */
export function TaskFiles({ taskId }: { taskId: number }) {
  const isAdmin = useAppSelector(selectIsAdmin);
  const userId = Number(useAppSelector(selectAuthUser)?.userId ?? 0);
  const { query, upload, remove } = useTaskFiles(taskId);
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [toDelete, setToDelete] = useState<FileRecordDto | null>(null);
  const files = query.data ?? [];

  const uploadAll = async (chosen: File[]) => {
    setUploading(true);
    let saved = 0;
    // One request per file, so a refused file does not stop the others.
    for (const file of chosen) {
      try {
        const problem = taskFileProblem(file);
        if (problem) throw new Error(problem);
        await upload.mutateAsync(file);
        saved += 1;
      } catch (error) {
        toast.error(`${file.name} could not be uploaded`, { description: uploadProblem(error, ALLOWED) });
      }
    }
    setUploading(false);
    if (saved) toast.success(saved === 1 ? "File uploaded" : `${saved} files uploaded`);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.fileId);
      toast.success("File deleted");
      setToDelete(null);
    } catch (error) {
      toast.error("The file could not be deleted", { description: uploadProblem(error, ALLOWED) });
    }
  };

  return (
    <Panel title="Files" aside={<Button variant="outline" size="sm" className="shadow-none" disabled={uploading} onClick={() => input.current?.click()}>{uploading ? "Uploading…" : "Upload files"}</Button>}>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={TASK_FILE_TYPES.join(",")}
        onChange={(event) => {
          const chosen = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (chosen.length) void uploadAll(chosen);
        }}
      />
      {query.isLoading ? (
        <div className="px-[18px] pb-5 pt-1.5"><Skeleton className="h-9" /></div>
      ) : query.error ? (
        <Message title="Files could not be loaded" description={uploadProblem(query.error, ALLOWED)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
      ) : files.length === 0 ? (
        <p className="px-[18px] pb-5 pt-1 text-sm text-muted-foreground">No files yet. Images and PDFs can be added.</p>
      ) : (
        <ul className="divide-y px-[18px] pb-3 text-sm">
          {files.map((file) => (
            <li key={file.fileId} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <a href={file.readUrl} target="_blank" rel="noopener noreferrer" className="block truncate font-medium hover:underline">{file.originalName}</a>
                <span className="text-muted-foreground">{sizeText(file.sizeBytes)}, added {format(new Date(file.createdAt), "d MMM yyyy")}</span>
              </span>
              {(isAdmin || file.uploadedByUserId === userId) && (
                <RowMenu label={file.originalName}>
                  <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setToDelete(file)}>Delete</DropdownMenuItem>
                </RowMenu>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete ${toDelete?.originalName ?? "file"}?`}
        description="It is removed for everyone, also from the comment it was added to. This cannot be undone."
        confirmLabel={remove.isLoading ? "Deleting…" : "Delete file"}
        destructive
        loading={remove.isLoading}
        onConfirm={() => void confirmDelete()}
      />
    </Panel>
  );
}
