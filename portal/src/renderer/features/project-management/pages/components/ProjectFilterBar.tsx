import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Filter, CheckSquare, Pin, Clock, CheckCircle2, PauseCircle, Archive } from "lucide-react";
import { ProjectFilters, ProjectStats } from "../types";

interface ProjectFilterBarProps {
    stats: ProjectStats;
    filters: ProjectFilters;
    onFilterChange: (status: ProjectFilters['filterStatus']) => void;
    onSearchChange: (term: string) => void;
}

export function ProjectFilterBar({ stats, filters, onFilterChange, onSearchChange }: ProjectFilterBarProps) {
    const tabs = [
        { id: 'all', label: 'All', count: stats.total, icon: CheckSquare },
        { id: 'pinned', label: 'Pinned', count: stats.pinned, icon: Pin },
        { id: 'active', label: 'In Progress', count: stats.active, icon: Clock },
        { id: 'completed', label: 'Completed', count: stats.completed, icon: CheckCircle2 },
        { id: 'on-hold', label: 'Paused', count: stats.onHold, icon: PauseCircle },
        { id: 'archived', label: 'Archived', count: stats.archived, icon: Archive },
    ] as const;

    return (
        <div className="flex flex-col gap-4 mb-6">
            <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center">
                {/* Filter Tabs */}
                <div className="flex items-center gap-1 overflow-x-auto pb-2 sm:pb-0 w-full sm:w-auto no-scrollbar">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => onFilterChange(tab.id as ProjectFilters['filterStatus'])}
                            className={`
                                flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
                                ${filters.filterStatus === tab.id
                                    ? 'text-foreground font-semibold'
                                    : 'text-muted-foreground hover:text-foreground/80'}
                            `}
                        >
                            {filters.filterStatus === tab.id && (
                                <tab.icon className="h-4 w-4" />
                            )}
                            <span>{tab.label}</span>
                            <Badge
                                variant="secondary"
                                className={`
                                    ml-1 h-5 px-1.5 min-w-[1.25rem] justify-center rounded-full text-[10px]
                                    ${filters.filterStatus === tab.id ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground'}
                                `}
                            >
                                {tab.count}
                            </Badge>
                        </button>
                    ))}
                </div>

                {/* Search and Filter Actions */}
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:min-w-[240px]">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search projects"
                            value={filters.searchTerm}
                            onChange={(e) => onSearchChange(e.target.value)}
                            className="search-field pl-9 h-9 bg-muted/50 border-transparent focus:bg-background transition-colors"
                        />
                    </div>
                    <Button variant="outline" size="sm" className="h-9 gap-2 px-3 text-muted-foreground hover:text-foreground">
                        <Filter className="h-4 w-4" />
                        <span>Filter</span>
                    </Button>
                </div>
            </div>
            <div className="h-px w-full bg-border/50" />
        </div>
    );
}

export default ProjectFilterBar;

