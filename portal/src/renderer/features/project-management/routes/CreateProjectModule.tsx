import { useParams } from "react-router-dom";
import ProjectFormPage from "@/renderer/features/project-management/pages/create-project";

export function CreateProjectModule() {
  const { projectId } = useParams<{ projectId: string }>();
  return <ProjectFormPage key={projectId ?? "new"} projectId={projectId} />;
}
