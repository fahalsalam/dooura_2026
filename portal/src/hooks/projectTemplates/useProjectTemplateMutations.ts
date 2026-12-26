import { useMutation, useQueryClient } from "react-query";

import {
  projectTemplateApi,
  type ProjectTemplateListRow,
  type ProjectTemplateWriteBody,
} from "@/services/projectTemplateApi";
import { projectTemplateKeys } from "./projectTemplateKeys";

function invalidateProjectTemplateQueries(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: projectTemplateKeys.all });
}

export function usePostProjectTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation((body: ProjectTemplateWriteBody) => projectTemplateApi.postProjectTemplate(body), {
    onSuccess: () => {
      void invalidateProjectTemplateQueries(queryClient);
    },
  });
}

export function usePutProjectTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation(
    ({ projectTemplateId, body }: { projectTemplateId: number; body: ProjectTemplateWriteBody }) =>
      projectTemplateApi.putProjectTemplate(projectTemplateId, body),
    {
      onSuccess: () => {
        void invalidateProjectTemplateQueries(queryClient);
      },
    }
  );
}

/** `DELETE /deleteProjectTemplate?projectTemplateId=…` — invalidates template list and active layout on success. */
export function useDeleteProjectTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation((projectTemplateId: number) => projectTemplateApi.deleteProjectTemplate(projectTemplateId), {
    onSuccess: () => {
      void invalidateProjectTemplateQueries(queryClient);
    },
  });
}

export function useSetActiveProjectTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation(
    async ({ activeId, rows }: { activeId: string; rows: ProjectTemplateListRow[] }) => {
      await Promise.all(
        rows.map((row) => {
          const projectTemplateId = Number.parseInt(row.id, 10);
          if (!Number.isFinite(projectTemplateId)) {
            return Promise.resolve();
          }
          return projectTemplateApi.putProjectTemplate(projectTemplateId, {
            projectJson: row.projectJson,
            isActive: row.id === activeId,
          });
        })
      );
    },
    {
      onSuccess: () => {
        void invalidateProjectTemplateQueries(queryClient);
      },
    }
  );
}
