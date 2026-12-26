import React, { useState, useEffect } from "react";
import { Task } from "@/types/task";
import { TaskTimerService } from "@/services/taskTimerService";
import { Button } from "@/components/ui/button";
import {
  Play,
  Pause,
  Calendar,
  Clock,
  User,
  FileText,
  Download,
  Upload,
  MoreVertical,
  Edit3,
  Trash2,
  Share2,
  MessageSquare,
  Paperclip,
  X,
  ArchiveRestore,
} from "lucide-react";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { IconActionButton } from "@/components/shared/IconActionButton";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { toast } from "sonner";
import { useDialogContext } from "@/contexts/DialogContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TaskDetailsModalProps {
  task: Task;
  onClose: () => void;
  onTaskUpdate: (taskId: string, updates: Partial<Task>) => void;
  currentUserId: string;
  currentUserName: string;
  onTimerChange?: () => void; // Callback to notify parent of timer changes
}

// Demo data for comments and attachments
const demoComments = [
  {
    id: "1",
    author: "Swalih",
    avatar: "",
    timestamp: new Date("2025-09-13T10:15:00"),
    text: "<p>Started working on this task. Need to consolidate the time entry procedures.</p>",
  },
  {
    id: "2",
    author: "Rajani",
    avatar: "",
    timestamp: new Date("2025-09-13T11:30:00"),
    text: "<p>Great progress! The API structure looks good. Let me know if you need any help with the database queries.</p>",
  },
];

const demoAttachments = [
  {
    id: "1",
    name: "API_Docs.pdf",
    size: "2.4 MB",
    type: "pdf",
    uploadDate: new Date("2025-09-13T09:00:00"),
  },
];

const demoHistory = [
  {
    action: "Created",
    timestamp: new Date("2025-09-13T09:00:00"),
    user: "Swalih",
  },
  {
    action: "Moved to In Progress",
    timestamp: new Date("2025-09-13T10:10:00"),
    user: "Swalih",
  },
  {
    action: "Timer Started",
    timestamp: new Date("2025-09-13T10:15:00"),
    user: "Swalih",
  },
  {
    action: "Timer Stopped",
    timestamp: new Date("2025-09-13T12:45:00"),
    user: "Swalih",
  },
];

const stripHtml = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Helper function to get priority badge color
const getPriorityBadgeVariant = (priority: string) => {
  switch (priority.toLowerCase()) {
    case "high":
      return "destructive";
    case "medium":
      return "default";
    case "low":
      return "secondary";
    default:
      return "default";
  }
};

export const TaskDetailsModal: React.FC<TaskDetailsModalProps> = ({
  task,
  onClose,
  onTaskUpdate,
  currentUserId,
  currentUserName,
  onTimerChange,
}) => {
  const [elapsedTime, setElapsedTime] = useState(0);
  const [newComment, setNewComment] = useState("");
  const [comments, setComments] = useState(demoComments);
  const [forceUpdate, setForceUpdate] = useState(0);
  const [showReasonDialog, setShowReasonDialog] = useState(false);
  const [stopReason, setStopReason] = useState("");
  const timerService = TaskTimerService.getInstance();
  const { setAnyDialogOpen } = useDialogContext();

  // Update elapsed time every second if timer is running
  useEffect(() => {
    let interval: NodeJS.Timeout;

    console.log(
      "Timer useEffect - task.id:",
      task.id,
      "isActive:",
      timerService.isTimerActive(task.id)
    );

    if (timerService.isTimerActive(task.id)) {
      console.log("Setting up timer interval for task:", task.id);
      interval = setInterval(() => {
        const elapsed = timerService.getElapsedTime(task.id);
        console.log("Timer tick - elapsed:", elapsed);
        setElapsedTime(elapsed);
      }, 1000);
    } else {
      console.log("No active timer for task:", task.id);
      setElapsedTime(0);
    }

    return () => {
      if (interval) {
        console.log("Clearing timer interval for task:", task.id);
        clearInterval(interval);
      }
    };
  }, [task.id, timerService, forceUpdate]);

  const handleTimerToggle = () => {
    console.log("Timer toggle for task:", task.id);
    console.log("Current timer active:", timerService.isTimerActive(task.id));

    if (timerService.isTimerActive(task.id)) {
      // Show reason dialog when stopping timer
      setShowReasonDialog(true);
      setAnyDialogOpen(true);
    } else {
      console.log("Starting timer...");
      const success = timerService.startTimer(
        task.id,
        currentUserId,
        currentUserName
      );
      console.log("Start timer success:", success);

      if (success) {
        const existingDuration = timerService.getTotalTimeSpent(task.id);
        if (existingDuration > 0) {
          toast.success("Timer Resumed", {
            description: `"${
              task.title
            }" timer resumed from ${timerService.formatDuration(
              existingDuration
            )}`,
            duration: 3000,
          });
        } else {
          toast.success("Timer Started", {
            description: `"${task.title}" timer started`,
            duration: 3000,
          });
        }
      } else {
        toast.error("Failed to Start Timer", {
          description: "Could not start the timer. Please try again.",
          duration: 3000,
        });
      }
    }

    // Force re-render to update timer state
    setElapsedTime(0);
    setForceUpdate((prev) => prev + 1);

    // Notify parent component of timer change
    if (onTimerChange) {
      onTimerChange();
    }
  };

  const handleMoveToBacklog = () => {
    onTaskUpdate(task.id, { status: "backlog" });
    toast.info("Moved to backlog", {
      description: `"${task.title}" is now tracked in backlog`,
      duration: 2500,
    });
  };

  const handleStopTimer = () => {
    // Validate that reason is provided
    if (!stopReason.trim()) {
      toast.error("Reason Required", {
        description: "Please provide a reason for stopping the timer.",
        duration: 3000,
      });
      return;
    }

    console.log("TaskDetailsModal Stopping timer with reason:", stopReason);

    // Close dialog first to prevent any state conflicts
    setShowReasonDialog(false);
    setAnyDialogOpen(false);
    const reasonToSave = stopReason;
    setStopReason("");

    const success = timerService.stopTimer(
      task.id,
      currentUserId,
      currentUserName
    );
    console.log("TaskDetailsModal Stop timer success:", success);

    if (success) {
      const totalTime = timerService.getTotalTimeSpent(task.id);
      toast.success("Timer Paused", {
        description: `"${
          task.title
        }" timer paused. Total time: ${timerService.formatDuration(totalTime)}`,
        duration: 3000,
      });

      // Log the stop reason for tracking
      console.log(
        `Timer stopped for task "${task.title}" with reason: ${reasonToSave}`
      );
      // Here you could save the reason to a database or analytics service
    } else {
      toast.error("Failed to Pause Timer", {
        description: "Could not pause the timer. Please try again.",
        duration: 3000,
      });
    }

    // Force re-render to update timer state
    setElapsedTime(0);
    setForceUpdate((prev) => prev + 1);

    // Notify parent component of timer change
    if (onTimerChange) {
      onTimerChange();
    }
  };

  const handleCancelStop = () => {
    setShowReasonDialog(false);
    setAnyDialogOpen(false);
    setStopReason("");
  };

  const handleAddComment = () => {
    if (!stripHtml(newComment)) {
      toast.error("Empty comment", {
        description: "Please add some content before submitting.",
        duration: 2000,
      });
      return;
    }

    const comment = {
      id: Date.now().toString(),
      author: currentUserName,
      avatar: "",
      timestamp: new Date(),
      text: newComment,
    };
    setComments([comment, ...comments]);
    setNewComment("");

    toast.success("Comment Added", {
      description: `Comment added to "${task.title}"`,
      duration: 2000,
    });
  };

  const handleEditorAttachments = (files: FileList) => {
    const names = Array.from(files)
      .map((file) => file.name)
      .join(", ");

    toast.info("Attachment added", {
      description: names.length > 60 ? `${names.slice(0, 60)}â€¦` : names,
      duration: 2000,
    });
  };

  const isTimerActive = timerService.isTimerActive(task.id);
  const totalTimeSpent = timerService.getTotalTimeSpent(task.id);
  const isCommentEmpty = stripHtml(newComment).length === 0;

  console.log("TaskDetailsModal rendering for task:", task.title);
  console.log("Modal should be visible now");
  console.log(
    "Timer state - isActive:",
    isTimerActive,
    "totalTime:",
    totalTimeSpent,
    "elapsed:",
    elapsedTime
  );
  console.log("TimerService instance:", timerService);
  console.log("Current active task ID:", timerService.getCurrentActiveTaskId());

  return (
    <>
      <Dialog open={true} onOpenChange={(open) => !open && onClose()}>
        <DialogContent
          showCloseButton={false}
          className="max-w-7xl flex flex-col
         max-h-[95vh] h-full gap-0 overflow-hidden p-0"
        >
          {/* Professional Header */}
          <div className="sticky top-0  border-b border-border z-10">
            <div className="px-6 pt-4 pb-3">
              <div className="flex items-start justify-between gap-6">
                {/* Left Section - Task Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex-1 min-w-0 mr-6">
                      <h1 className="text-xl font-semibold text-foreground truncate">
                        {task.title}
                      </h1>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-sm">
                    <div
                      className="flex items-center bg-muted
                     py-1 px-3 rounded-lg gap-2 text-muted-foreground"
                    >
                      <User className="h-4 w-4" />
                      <span className="font-medium text-xs">
                        {task.assignee.name}
                      </span>
                    </div>
                    <div
                      className="flex items-center 
                   bg-muted
                     py-1 px-3 rounded-lg  gap-2 text-muted-foreground"
                    >
                      <Clock className="h-4 w-4" />
                      <span className="font-mono font-medium text-foreground">
                        {timerService.formatDuration(totalTimeSpent)}
                        {isTimerActive && (
                          <span className="text-green-600 ml-2 animate-pulse">
                            (+{timerService.formatLiveDuration(elapsedTime)})
                          </span>
                        )}
                      </span>
                    </div>
                    <div
                      className="flex bg-muted
                     py-1 px-3 rounded-lg  items-center gap-2"
                    >
                      <Badge
                        variant={getPriorityBadgeVariant(task.priority)}
                        className="text-xs px-3 py-1 bg-transparent
                         text-foreground shadow-none font-medium"
                      >
                        {task.priority}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Right Section - Actions */}
                <div className="flex  items-center gap-2">
                  <IconActionButton
                    icon={isTimerActive ? Pause : Play}
                    label={isTimerActive ? "Stop timer" : "Start timer"}
                    variant={isTimerActive ? "danger" : "primary"}
                    onClick={handleTimerToggle}
                  />
                  <IconActionButton
                    icon={ArchiveRestore}
                    label="Move to backlog"
                    variant="neutral"
                    onClick={handleMoveToBacklog}
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <IconActionButton
                        icon={MoreVertical}
                        label="More actions"
                        variant="neutral"
                      />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem className="cursor-pointer">
                        <Edit3 className="h-4 w-4 mr-2" />
                        Edit Task
                      </DropdownMenuItem>
                      <DropdownMenuItem className="cursor-pointer">
                        <Share2 className="h-4 w-4 mr-2" />
                        Share
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-red-600 cursor-pointer">
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete Task
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <DialogClose asChild>
                    <IconActionButton
                      icon={X}
                      label="Close details"
                      variant="ghost"
                    />
                  </DialogClose>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content Layout */}
          <div className="flex flex-1 h-full   overflow-hidden">
            {/* Sidebar */}
            <div
              className="w-80 border-r border-border bg-muted
             flex flex-col h-full  overflow-y-auto custom-scrollbar"
            >
              {/* Task Meta Information */}
              <div className="p-4 space-y-2 h-full overflow-y-auto custom-scrollbar ">
                {/* Task Information Card */}
                <Card className="bg-card border border-border shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold text-foreground uppercase tracking-wide">
                      Task Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-4">
                      <div>
                        <div className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
                          Created
                        </div>
                        <div className="text-xs font-semibold text-foreground flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {task.createdDate.toLocaleDateString()}
                        </div>
                      </div>
                      {task.dueDate && (
                        <div>
                          <div className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
                            Due Date
                          </div>
                          <div className="text-xs font-semibold text-foreground flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            {task.dueDate.toLocaleDateString()}
                          </div>
                        </div>
                      )}
                      <div>
                        <div className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
                          Estimated Time
                        </div>
                        <div className="text-xs font-semibold text-foreground flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          4h 30m
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Progress Card */}
                <Card className="bg-card border border-border shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold text-foreground uppercase tracking-wide">
                      Progress
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-muted-foreground">
                          Time Spent
                        </span>
                        <span className="text-xs font-semibold text-foreground">
                          {timerService.formatDuration(totalTimeSpent)}
                        </span>
                      </div>
                      <Progress value={75} className="h-2 bg-muted" />
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {isTimerActive ? "Timer running..." : "Timer paused"}
                        </span>
                        <span className="text-muted-foreground">75%</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Quick Actions */}
                <Card className="bg-card border border-border shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold text-foreground uppercase tracking-wide">
                      Quick Actions
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full justify-start border-border
                    hover:text-foreground text-foreground hover:bg-muted"
                      onClick={() =>
                        onTaskUpdate(task.id, { status: "in-progress" })
                      }
                    >
                      Move to In Progress
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full justify-start border-border
                       text-foreground hover:bg-muted"
                      onClick={() =>
                        onTaskUpdate(task.id, { status: "review" })
                      }
                    >
                      Move to Review
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full justify-start border-border text-foreground hover:bg-muted"
                      onClick={() => onTaskUpdate(task.id, { status: "done" })}
                    >
                      Mark as Done
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col h-full bg-card">
              {/* Content Tabs */}
              <Tabs
                defaultValue="details"
                className="flex-1 h-full overflow-y-auto flex flex-col custom-scrollbar"
              >
                <div className="border-b border-border">
                  <TabsList className="h-auto p-1 bg-transparent rounded-none">
                    <TabsTrigger
                      value="details"
                      className="flex items-center gap-2 px-6 py-3 text-xs font-medium 
                      border-b-2 border-transparent data-[state=active]:bg-gray-300 data-[state=active]:text-foreground"
                    >
                      <FileText className="h-4 w-4" />
                      Details
                    </TabsTrigger>
                    <TabsTrigger
                      value="comments"
                      className="flex items-center gap-2 px-6 py-3 text-xs font-medium
                       border-b-2 border-transparent data-[state=active]:bg-gray-300 data-[state=active]:text-foreground"
                    >
                      <MessageSquare className="h-4 w-4" />
                      Comments ({comments.length})
                    </TabsTrigger>
                    <TabsTrigger
                      value="attachments"
                      className="flex items-center gap-2 px-6 py-3 text-xs font-medium border-b-2 border-transparent data-[state=active]:bg-gray-300 data-[state=active]:text-foreground"
                    >
                      <Paperclip className="h-4 w-4" />
                      Attachments ({demoAttachments.length})
                    </TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent
                  value="details"
                  className="flex-1 h-full  overflow-y-auto p-3 px-6 space-y-5 custom-scrollbar"
                >
                  {/* Description Card */}
                  <Card className="bg-card flex flex-col gap-y-2 shadow-none border-none m-0 p-0">
                    <CardHeader className=" p-0 ">
                      <CardTitle className="text-base font-semibold text-foreground">
                        Description
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      <p className="text-sm leading-relaxed text-foreground">
                        {task.description}
                      </p>
                    </CardContent>
                  </Card>

                  {/* Activity Timeline */}
                  <Card className="bg-card border   border-border shadow-sm">
                    <CardHeader className="p-5">
                      <CardTitle className="text-base font-semibold text-foreground">
                        Activity Timeline
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-5">
                      <div className="space-y-5">
                        {demoHistory.map((entry, index) => (
                          <div key={index} className="flex items-start gap-3">
                            <div className="w-2 h-2 rounded-full bg-indigo-600 mt-1 flex-shrink-0"></div>
                            <div className="flex-1 min-w-0">
                              <div className="text-[11px] font-semibold text-foreground">
                                {entry.action}
                              </div>
                              <div className="text-[11px] text-muted-foreground mt-1">
                                {entry.timestamp.toLocaleString()} by{" "}
                                {entry.user}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent
                  value="comments"
                  className="flex-1 overflow-auto p-3 px-6  custom-scrollbar"
                >
                  <Card className="bg-card flex flex-col gap-y-2  border-none shadow-none">
                    <CardHeader className="p-0">
                      <CardTitle className="text-base font-semibold text-foreground">
                        Comments
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0 space-y-3">
                      {comments.map((comment) => (
                        <div
                          key={comment.id}
                          className="flex gap-3 p-3 rounded-lg border
                           border-border bg-muted"
                        >
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={comment.avatar} />
                            <AvatarFallback className="bg-indigo-600 text-white">
                              {comment.author[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-2">
                              <span className="font-semibold text-sm text-foreground">
                                {comment.author}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                {comment.timestamp.toLocaleString()}
                              </span>
                            </div>
                            <div
                              className="text-xs text-foreground leading-relaxed rte-display"
                              dangerouslySetInnerHTML={{ __html: comment.text }}
                            />
                          </div>
                        </div>
                      ))}

                      <Separator className="my-6" />

                      <div className="space-y-4">
                        <Label
                          htmlFor="new-comment"
                          className="text-sm font-semibold text-foreground"
                        >
                          Add Comment
                        </Label>
                        <RichTextEditor
                          value={newComment}
                          onChange={setNewComment}
                          onAttachFiles={handleEditorAttachments}
                          placeholder="Write a comment..."
                        />
                        <Button
                          onClick={handleAddComment}
                          size="sm"
                          className="w-fit bg-indigo-600 hover:bg-blue-700 text-white"
                          disabled={isCommentEmpty}
                        >
                          Add Comment
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent
                  value="attachments"
                  className="flex-1 overflow-auto p-3 px-6  custom-scrollbar"
                >
                  <Card
                    className="bg-card border-none flex flex-col gap-y-3
                   border-border shadow-none"
                  >
                    <CardHeader className="p-0">
                      <CardTitle className="text-base font-semibold text-foreground">
                        Attachments
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3  p-0">
                      {demoAttachments.map((file) => (
                        <div
                          key={file.id}
                          className="flex items-center gap-4 p-4 rounded-lg border border-border bg-muted"
                        >
                          <div className="p-3 rounded-lg bg-indigo-100">
                            <FileText className="h-6 w-6 text-indigo-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-sm text-foreground truncate">
                              {file.name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {file.size} â€¢{" "}
                              {file.uploadDate.toLocaleDateString()}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-border text-foreground hover:bg-muted"
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Download
                          </Button>
                        </div>
                      ))}

                      <div className="border-2 border-dashed border-border rounded-lg p-12 text-center bg-muted">
                        <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground mb-4">
                          Drag and drop files here, or click to upload
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-border text-foreground hover:bg-muted"
                        >
                          Choose Files
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Timer Stop Reason Dialog */}
      <AlertDialog
        open={showReasonDialog}
        onOpenChange={(open) => {
          if (!open) {
            handleCancelStop();
          }
        }}
      >
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Why are you stopping the timer?</AlertDialogTitle>
            <AlertDialogDescription>
              Please provide a reason for stopping the timer on "{task.title}".
              This helps track productivity patterns and interruptions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="stop-reason">
                Reason <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="stop-reason"
                placeholder="Enter your reason here..."
                value={stopReason}
                onChange={(e) => setStopReason(e.target.value)}
                className={`mt-2 ${
                  !stopReason.trim()
                    ? "border-red-300 focus:border-red-500"
                    : ""
                }`}
                rows={3}
                autoFocus
                required
              />
              {!stopReason.trim() && (
                <p className="text-sm text-red-500 mt-1">
                  Reason is required to stop the timer.
                </p>
              )}
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={(e) => {
                e.preventDefault();
                handleCancelStop();
              }}
              type="button"
            >
              Continue Timer
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleStopTimer();
              }}
              className={`${
                stopReason.trim()
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-gray-400 cursor-not-allowed"
              }`}
              disabled={!stopReason.trim()}
              type="button"
            >
              Stop Timer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
