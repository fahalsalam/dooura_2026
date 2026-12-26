import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { ProjectSummary } from "../types";
import { getStatusIcon, getStatusConfig, formatDate } from "../utils";

interface ProjectViewDialogProps {
    project: ProjectSummary | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function ProjectViewDialog({
    project,
    open,
    onOpenChange,
}: ProjectViewDialogProps) {
    if (!project) return null;

    const statusConfig = getStatusConfig(project.status);
    const StatusIcon = getStatusIcon(project.status);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[600px]">
                <DialogHeader>
                    <DialogTitle className="text-lg">{project.name}</DialogTitle>
                    <DialogDescription className="text-xs">
                        Project details and information
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <label className="text-xs font-medium text-muted-foreground">
                            Description
                        </label>
                        <p className="text-sm text-foreground mt-1">
                            {project.description}
                        </p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-medium text-muted-foreground">
                                Status
                            </label>
                            <div className="flex items-center gap-2 mt-1">
                                <StatusIcon className={`h-4 w-4 ${statusConfig.iconColor}`} />
                                <span className="text-sm text-foreground">
                                    {statusConfig.label}
                                </span>
                            </div>
                        </div>
                        <div>
                            <label className="text-xs font-medium text-muted-foreground">
                                Progress
                            </label>
                            <div className="mt-1">
                                <div className="flex items-center justify-between text-xs mb-1">
                                    <span className="text-muted-foreground">
                                        {project.completedTasks}/{project.totalTasks} tasks
                                    </span>
                                    <span className="font-medium text-foreground">
                                        {project.progress}%
                                    </span>
                                </div>
                                <div className="w-full bg-muted rounded-full h-2">
                                    <div
                                        className={`h-2 rounded-full ${statusConfig.bgColor}`}
                                        style={{ width: `${project.progress}%` }}
                                    ></div>
                                </div>
                            </div>
                        </div>
                        <div>
                            <label className="text-xs font-medium text-muted-foreground">
                                Owner
                            </label>
                            <p className="text-sm text-foreground mt-1">{project.owner}</p>
                        </div>
                        <div>
                            <label className="text-xs font-medium text-muted-foreground">
                                Team Size
                            </label>
                            <p className="text-sm text-foreground mt-1">
                                {project.teamSize} members
                            </p>
                        </div>
                        <div>
                            <label className="text-xs font-medium text-muted-foreground">
                                Created
                            </label>
                            <p className="text-sm text-foreground mt-1">
                                {formatDate(project.createdAt)}
                            </p>
                        </div>
                        <div>
                            <label className="text-xs font-medium text-muted-foreground">
                                Due Date
                            </label>
                            <p className="text-sm text-foreground mt-1">
                                {formatDate(project.dueDate)}
                            </p>
                        </div>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)} size="sm">
                        Close
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export default ProjectViewDialog;
