import type { ApiProject } from '@/services/projectService';
import { toProjectStatus } from '@/lib/projectStatus';
import { ProjectSummary, ProjectStatus } from './types';
import { Clock, Pause, AlertCircle, CheckCircle2 } from 'lucide-react';

/** Normalize API progress (0â€“100) for UI bars and labels. */
export function parseApiProgress(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/** Map API project row to list/detail summary (shared by project list and project details). */
export function mapApiProject(p: ApiProject): ProjectSummary {
  const rawPinned = p.IsPinned ?? p.isPinned ?? p.pinned;
  const priorityMap: Record<string, ProjectSummary['priority']> = {
    high: 'High',
    medium: 'Medium',
    low: 'Low',
  };

  let tags: string[] = [];
  try {
    if (p.detailsJson) {
      const details = JSON.parse(p.detailsJson);
      if (Array.isArray(details.tags)) tags = details.tags;
    }
  } catch {
    // detailsJson may be malformed; ignore
  }

  const updatedRaw = (p as { updatedAt?: string | null; UpdatedAt?: string | null }).updatedAt
    ?? (p as { UpdatedAt?: string | null }).UpdatedAt;
  const updatedAt =
    updatedRaw != null && String(updatedRaw).trim() !== ''
      ? new Date(String(updatedRaw))
      : null;

  return {
    // Use the business projectId, not the surrogate projectAId: every project
    // endpoint (details/board/delete/assigned-users) is keyed by projectId.
    // These two differ once ids get out of sync (e.g. after data resets), which
    // otherwise makes a freshly-created project fail to open with "Project not found".
    id: p.projectId.toString(),
    name: p.projectName,
    description: p.description || '',
    status: toProjectStatus(p.status),
    owner: p.clientName || '',
    ownerId: p.clientId,
    teamSize: 0,
    createdAt: new Date(p.createdAt),
    updatedAt: updatedAt != null && !Number.isNaN(updatedAt.getTime()) ? updatedAt : null,
    startDate: p.dueDateStart ? new Date(p.dueDateStart) : null,
    dueDate: p.dueDateEnd ? new Date(p.dueDateEnd) : null,
    progress: parseApiProgress(p.progress ?? p.Progress),
    totalTasks: 0,
    completedTasks: 0,
    priority: priorityMap[p.priority?.toLowerCase()] ?? 'Medium',
    category: p.category || '',
    isPinned: Boolean(rawPinned),
    tags,
    estimatedCost: p.estimatedCost,
    estimatedHours: p.estimatedHours,
  };
}

export function getStatusIcon(status: ProjectStatus) {
    switch (status) {
        case 'active':
            return Clock;
        case 'planning':
            return Pause;
        case 'on-hold':
            return AlertCircle;
        case 'completed':
            return CheckCircle2;
        default:
            return Clock;
    }
}

export function getStatusConfig(status: ProjectStatus) {
    switch (status) {
        case 'active':
            return {
                label: 'Active',
                color: 'text-indigo-600',
                bgColor: 'bg-indigo-500',
                lightBg: 'bg-indigo-100',
                iconColor: 'text-indigo-500',
            };
        case 'planning':
            return {
                label: 'Planning',
                color: 'text-yellow-600',
                bgColor: 'bg-yellow-500',
                lightBg: 'bg-yellow-100',
                iconColor: 'text-yellow-500',
            };
        case 'on-hold':
            return {
                label: 'On Hold',
                color: 'text-orange-600',
                bgColor: 'bg-orange-500',
                lightBg: 'bg-orange-100',
                iconColor: 'text-orange-500',
            };
        case 'completed':
            return {
                label: 'Completed',
                color: 'text-green-600',
                bgColor: 'bg-green-500',
                lightBg: 'bg-green-100',
                iconColor: 'text-green-500',
            };
        default:
            return {
                label: 'Unknown',
                color: 'text-muted-foreground',
                bgColor: 'bg-gray-500',
                lightBg: 'bg-muted',
                iconColor: 'text-muted-foreground',
            };
    }
}

export function formatDate(date: Date | null): string {
    if (!date) return '-';
    return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    }).format(date);
}

export function calculateProjectStats(projects: ProjectSummary[]) {
    return {
        total: projects.length,
        active: projects.filter((p) => p.status === 'active').length,
        planning: projects.filter((p) => p.status === 'planning').length,
        onHold: projects.filter((p) => p.status === 'on-hold').length,
        completed: projects.filter((p) => p.status === 'completed').length,
        archived: projects.filter((p) => p.status === 'archived').length,
        pinned: projects.filter((p) => p.isPinned).length,
    };
}

export function filterProjects(
    projects: ProjectSummary[],
    searchTerm: string,
    filterStatus: ProjectStatus | 'all' | 'pinned'
): ProjectSummary[] {
    let filtered = [...projects];

    // Filter by search term
    if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        filtered = filtered.filter(
            (project) =>
                project.name.toLowerCase().includes(searchLower) ||
                project.description.toLowerCase().includes(searchLower) ||
                project.owner.toLowerCase().includes(searchLower)
        );
    }

    // Filter by status
    if (filterStatus === 'pinned') {
        filtered = filtered.filter((project) => project.isPinned);
    } else if (filterStatus !== 'all') {
        filtered = filtered.filter((project) => project.status === filterStatus);
    }

    return filtered;
}
