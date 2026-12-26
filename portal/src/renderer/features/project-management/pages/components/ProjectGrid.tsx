import { ProjectSummary } from "../types";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Star, MoreVertical, Calendar, ListTodo, Lock } from "lucide-react";
import { format } from "date-fns";

interface ProjectGridProps {
    projects: ProjectSummary[];
    onEdit: (project: ProjectSummary) => void;
    onDelete: (project: ProjectSummary) => void;
}

export function ProjectGrid({ projects, onEdit, onDelete }: ProjectGridProps) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4 pb-4">
            {projects.map((project) => (
                <ProjectCard 
                    key={project.id} 
                    project={project} 
                    onEdit={onEdit}
                    onDelete={onDelete}
                />
            ))}
        </div>
    );
}

function ProjectCard({ project, onEdit, onDelete }: { project: ProjectSummary; onEdit: any; onDelete: any }) {
    const isLocked = project.description.includes('locked') || !project.assignees?.some(a => a.id === 1); // Mock logic for lock
    // Or use a specific field if we had one. The image shows a lock icon for some projects.
    // I'll assume no lock logic for now unless I see it in data.
    // Wait, "Grab: Mobile App Redesign" has a Lock icon instead of a Star. 
    // Let's use isPinned for Star.
    
    const priorityColors = {
        Low: "bg-slate-100 text-slate-700 hover:bg-slate-100",
        Medium: "bg-orange-100 text-orange-700 hover:bg-orange-100",
        High: "bg-red-100 text-red-700 hover:bg-red-100",
    };

    const categoryColors = {
        'Website': "bg-green-100 text-green-700 hover:bg-green-100",
        'Mobile app': "bg-purple-100 text-purple-700 hover:bg-purple-100",
        'Social media': "bg-indigo-100 text-indigo-700 hover:bg-indigo-100",
    };
    
    // Fallback color
    const getCategoryColor = (cat: string) => {
        return (categoryColors as any)[cat] || "bg-muted text-foreground hover:bg-muted";
    }

    const statusColors = {
        'active': "bg-indigo-100 text-indigo-700 hover:bg-indigo-100",
        'planning': "bg-yellow-100 text-yellow-700 hover:bg-yellow-100",
        'on-hold': "bg-amber-100 text-amber-700 hover:bg-amber-100",
        'completed': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100",
        'archived': "bg-muted text-foreground hover:bg-muted",
    };

    const getStatusLabel = (status: string) => {
        switch(status) {
            case 'active': return 'In-progress';
            case 'on-hold': return 'Paused';
            default: return status.charAt(0).toUpperCase() + status.slice(1);
        }
    };

    return (
        <Card className="border shadow-sm hover:shadow-md transition-all duration-200 flex flex-col h-full">
            <CardContent className="p-5 flex flex-col h-full gap-5">
                {/* Header */}
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                        {/* Icon based on category? Or just text? Image shows Icon + Text for "Filllo Website"? 
                           Actually "Filllo Website" has a red cloud icon. 
                           "Grab" has a flame icon.
                           "Portfolio" has a globe icon.
                           I'll just put the title for now.
                        */}
                        {/* <div className="p-1.5 rounded bg-red-50">
                            <Globe className="h-4 w-4 text-red-500" />
                        </div> */}
                         {/* Image shows specific icons. I will skip icons for now as I don't have them in data. */}
                        <h3 className="font-bold text-base text-foreground line-clamp-1" title={project.name}>
                            {project.name}
                        </h3>
                    </div>
                    <div className="flex items-center gap-1">
                        {project.isPinned ? (
                            <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
                        ) : (
                            // Check if we need a lock icon. Image has a lock on "Grab" and "Behance".
                            // I'll leave it empty or maybe show a lock if I add an isLocked field.
                             null
                        )}
                        <Button variant="ghost" size="icon" className="h-6 w-6">
                            <MoreVertical className="h-4 w-4 text-muted-foreground" />
                        </Button>
                    </div>
                </div>

                {/* Progress */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                            <ListTodo className="h-3.5 w-3.5" />
                            <span>{project.completedTasks}/{project.totalTasks}</span>
                        </div>
                        <span>({project.progress}% completed)</span>
                    </div>
                    <Progress value={project.progress} className="h-1.5" indicatorClassName="bg-indigo-600" />
                </div>

                {/* Assignees & Deadline */}
                <div className="grid grid-cols-2 gap-4 pt-1">
                    <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">Assigned to:</p>
                        <div className="flex -space-x-2 overflow-hidden">
                            {project.assignees && project.assignees.length > 0 ? (
                                project.assignees.slice(0, 3).map((assignee) => (
                                    <Avatar key={assignee.id} className="inline-block h-6 w-6 ring-2 ring-background">
                                        <AvatarImage src={assignee.avatar} />
                                        <AvatarFallback className="text-[10px] bg-slate-200 text-slate-600">
                                            {assignee.name.charAt(0)}
                                        </AvatarFallback>
                                    </Avatar>
                                ))
                            ) : (
                                <Avatar className="inline-block h-6 w-6 ring-2 ring-background">
                                    <AvatarFallback className="text-[10px]">{project.owner.charAt(0)}</AvatarFallback>
                                </Avatar>
                            )}
                            {project.assignees && project.assignees.length > 3 && (
                                <div className="flex h-6 w-6 items-center justify-center rounded-full ring-2 ring-background bg-muted text-[10px] font-medium text-muted-foreground">
                                    +{project.assignees.length - 3}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">Deadline</p>
                        <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                            <span>
                                {project.dueDate ? format(project.dueDate, "MMM d, yyyy") : "No date"}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Badges */}
                <div className="flex items-center gap-2 flex-wrap mt-auto pt-2">
                    <Badge variant="secondary" className={`rounded-md font-medium ${priorityColors[project.priority] || priorityColors['Low']}`}>
                        {project.priority}
                    </Badge>
                    <Badge variant="secondary" className={`rounded-md font-medium ${getCategoryColor(project.category)}`}>
                        {project.category}
                    </Badge>
                    <Badge variant="secondary" className={`rounded-md font-medium ${(statusColors as any)[project.status]}`}>
                        {getStatusLabel(project.status)}
                    </Badge>
                </div>
            </CardContent>
        </Card>
    );
}

export default ProjectGrid;

