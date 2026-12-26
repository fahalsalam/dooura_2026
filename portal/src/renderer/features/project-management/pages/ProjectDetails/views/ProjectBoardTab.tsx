import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EditListsDialog } from "@/pages/Board/EditListsDialog";
import { ProjectBoard } from "@/pages/Board/ProjectBoard";
import { useProject } from "../../ProjectDetails";

export default function ProjectBoardTab() {
  const { project, board, canEditProject, canEditTasks } = useProject();
  const [editing, setEditing] = useState(false);
  return (
    <>
      <ProjectBoard
        project={project}
        board={board}
        canEdit={canEditTasks}
        actions={canEditProject && !board.isLoading && !board.error && (
          <Button variant="outline" className="shadow-none sm:ml-auto" onClick={() => setEditing(true)}>Edit lists</Button>
        )}
      />
      {editing && <EditListsDialog projectId={project.id} board={board} onClose={() => setEditing(false)} />}
    </>
  );
}
