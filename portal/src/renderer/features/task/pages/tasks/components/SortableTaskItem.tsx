import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Task } from "@/types/task";
import { KanbanCard } from "./KanbanCard";

interface SortableTaskItemProps {
  task: Task;
}

export const SortableTaskItem = ({ task }: SortableTaskItemProps) => {
  const navigate = useNavigate();
  const [isDraggingState, setIsDraggingState] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: task.id, 
    data: { task },
    onDragStart: () => setIsDraggingState(true),
    onDragEnd: () => setIsDraggingState(false),
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleCardClick = (e: React.MouseEvent) => {
    // Don't navigate if dragging
    if (isDragging || isDraggingState) return;
    e.stopPropagation();
    navigate(`/app/tasks/${task.id}`, { state: { task } });
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <div onClick={handleCardClick} className="cursor-pointer">
        <KanbanCard task={task} />
      </div>
    </div>
  );
};

