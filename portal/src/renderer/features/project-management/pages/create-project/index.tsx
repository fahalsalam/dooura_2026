import type { ReactNode } from "react";
import { useQuery } from "react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Message, errorText } from "@/components/page/Page";
import { useActiveProjectTemplateLayoutQuery } from "@/hooks/projectTemplates";
import { getProjectSites, setProjectSites } from "@/services/siteService";
import { hasPermission } from "@/utils/permission-utils";
import { useCreateProjectMutation, useUpdateProjectMutation } from "../../api/hooks";
import { fetchCreateProjectEditDetails } from "../../api/projectManagementApi";
import { ProjectFormView } from "./ProjectFormView";
import { fromProject, fromTemplate, parseDetails, toProjectRequest, type ProjectForm } from "./projectForm";

function Boxed({ children }: { children: ReactNode }) {
  return <div className="p-4 md:p-6"><div className="rounded-lg border bg-card">{children}</div></div>;
}

export function FormSkeleton() {
  return (
    <div className="flex max-w-[928px] flex-col gap-4 p-4 md:p-6" aria-label="Loading form">
      <Skeleton className="h-12 w-60" />
      <Skeleton className="h-72 w-full rounded-lg" />
      <Skeleton className="h-72 w-full rounded-lg" />
    </div>
  );
}

/** The project is already saved at this point, so a problem with its sites is reported on its own. */
async function saveSites(projectId: number, siteIds: number[]) {
  try {
    await setProjectSites({ projectId, siteIds });
  } catch (error) {
    toast.error("The project is saved, but its sites are not", { description: errorText(error) });
  }
}

export default function ProjectFormPage({ projectId }: { projectId?: string }) {
  const navigate = useNavigate();
  const allowed = hasPermission("projectmanagement", projectId ? "edit" : "create");
  if (!allowed) {
    return (
      <Boxed>
        <Message
          title={projectId ? "You can't edit projects" : "You can't create projects"}
          description="Ask a company admin to change your role."
          action={{ label: "See all projects", onClick: () => navigate("/app/projects") }}
        />
      </Boxed>
    );
  }
  return projectId ? <EditProject key={projectId} projectId={Number(projectId)} /> : <NewProject />;
}

function NewProject() {
  const navigate = useNavigate();
  const template = useActiveProjectTemplateLayoutQuery(true);
  const create = useCreateProjectMutation();
  // The company's own form decides what is asked, so it has to be here first.
  if (!template.data) return <FormSkeleton />;

  const toList = () => navigate("/app/projects");
  const save = async (form: ProjectForm) => {
    const id = await create.mutateAsync({ ...toProjectRequest(form), columns: [] });
    if (id && form.siteIds.length) await saveSites(id, form.siteIds);
    toast.success(`${form.name.trim()} created`);
    navigate(id ? `/app/projects/${id}/overview` : "/app/projects", { replace: true });
  };
  return <ProjectFormView title="New project" back={{ label: "Projects", go: toList }} onCancel={toList} initial={fromTemplate(template.data)} saveLabel="Create project" onSave={save} />;
}

function EditProject({ projectId }: { projectId: number }) {
  const navigate = useNavigate();
  const update = useUpdateProjectMutation();
  // Never from the cache: saving an older copy would undo what others changed.
  const query = useQuery(
    ["project-form", projectId],
    async () => {
      const [row, sites] = await Promise.all([
        fetchCreateProjectEditDetails(projectId),
        getProjectSites(projectId).then((response) => (response.success ? (response.data ?? []) : null), () => null),
      ]);
      return row && { row, sites };
    },
    { cacheTime: 0, staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false }
  );

  if (query.isLoading) return <FormSkeleton />;
  if (query.error) return <Boxed><Message title="The project could not be loaded" description={errorText(query.error)} action={{ label: "Try again", onClick: () => void query.refetch() }} /></Boxed>;
  if (!query.data) {
    return <Boxed><Message title="This project is not available" description="It may have been deleted." action={{ label: "See all projects", onClick: () => navigate("/app/projects") }} /></Boxed>;
  }

  const { row, sites } = query.data;
  const initial = fromProject(row, (sites ?? []).map((site) => site.siteId));
  const toProject = () => navigate(`/app/projects/${projectId}/overview`);
  const save = async (form: ProjectForm) => {
    await update.mutateAsync({ projectId: String(projectId), payload: toProjectRequest(form, parseDetails(row.detailsJson)) });
    if (sites && form.siteIds.join() !== initial.siteIds.join()) await saveSites(projectId, form.siteIds);
    toast.success("Changes saved");
    toProject();
  };
  return (
    <ProjectFormView
      title="Edit project"
      back={{ label: row.projectName, go: toProject }}
      onCancel={toProject}
      initial={initial}
      stored={initial}
      linkedSites={sites ?? []}
      sitesFailed={!sites}
      saveLabel="Save changes"
      onSave={save}
    />
  );
}
