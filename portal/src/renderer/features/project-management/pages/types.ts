import type { readDetails } from './create-project/projectForm';

export interface ProjectSummary {
    /** Extra fields, modules and checklist; only when one project is loaded. */
    details?: ReturnType<typeof readDetails>;
    id: string;
    name: string;
    description: string;
    status: 'active' | 'planning' | 'on-hold' | 'completed' | 'archived';
    owner: string;
    ownerId: number;
    assignees?: { id: number; name: string; avatar?: string }[];
    teamSize: number;
    createdAt: Date;
    /** Present when loaded from API (`updatedAt` / `UpdatedAt`). */
    updatedAt?: Date | null;
    /** Project start date (API `dueDateStart` / StartDate). */
    startDate?: Date | null;
    dueDate: Date | null;
    progress: number;
    totalTasks: number;
    completedTasks: number;
    priority: 'Low' | 'Medium' | 'High';
    category: string;
    isPinned: boolean;
    tags?: string[];
    /** Optional stored estimate (e.g. from project setup). When set, shown in overview. */
    estimatedCost?: number;
    /** Optional estimated labour hours for the project. Used with assignee rates to compute cost when estimatedCost not set. */
    estimatedHours?: number;
    /** Optional breakdown: other expenses (materials, travel, software, etc.). Shown in cost card when set. */
    otherExpenses?: { label: string; amount: number }[];
}

export type ProjectStatus = ProjectSummary['status'];

export interface ProjectFilters {
    searchTerm: string;
    filterStatus: ProjectStatus | 'all' | 'pinned';
}

export interface ProjectStats {
    total: number;
    pinned: number;
    active: number;
    planning: number;
    onHold: number;
    completed: number;
    archived: number;
}
