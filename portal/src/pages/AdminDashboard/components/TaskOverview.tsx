import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Task, TaskOverview as TaskOverviewType } from "../types";
import type { AdminTask } from "@/types/adminTask";
import {
    Clock,
    AlertCircle,
    CheckCircle2,
    User,
    Calendar,
    TrendingUp,
    Flag,
    Play,
} from "lucide-react";

/** Map dashboard Task to AdminTask-like shape for TaskDetailsPage */
function toAdminTaskLike(t: Task): AdminTask {
    const now = new Date();
    return {
        id: t.id,
        title: t.title,
        description: t.description,
        status: t.status as AdminTask["status"],
        priority: t.priority as AdminTask["priority"],
        assigneeId: null,
        assigneeName: t.assignee,
        assigneeEmail: null,
        createdBy: 0,
        createdByName: "Team",
        createdAt: now,
        updatedAt: now,
        dueDate: null,
        estimatedHours: null,
        actualHours: null,
        tags: [],
        notes: "",
        attachments: [],
        timeEntries: [],
        timeAnalytics: {
            taskId: t.id,
            totalTimeSpent: Math.round((t.progress / 100) * 60),
            estimatedTime: 60,
            timeEfficiency: t.progress,
            averageSessionDuration: 30,
            totalSessions: 1,
            timeThisWeek: 0,
            timeToday: 0,
            lastActivity: null,
            isActive: !!t.timerStarted,
        },
    };
}

interface TaskOverviewProps {
    overview: TaskOverviewType;
}

const PRIORITY_STYLES = {
    urgent: "bg-red-100 text-red-700 border-red-200",
    high: "bg-orange-100 text-orange-700 border-orange-200",
    medium: "bg-yellow-100 text-yellow-700 border-yellow-200",
    low: "bg-indigo-100 text-indigo-700 border-indigo-200",
};

const PRIORITY_ICONS = {
    urgent: "ðŸ”¥",
    high: "âš ï¸",
    medium: "ðŸ“Œ",
    low: "ðŸ“‹",
};

const STATUS_STYLES = {
    pending: "bg-muted text-foreground border-border",
    "in-progress": "bg-indigo-100 text-indigo-700 border-indigo-200",
    completed: "bg-green-100 text-green-700 border-green-200",
    overdue: "bg-red-100 text-red-700 border-red-200",
};

function TaskCard({
    task,
    index,
    onTaskClick,
}: {
    task: Task;
    index: number;
    onTaskClick: (task: Task) => void;
}) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            role="button"
            tabIndex={0}
            onClick={() => onTaskClick(task)}
            onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onTaskClick(task);
                }
            }}
            className="rounded-lg border border-border bg-card p-3 hover:shadow-md transition-all duration-300 cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
            <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-base">{PRIORITY_ICONS[task.priority]}</span>
                        <h4 className="font-semibold text-sm text-foreground truncate">
                            {task.title}
                        </h4>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-1">
                        {task.description}
                    </p>
                </div>
                <Badge className={`${PRIORITY_STYLES[task.priority]} text-xs shrink-0`}>
                    {task.priority}
                </Badge>
            </div>

            <div className="space-y-2">
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        <span className="truncate">{task.assignee}</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        <span>{task.dueDate}</span>
                    </div>
                </div>

                {/* Timer status: started (running) vs not started */}
                <div className="flex items-center gap-2 text-xs">
                    {task.timerStarted ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 px-2 py-0.5 font-medium">
                            <span className="relative flex h-1.5 w-1.5">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            </span>
                            Timer running
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <Play className="h-3 w-3" />
                            Timer not started
                        </span>
                    )}
                </div>

                {task.progress > 0 && (
                    <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Progress</span>
                            <span className="font-medium text-foreground">{task.progress}%</span>
                        </div>
                        <Progress value={task.progress} className="h-1.5" />
                    </div>
                )}

                <div className="flex items-center justify-between">
                    <Badge className={`${STATUS_STYLES[task.status]} text-xs`}>
                        {task.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{task.category}</span>
                </div>
            </div>
        </motion.div>
    );
}

export function TaskOverview({ overview }: TaskOverviewProps) {
    const navigate = useNavigate();

    const handleTaskClick = (task: Task) => {
        const taskForDetails = toAdminTaskLike(task);
        navigate(`/app/task-management/${task.id}`, {
            state: { task: taskForDetails, fromDashboard: true },
        });
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Today's Tasks */}
            <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
                <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="p-2 bg-indigo-100 rounded-lg">
                                <Clock className="h-4 w-4 text-indigo-600" />
                            </div>
                            <div>
                                <CardTitle className="text-base font-bold text-foreground">
                                    Today's Tasks
                                </CardTitle>
                                <CardDescription className="text-xs text-muted-foreground">
                                    Tasks scheduled for today
                                </CardDescription>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs font-semibold">
                                {overview.completedToday}/{overview.todayTasks.length}
                            </Badge>
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-2 max-h-[400px] overflow-y-auto">
                    {overview.todayTasks.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center">
                            <CheckCircle2 className="h-12 w-12 text-green-500 mb-2" />
                            <p className="text-sm font-medium text-foreground">All caught up!</p>
                            <p className="text-xs text-muted-foreground">No tasks for today</p>
                        </div>
                    ) : (
                        overview.todayTasks.map((task, index) => (
                            <TaskCard
                                key={task.id}
                                task={task}
                                index={index}
                                onTaskClick={handleTaskClick}
                            />
                        ))
                    )}
                </CardContent>
            </Card>

            {/* Overdue Tasks */}
            <Card className="border shadow-sm hover:shadow-md transition-all duration-300">
                <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="p-2 bg-red-100 rounded-lg">
                                <AlertCircle className="h-4 w-4 text-red-600" />
                            </div>
                            <div>
                                <CardTitle className="text-base font-bold text-foreground">
                                    Overdue Tasks
                                </CardTitle>
                                <CardDescription className="text-xs text-muted-foreground">
                                    Tasks that need immediate attention
                                </CardDescription>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Badge
                                variant="outline"
                                className="text-xs font-semibold bg-red-50 text-red-700 border-red-200"
                            >
                                {overview.overdueCount}
                            </Badge>
                            <Flag className="h-4 w-4 text-red-600" />
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-2 max-h-[400px] overflow-y-auto">
                    {overview.overdueTasks.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center">
                            <TrendingUp className="h-12 w-12 text-green-500 mb-2" />
                            <p className="text-sm font-medium text-foreground">Great work!</p>
                            <p className="text-xs text-muted-foreground">No overdue tasks</p>
                        </div>
                    ) : (
                        overview.overdueTasks.map((task, index) => (
                            <TaskCard
                                key={task.id}
                                task={task}
                                index={index}
                                onTaskClick={handleTaskClick}
                            />
                        ))
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

export default TaskOverview;
