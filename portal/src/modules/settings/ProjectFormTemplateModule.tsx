import { Navigate, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { usePostProjectTemplateMutation, useProjectTemplateDetailQuery, usePutProjectTemplateMutation } from "@/hooks/projectTemplates";
import { FormSkeleton } from "@/renderer/features/project-management/pages/create-project";
import { ProjectFormView } from "@/renderer/features/project-management/pages/create-project/ProjectFormView";
import { EMPTY_PROJECT, fromTemplate, toTemplateLayout, type ProjectForm } from "@/renderer/features/project-management/pages/create-project/projectForm";
import type { ProjectFormTemplateRecord } from "@/services/projectFormTemplateService";

const LIST = "/app/settings/forms";

export function ProjectFormTemplateModule() {
  const { templateId = "new" } = useParams<{ templateId: string }>();
  const query = useProjectTemplateDetailQuery(templateId === "new" ? undefined : templateId);
  if (templateId === "new") return <TemplateForm key="new" />;
  if (query.isLoading) return <FormSkeleton />;
  if (!query.data) return <Navigate to={LIST} replace />;
  return <TemplateForm key={query.data.id} record={query.data} />;
}

function TemplateForm({ record }: { record?: ProjectFormTemplateRecord }) {
  const navigate = useNavigate();
  const create = usePostProjectTemplateMutation();
  const update = usePutProjectTemplateMutation();
  const toList = () => navigate(LIST);

  const save = async (form: ProjectForm) => {
    const id = record?.serverTemplateId;
    const body = {
      projectJson: JSON.stringify({ ...(id != null ? { templateId: id } : {}), name: form.name.trim(), layout: toTemplateLayout(form), updatedAt: new Date().toISOString() }),
      isActive: record?.isActive ?? false,
    };
    if (id != null) await update.mutateAsync({ projectTemplateId: id, body });
    else await create.mutateAsync(body);
    toast.success("Template saved");
    toList();
  };

  return (
    <ProjectFormView
      template
      title={record ? "Edit project form" : "New project form"}
      description="What people see when they create a project. It takes effect once the template is active."
      back={{ label: "Forms", go: toList }}
      onCancel={toList}
      initial={record ? fromTemplate(record.layout, record.name) : EMPTY_PROJECT}
      saveLabel="Save template"
      onSave={save}
    />
  );
}
