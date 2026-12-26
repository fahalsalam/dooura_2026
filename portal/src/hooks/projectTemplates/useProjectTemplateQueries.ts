import { useQuery } from "react-query";

import { projectTemplateApi } from "@/services/projectTemplateApi";
import { projectTemplateKeys } from "./projectTemplateKeys";

export function useProjectTemplatesListQuery() {
  return useQuery(projectTemplateKeys.lists(), () => projectTemplateApi.getProjectTemplates(), {
    refetchOnWindowFocus: true,
  });
}

/** Merged layout for the create-project screen (from `GET /getActiveProjectTemplates`). */
export function useActiveProjectTemplateLayoutQuery(enabled: boolean) {
  return useQuery(
    projectTemplateKeys.activeLayout(),
    () => projectTemplateApi.getActiveTemplateLayoutForNewProject(),
    {
      enabled,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    }
  );
}

export function useProjectTemplateDetailQuery(templateId: string | undefined) {
  const id = templateId ?? "";
  return useQuery(
    projectTemplateKeys.detail(id),
    () => projectTemplateApi.getTemplateRecordById(id),
    {
      enabled: Boolean(id && id !== "new"),
    }
  );
}
