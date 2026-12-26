import { useMutation, useQuery, useQueryClient } from "react-query";
import { deleteFile, listFiles, uploadFile } from "@/services/fileService";
import { FILE_SCOPE, type FileRecordDto, type FileScope } from "@/types/file";

const usable = (id?: number | null): id is number => typeof id === "number" && id > 0;

/** Files attached to one project or task, with adding and deleting. */
function useAttachedFiles(name: string, scope: FileScope, id?: number | null) {
  const queryClient = useQueryClient();
  const queryKey = [name, id];
  // Waited for: a second refresh is dropped while one is running, and the list would miss a file.
  const onSuccess = () => queryClient.invalidateQueries({ queryKey });
  return {
    query: useQuery<FileRecordDto[]>(queryKey, () => listFiles(scope, id), { enabled: usable(id) }),
    upload: useMutation((file: File) => uploadFile(file, scope, id ?? null), { onSuccess }),
    remove: useMutation((fileId: number) => deleteFile(fileId), { onSuccess }),
  };
}

export const useProjectFiles = (projectId?: number | null) => useAttachedFiles("project-files", FILE_SCOPE.ProjectFile, projectId);
export const useTaskFiles = (taskId?: number | null) => useAttachedFiles("task-files", FILE_SCOPE.TaskAttachment, taskId);
