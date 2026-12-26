import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Eye, Edit, Trash2, Users, MoreVertical, Pin } from "lucide-react";
import { ProjectSummary } from "../types";
import { getStatusIcon, getStatusConfig, formatDate } from "../utils";

interface ProjectTableProps {
  projects: ProjectSummary[];
  onEdit: (project: ProjectSummary) => void;
  onDelete?: (project: ProjectSummary) => void;
  onTogglePin: (project: ProjectSummary) => void;
}

export function ProjectTable({
  projects,
  onEdit,
  onDelete,
  onTogglePin,
}: ProjectTableProps) {
  const navigate = useNavigate();

  const handleViewProject = (projectId: string) => {
    navigate(`/app/projects/${projectId}`);
  };

  return (
    <div className="overflow-hidden h-full flex flex-col    overflow-y-auto">
      <Table className="h-full">
        <TableHeader className="sticky top-0 bg-muted">
          <TableRow className="border-b border-border bg-muted/50">
            <TableHead className="font-semibold whitespace-nowrap text-foreground text-xs">
              Project Details
            </TableHead>
            <TableHead className="font-semibold whitespace-nowrap text-foreground text-xs">
              Status
            </TableHead>
            <TableHead className="font-semibold whitespace-nowrap text-foreground text-xs">
              Progress
            </TableHead>
            <TableHead className="font-semibold whitespace-nowrap text-foreground text-xs">
              Owner
            </TableHead>
            <TableHead className="whitespace-nowrap text-xs font-semibold text-foreground">
              Team
            </TableHead>
            <TableHead className="whitespace-nowrap text-xs font-semibold text-foreground">
              Created
            </TableHead>
            <TableHead className="font-semibold whitespace-nowrap text-foreground text-xs">
              Due Date
            </TableHead>
            <TableHead className="text-right whitespace-nowrap font-semibold text-foreground text-xs">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((project) => {
            const statusConfig = getStatusConfig(project.status);
            const StatusIcon = getStatusIcon(project.status);

            return (
              <TableRow
                key={project.id}
                className="border-b border-border hover:bg-muted/30 transition-colors cursor-pointer"
                onClick={() => handleViewProject(project.id)}
              >
                <TableCell>
                  <div className="space-y-1">
                    <div className="font-medium text-[13px] text-foreground flex items-center gap-1.5">
                      {project.name}
                      {project.isPinned && (
                        <Pin
                          className="h-3.5 w-3.5 text-amber-500 fill-amber-500"
                          aria-label="Pinned project"
                        />
                      )}
                    </div>
                    {project.description && (
                      <div className="text-xs text-muted-foreground line-clamp-1">
                        {project.description}
                      </div>
                    )}
                  </div>
                </TableCell>

                <TableCell>
                  <div className="flex items-center gap-2 px-2 py-1 text-xs font-medium">
                    <div
                      className={`h-2 w-2 rounded-full ${statusConfig.bgColor}`}
                    ></div>
                    <StatusIcon
                      className={`h-3.5 w-3.5 ${statusConfig.iconColor}`}
                    />
                    <span className={statusConfig.color}>
                      {statusConfig.label}
                    </span>
                  </div>
                </TableCell>

                <TableCell>
                  <div className="space-y-1 min-w-[120px]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        {project.completedTasks}/{project.totalTasks}
                      </span>
                      <span className="font-medium text-foreground">
                        {project.progress}%
                      </span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full ${statusConfig.bgColor}`}
                        style={{ width: `${project.progress}%` }}
                      ></div>
                    </div>
                  </div>
                </TableCell>

                <TableCell>
                  <div className="text-[12px] font-medium text-foreground">
                    {project.owner}
                  </div>
                </TableCell>

                <TableCell>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5" />
                    <span>{project.teamSize}</span>
                  </div>
                </TableCell>

                <TableCell>
                  <div className="text-xs text-muted-foreground">
                    {formatDate(project.createdAt)}
                  </div>
                </TableCell>

                <TableCell>
                  <div className="text-xs text-muted-foreground">
                    {formatDate(project.dueDate)}
                  </div>
                </TableCell>

                <TableCell
                  className="text-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-end gap-1">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreVertical className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleViewProject(project.id)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onEdit(project)}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => onTogglePin(project)}
                        >
                          <Pin className="h-4 w-4 mr-2" />
                          {project.isPinned ? "Unpin Project" : "Pin Project"}
                        </DropdownMenuItem>
                        {onDelete && (
                          <DropdownMenuItem
                            onClick={() => onDelete(project)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export default ProjectTable;
