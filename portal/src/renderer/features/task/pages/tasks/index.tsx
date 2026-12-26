import React, { useState, useEffect } from "react";
import { KanbanShimmer } from "@/components/ui/content-shimmer";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragOverEvent,
  DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Task, TaskStatus } from "@/types/task";
import { useTaskFilters } from "@/contexts/TaskFilterContext";
import { DialogProvider } from "@/contexts/DialogContext";
import { Button } from "@/components/ui/button";
import { Filter } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { TasksPageProps, TaskFilterStatus } from "./types";
import { buildErrorMessage, filterTasks } from "./utils";
import { TaskFilterSheet } from "./components/TaskFilterSheet";
import { KanbanColumn } from "./components/KanbanColumn";
import { KanbanCard } from "./components/KanbanCard";
import { apiService } from "@/services/api";
import {
  useAssignedTasksQuery,
  usePatchAssignedTaskStatusMutation,
} from "@/renderer/features/task/api/hooks";

// Inner component that uses the dialog context
const TasksContent: React.FC<TasksPageProps> = () => {
  const userData = apiService.getUserData();
  const userId = userData?.userId != null ? Number(userData.userId) : null;
  const assignedTasksQuery = useAssignedTasksQuery(userId);
  const patchStatusMutation = usePatchAssignedTaskStatusMutation(userId);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dragStartTaskId, setDragStartTaskId] = useState<string | null>(null);
  const [dragStartStatus, setDragStartStatus] = useState<TaskStatus | null>(null);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const loading = assignedTasksQuery.isLoading;
  const [loadError, setLoadError] = useState<string | null>(null);

  // Use filter context instead of local state
  const {
    searchTerm,
    setSearchTerm,
    filterStatus,
    setFilterStatus,
    clearFilters,
  } = useTaskFilters();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // Prevent accidental drags
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const columns: { id: TaskStatus; title: string }[] = [
    { id: "backlog", title: "Backlog" },
    { id: "in-progress", title: "In Progress" },
    { id: "review", title: "Review" },
    { id: "done", title: "Completed" },
  ];

  useEffect(() => {
    if (userId == null) {
      setTasks([]);
      setLoadError("Unable to detect current user.");
      return;
    }
    if (assignedTasksQuery.isError) {
      setTasks([]);
      setLoadError(buildErrorMessage(assignedTasksQuery.error));
      return;
    }
    if (assignedTasksQuery.data) {
      setTasks(assignedTasksQuery.data);
      setLoadError(null);
    }
  }, [assignedTasksQuery.data, assignedTasksQuery.error, assignedTasksQuery.isError, userId]);

  // Helper to get task by id
  const getTask = (id: string) => tasks.find((t) => t.id === id);

  const handleDragStart = (event: DragStartEvent) => {
    const id = event.active.id as string;
    setActiveId(id);
    setDragStartTaskId(id);
    setDragStartStatus(getTask(id)?.status ?? null);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find the containers
    const activeTask = getTask(activeId);

    if (!activeTask) return;

    // If dragging over a column directly
    if (columns.some((c) => c.id === overId)) {
      const overColumnId = overId as TaskStatus;
      if (activeTask.status !== overColumnId) {
        setTasks((prev) => {
          return prev.map((t) =>
            t.id === activeId ? { ...t, status: overColumnId } : t
          );
        });
      }
      return;
    }

    // If dragging over another task
    const overTask = getTask(overId);
    if (overTask && activeTask.status !== overTask.status) {
      setTasks((prev) => {
        return prev.map((t) =>
          t.id === activeId ? { ...t, status: overTask.status } : t
        );
      });
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    if (activeId !== overId) {
      const activeTask = getTask(activeId);
      const overTask = getTask(overId);

      if (activeTask && overTask && activeTask.status === overTask.status) {
        const status = activeTask.status;
        const columnTasks = tasks.filter((t) => t.status === status);
        const oldIndex = columnTasks.findIndex((t) => t.id === activeId);
        const newIndex = columnTasks.findIndex((t) => t.id === overId);

        if (oldIndex !== newIndex) {
          const newColumnTasks = arrayMove(columnTasks, oldIndex, newIndex);

          setTasks((prev) => {
            const otherTasks = prev.filter((t) => t.status !== status);
            return [...otherTasks, ...newColumnTasks];
          });
        }
      }
    }

    if (dragStartTaskId && dragStartStatus) {
      const finalTask = getTask(dragStartTaskId);
      if (finalTask && finalTask.status !== dragStartStatus) {
        patchStatusMutation
          .mutateAsync({ taskId: finalTask.id, status: finalTask.status })
          .catch((error) => {
          console.error("Failed to patch assigned task status:", error);
          setTasks((prev) =>
            prev.map((t) =>
              t.id === finalTask.id ? { ...t, status: dragStartStatus } : t
            )
          );
          setLoadError(buildErrorMessage(error));
          });
      }
    }
    setDragStartTaskId(null);
    setDragStartStatus(null);
  };

  // Filter tasks based on search and status
  const filteredTasks = filterTasks(tasks, searchTerm, filterStatus);

  const handleStatusToggle = (value: TaskFilterStatus) => {
    setFilterStatus(filterStatus === value ? "all" : value);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="h-full flex flex-col bg-white">
        <PageHeader
          title="Tasks"
          description="Your assigned work across projects"
          actions={
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full hover:bg-muted"
              onClick={() => setIsFilterSheetOpen(true)}
            >
              <Filter className="h-4 w-4" />
            </Button>
          }
        />

        {/* Kanban Board */}
        <div className="flex-1 h-full overflow-hidden">
          {!loading && loadError && (
            <div className="px-6 py-2 text-sm text-destructive">{loadError}</div>
          )}
          {loading ? (
            <KanbanShimmer />
          ) : (
          <div className="flex h-full overflow-x-auto px-6 py-3 gap-6 bg-white">
            {columns.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                title={col.title}
                tasks={filteredTasks.filter((t) => t.status === col.id)}
              />
            ))}
          </div>
          )}
        </div>

        {/* Filter Sheet */}
        <TaskFilterSheet
          open={isFilterSheetOpen}
          onOpenChange={setIsFilterSheetOpen}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          filterStatus={filterStatus}
          onStatusToggle={handleStatusToggle}
          onClearFilters={clearFilters}
        />
      </div>

      <DragOverlay>
        {activeId ? <KanbanCard task={getTask(activeId)!} /> : null}
      </DragOverlay>
    </DndContext>
  );
};

// Main component with DialogProvider
const Tasks: React.FC<TasksPageProps> = () => {
  return (
    <DialogProvider>
      <TasksContent />
    </DialogProvider>
  );
};

export default Tasks;

