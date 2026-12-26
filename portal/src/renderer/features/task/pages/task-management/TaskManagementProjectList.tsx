import { useEffect, useState, useMemo } from "react";
import { PageShimmer } from "@/components/ui/content-shimmer";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LayoutGrid, List, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProjectSummary } from "@/renderer/features/project-management/pages/types";
import {
  getStatusConfig,
  getStatusIcon,
  formatDate,
  mapApiProject,
} from "@/renderer/features/project-management/pages/utils";
import { projectApi } from "@/services/projectService";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Eye, Users } from "lucide-react";

const DEFAULT_TASKS_ROUTE_PREFIX = "/app/task-management";

export interface TaskManagementProjectListProps {
  /** Base path for navigation (e.g. `/app/tasks` or `/app/task-management`). */
  routePrefix?: string;
  /** When false, list/table view hides the description line under the project name. */
  showTableProjectDescription?: boolean;
}

export default function TaskManagementProjectList({
  routePrefix = DEFAULT_TASKS_ROUTE_PREFIX,
  showTableProjectDescription = true,
}: TaskManagementProjectListProps) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");

  useEffect(() => {
    setLoading(true);
    projectApi
      .getAllProjects()
      .then((response) => {
        if (response.success && Array.isArray(response.data)) {
          setProjects(response.data.map(mapApiProject));
        } else {
          setProjects([]);
        }
      })
      .catch((error) => {
        console.error("Failed to load task projects:", error);
        setProjects([]);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const filteredProjects = useMemo(() => {
    if (!searchTerm.trim()) return projects;
    const term = searchTerm.toLowerCase();
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(term) ||
        p.owner.toLowerCase().includes(term) ||
        (p.description && p.description.toLowerCase().includes(term))
    );
  }, [projects, searchTerm]);

  const handleOpenProjectTasks = (projectId: string) => {
    navigate(`${routePrefix}/project/${projectId}`);
  };

  if (loading) {
    return (
      <div className="h-full overflow-auto bg-muted/10">
        <PageShimmer cards />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden bg-card pb-2  rounded-2xl">
      {/* Header - same style as ProjectManagement index */}
      <div className="px-6 pb-2 border-b">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight">Tasks</h1>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search projects"
                className="search-field pl-9 w-[250px] bg-background border-input focus-visible:ring-indigo-600"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center border rounded-md p-1 bg-muted/30">
              <Button
                variant={viewMode === "list" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("list")}
                className="h-8 px-3 gap-2 rounded-sm"
              >
                <List className="h-4 w-4" />
                <span className="hidden sm:inline">List</span>
              </Button>
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("grid")}
                className="h-8 px-3 gap-2 rounded-sm"
              >
                <LayoutGrid className="h-4 w-4" />
                <span className="hidden sm:inline">Card</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden px-5 pt-3 bg-muted/10">
        {filteredProjects.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center">
            <p className="text-sm text-muted-foreground">
              {searchTerm ? "No projects match your search." : "No projects yet."}
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="h-full overflow-y-auto pr-2 pb-20">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-3">
              {filteredProjects.map((project) => (
                <ProjectTaskCard
                  key={project.id}
                  project={project}
                  onClick={() => handleOpenProjectTasks(project.id)}
                />
              ))}
            </div>
          </div>
        ) : (
          <Card className="border h-full overflow-hidden flex flex-col">
            <CardContent className="p-0 h-full flex-1 overflow-hidden">
              <div className="overflow-hidden h-full flex flex-col overflow-y-auto">
                <Table>
                  <TableHeader className="sticky top-0 bg-muted">
                    <TableRow className="border-b border-border bg-muted/50">
                      <TableHead className="font-semibold whitespace-nowrap text-foreground text-xs">
                        Project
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
                      <TableHead className="font-semibold whitespace-nowrap text-foreground text-xs">
                        Team
                      </TableHead>
                      <TableHead className="font-semibold whitespace-nowrap text-foreground text-xs">
                        Due Date
                      </TableHead>
                      <TableHead className="text-right font-semibold text-foreground text-xs">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProjects.map((project) => {
                      const statusConfig = getStatusConfig(project.status);
                      const StatusIcon = getStatusIcon(project.status);
                      return (
                        <TableRow
                          key={project.id}
                          className="border-b border-border hover:bg-muted/30 transition-colors cursor-pointer"
                          onClick={() => handleOpenProjectTasks(project.id)}
                        >
                          <TableCell>
                            <div className="font-medium text-[13px] text-foreground">
                              {project.name}
                            </div>
                            {showTableProjectDescription && project.description && (
                              <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                {project.description}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
                                statusConfig?.lightBg ?? "bg-muted",
                                statusConfig?.color ?? "text-muted-foreground"
                              )}
                            >
                              {StatusIcon && <StatusIcon className="h-3 w-3" />}
                              {statusConfig?.label ?? project.status}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className="text-xs font-medium">{project.progress}%</span>
                          </TableCell>
                          <TableCell>
                            <span className="text-xs text-muted-foreground">{project.owner}</span>
                          </TableCell>
                          <TableCell>
                            <span className="text-xs text-muted-foreground">{project.teamSize}</span>
                          </TableCell>
                          <TableCell>
                            <span className="text-xs text-muted-foreground">
                              {project.dueDate ? formatDate(project.dueDate) : "â€”"}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenProjectTasks(project.id);
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function ProjectTaskCard({
  project,
  onClick,
}: {
  project: ProjectSummary;
  onClick: () => void;
}) {
  const statusConfig = getStatusConfig(project.status);
  const StatusIcon = getStatusIcon(project.status);

  return (
    <Card
      className="flex flex-col shadow-sm hover:shadow-md transition-shadow cursor-pointer h-full"
      onClick={onClick}
    >
      <CardHeader className="flex w-full flex-row items-start justify-between space-y-0 pb-1 pt-4 px-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="font-medium text-sm truncate pr-2" title={project.name}>
            {project.name}
          </div>
          {project.description && (
            <p className="text-xs text-muted-foreground line-clamp-2">{project.description}</p>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0 space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
              statusConfig?.lightBg ?? "bg-muted",
              statusConfig?.color ?? "text-muted-foreground"
            )}
          >
            {StatusIcon && <StatusIcon className="h-3 w-3" />}
            {statusConfig?.label ?? project.status}
          </span>
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Users className="h-3.5 w-3.5" /> {project.teamSize}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{project.owner}</span>
          <span>{project.dueDate ? formatDate(project.dueDate) : "â€”"}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium">{project.progress}%</span>
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={(e) => { e.stopPropagation(); onClick(); }}>
            View tasks
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
