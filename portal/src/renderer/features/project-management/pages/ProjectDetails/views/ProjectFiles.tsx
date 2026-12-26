import { useMemo, useRef, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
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
import { DataTable, RowLink } from "@/components/page/DataTable";
import { Message } from "@/components/page/Page";
import { RowMenu } from "@/components/page/RowMenu";
import { useProjectFiles } from "@/hooks/useProjectFiles";
import { sizeText, uploadProblem } from "@/lib/files";
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";
import type { FileRecordDto } from "@/types/file";
import { useProject } from "../../ProjectDetails";

const reason = (error: unknown) => uploadProblem(error, "Use an image, PDF, Word, Excel, CSV or text file.");
const typeText = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? "File").toUpperCase();

const open = (file: FileRecordDto) => window.open(file.readUrl, "_blank", "noopener,noreferrer");

export default function ProjectFiles() {
  const { project, isAdmin, canEditProject } = useProject();
  const userId = Number(useAppSelector(selectAuthUser)?.userId ?? 0);
  const deletesAny = isAdmin || canEditProject;
  const projectId = Number(project.id);
  const { query, upload, remove } = useProjectFiles(projectId);
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [toDelete, setToDelete] = useState<FileRecordDto | null>(null);
  const files = query.data ?? [];

  const uploadAll = async (chosen: File[]) => {
    if (chosen.length === 0) return;
    setUploading(true);
    let saved = 0;
    // One request per file, so a refused file does not stop the others.
    for (const file of chosen) {
      try {
        await upload.mutateAsync(file);
        saved += 1;
      } catch (error) {
        toast.error(`${file.name} could not be uploaded`, { description: reason(error) });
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
      toast.error("The file could not be deleted", { description: reason(error) });
    }
  };

  const columns = useMemo<ColumnDef<FileRecordDto>[]>(
    () => [
      {
        id: "name",
        accessorFn: (file) => file.originalName.toLowerCase(),
        header: "Name",
        meta: { className: "max-w-0 w-[55%]" },
        cell: ({ row }) => <RowLink onClick={() => open(row.original)}>{row.original.originalName}</RowLink>,
      },
      { id: "type", accessorFn: (file) => typeText(file.originalName), header: "Type", cell: ({ getValue }) => String(getValue()) },
      { id: "size", accessorFn: (file) => file.sizeBytes, header: "Size", meta: { className: "whitespace-nowrap tabular-nums" }, cell: ({ row }) => sizeText(row.original.sizeBytes) },
      {
        id: "added",
        accessorFn: (file) => new Date(file.createdAt).getTime(),
        header: "Added",
        meta: { className: "whitespace-nowrap" },
        cell: ({ row }) => format(new Date(row.original.createdAt), "d MMM yyyy"),
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="sr-only">Actions</span>,
        meta: { className: "w-12" },
        cell: ({ row: { original: file } }) => (
          <RowMenu label={file.originalName}>
            <DropdownMenuItem onSelect={() => open(file)}>Open</DropdownMenuItem>
            {(deletesAny || file.uploadedByUserId === userId) && (
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setToDelete(file)}>Delete</DropdownMenuItem>
            )}
          </RowMenu>
        ),
      },
    ],
    [deletesAny, userId]
  );

  const choose = () => input.current?.click();

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          const chosen = Array.from(event.target.files ?? []);
          // Cleared, so the same file can be chosen again.
          event.target.value = "";
          void uploadAll(chosen);
        }}
      />
      {files.length > 0 && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{files.length} {files.length === 1 ? "file" : "files"}</span>
          <Button variant="outline" className="ml-auto shadow-none" disabled={uploading} onClick={choose}>{uploading ? "Uploading…" : "Upload files"}</Button>
        </div>
      )}
      {query.isLoading ? (
        <Skeleton className="h-72 w-full rounded-lg" />
      ) : query.error || files.length === 0 ? (
        <div className="rounded-lg border bg-card">
          {query.error ? (
            <Message title="Files could not be loaded" description={reason(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} />
          ) : (
            <Message title="No files yet" description="Upload documents and images everyone on the project needs." action={{ label: uploading ? "Uploading…" : "Upload files", onClick: choose }} />
          )}
        </div>
      ) : (
        <DataTable label="Project files" columns={columns} data={files} getRowId={(file) => String(file.fileId)} initialSorting={[{ id: "added", desc: true }]} minWidth={620} />
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(next) => !next && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="break-words">Delete {toDelete?.originalName}?</AlertDialogTitle>
            <AlertDialogDescription>It is removed for everyone on the project. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isLoading}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={remove.isLoading} onClick={() => void confirmDelete()}>{remove.isLoading ? "Deleting…" : "Delete file"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
