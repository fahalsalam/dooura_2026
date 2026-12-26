import { useQuery } from "react-query";
import { normalizeTaskStatus } from "@/lib/taskStatus";
import { apiService } from "@/services/api";
import type { AdminTaskStatus } from "@/types/adminTask";

export interface EmployeeTask {
  /** Business task id, as used in task page addresses. */
  id: string;
  title: string;
  status: AdminTaskStatus;
  projectId: string | null;
  projectName: string | null;
  dueDate: Date | null;
}

type ApiRow = Record<string, unknown>;

/** The API spells columns as TaskID, taskID or taskId depending on the procedure. */
function read(row: ApiRow, name: string): string | null {
  const key = Object.keys(row).find((candidate) => candidate.toLowerCase() === name);
  const value = key ? row[key] : null;
  return value == null || String(value).trim() === "" ? null : String(value).trim();
}

export function useEmployeeTasks(userId: number | null) {
  return useQuery(
    ["employee-tasks", userId],
    async () => {
      const response = await apiService.authenticatedRequest<{ success: boolean; message?: string; data?: ApiRow[] }>(
        `/getAssignedTasks?userId=${userId}`,
        { method: "GET" }
      );
      if (!response.success) throw new Error(response.message || "The tasks could not be loaded.");
      return (response.data ?? []).map((row): EmployeeTask => {
        const due = read(row, "duedate");
        const projectId = read(row, "projectid");
        return {
          id: read(row, "taskid") ?? "",
          title: read(row, "title") ?? "Untitled task",
          status: normalizeTaskStatus(read(row, "status")),
          projectId: projectId === "0" ? null : projectId,
          projectName: read(row, "projectname"),
          dueDate: due ? new Date(due) : null,
        };
      });
    },
    { enabled: userId != null, staleTime: 30 * 1000 }
  );
}
