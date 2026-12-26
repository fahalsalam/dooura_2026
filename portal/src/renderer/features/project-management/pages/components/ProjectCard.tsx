import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Star,
  MoreVertical,
  Calendar,
  ListTodo,
  Eye,
  Edit,
  Trash2,
  Pin,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ProjectSummary } from "../types";
import { formatDate } from "../utils";

interface ProjectCardProps {
  project: ProjectSummary;
  onEdit?: (project: ProjectSummary) => void;
  onDelete?: (project: ProjectSummary) => void;
  onTogglePin?: (project: ProjectSummary) => void;
}

export default function ProjectCard({
  project,
  onEdit,
  onDelete,
  onTogglePin,
}: ProjectCardProps) {
  const navigate = useNavigate();

  const handleCardClick = () => {
    navigate(`/app/projects/${project.id}/overview`);
  };

  const handleViewProject = () => {
    navigate(`/app/projects/${project.id}`);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case "high":
        return "bg-orange-100 text-[11px] font-medium   text-orange-700 hover:bg-orange-100/80 border-none";
      case "medium":
        return "bg-muted text-[11px] font-medium  text-foreground hover:bg-muted/80 border-none";
      case "low":
        return "bg-green-100 text-[11px] font-medium  text-green-700 hover:bg-green-100/80 border-none";
      default:
        return "bg-muted text-[11px] font-medium  text-foreground hover:bg-muted/80 border-none";
    }
  };

  const getCategoryColor = (category: string) => {
    // Just using a generic green style for category based on image
    return "bg-green-50 text-green-700 hover:bg-green-50/80 border-none font-medium text-[11px]";
  };

  const getStatusColor = (status: string) => {
    // Logic based on "In-progress" usually being blue-ish
    if (status === "active" || status.toLowerCase().includes("progress")) {
      return "bg-indigo-50 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50/80 border-none";
    }
    if (status === "paused" || status === "on-hold") {
      return "bg-yellow-50 text-[11px] font-medium text-yellow-700 hover:bg-yellow-50/80 border-none";
    }
    if (status === "completed") {
      return "bg-green-50 text-[11px] font-medium text-green-700 hover:bg-green-50/80 border-none";
    }
    return "bg-muted text-[11px] font-medium text-foreground hover:bg-muted/80 border-none";
  };

  return (
    <Card 
      className="flex flex-col items-center h-full shadow-sm hover:shadow-md transition-shadow duration-200 cursor-pointer"
      onClick={handleCardClick}
    >
      <CardHeader className="flex w-full flex-row items-start justify-between space-y-0 pb-1 pt-4  px-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div
            className="font-medium text-sm  truncate pr-2"
            title={project.name}
          >
            {project.name}
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {project.isPinned && (
            <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
          )}
          <div
            className="flex items-center"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 -mr-2"
                  aria-label="Project actions"
                >
                  <MoreVertical className="h-4 w-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleViewProject}>
                  <Eye className="h-4 w-4 mr-2" />
                  View
                </DropdownMenuItem>
                {onEdit && (
                  <DropdownMenuItem onClick={() => onEdit(project)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </DropdownMenuItem>
                )}
                {onTogglePin && (
                  <DropdownMenuItem onClick={() => onTogglePin(project)}>
                    <Pin className="h-4 w-4 mr-2" />
                    {project.isPinned ? "Unpin Project" : "Pin Project"}
                  </DropdownMenuItem>
                )}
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
        </div>
      </CardHeader>
      <hr className="w-[90%] mb-2" />
      <CardContent className="px-4 w-full py-2 flex-1 flex flex-col gap-4">
        {/* Progress Section */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <ListTodo className="h-3.5 w-3.5" />
              <span>
                {project.completedTasks}/{project.totalTasks}
              </span>
            </div>
            <span>({project.progress}% completed)</span>
          </div>
          <Progress
            value={project.progress}
            className="h-1.5 bg-indigo-100 [&>div]:bg-indigo-600"
          />
        </div>

        {/* Meta Info Grid */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="space-y-1.5">
            <div className="text-[11px] text-muted-foreground">
              Assigned to:
            </div>
            <div className="flex -space-x-2">
              {project.assignees && project.assignees.length > 0 ? (
                project.assignees.slice(0, 3).map((assignee) => (
                  <Avatar
                    key={assignee.id}
                    className="h-6 w-6 border-2 border-background"
                  >
                    <AvatarImage src={assignee.avatar} />
                    <AvatarFallback className="text-[10px] bg-muted text-muted-foreground">
                      {assignee.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                ))
              ) : (
                <Avatar className="h-6 w-6 border-2 border-background">
                  <AvatarFallback className="text-[10px]">
                    {project.owner.charAt(0)}
                  </AvatarFallback>
                </Avatar>
              )}
              {project.assignees && project.assignees.length > 3 && (
                <div className="h-6 w-6 rounded-full bg-muted border-2 border-background flex items-center justify-center text-[10px] font-medium text-muted-foreground">
                  +{project.assignees.length - 3}
                </div>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-[11px] text-muted-foreground">Deadline</div>
            <div className="flex items-center gap-1.5 font-medium text-xs">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{formatDate(project.dueDate)}</span>
            </div>
          </div>
        </div>
      </CardContent>
      <CardFooter className="px-4 w-full pb-4 pt-0 flex items-center gap-2 flex-wrap">
        <Badge
          className={getPriorityColor(project.priority)}
          variant="secondary"
        >
          {project.priority}
        </Badge>
        <Badge
          className={getCategoryColor(project.category)}
          variant="secondary"
        >
          {project.category}
        </Badge>
        <Badge className={getStatusColor(project.status)} variant="secondary">
          {/* Map status to display text if needed, or use tags from project */}
          {project.tags?.find((t) => t.toLowerCase() === "in-progress")
            ? "In-progress"
            : project.tags?.find((t) => t.toLowerCase() === "paused")
            ? "Paused"
            : project.status}
        </Badge>
      </CardFooter>
    </Card>
  );
}
