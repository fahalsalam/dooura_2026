import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { FolderPlus, Clock, Pause, CheckCircle2 } from "lucide-react";
import { ProjectStats as ProjectStatsType } from "../types";

interface ProjectStatsProps {
    stats: ProjectStatsType;
}

const STAT_CARDS = [
    {
        label: "Total Projects",
        icon: FolderPlus,
        valueKey: "total" as keyof ProjectStatsType,
        color: "#8b5cf6",
        bgColor: "bg-purple-50",
        percentage: 100,
        trend: "+12%",
    },
    {
        label: "Active",
        icon: Clock,
        valueKey: "active" as keyof ProjectStatsType,
        color: "#4F46E5",
        bgColor: "bg-indigo-50",
        percentage: 75,
        trend: "+8%",
    },
    {
        label: "Planning",
        icon: Pause,
        valueKey: "planning" as keyof ProjectStatsType,
        color: "#f59e0b",
        bgColor: "bg-amber-50",
        percentage: 45,
        trend: "+5%",
    },
    {
        label: "Completed",
        icon: CheckCircle2,
        valueKey: "completed" as keyof ProjectStatsType,
        color: "#10b981",
        bgColor: "bg-green-50",
        percentage: 60,
        trend: "+15%",
    },
] as const;

// Circular progress component
function CircularProgress({ percentage, color }: { percentage: number; color: string }) {
    const radius = 28;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percentage / 100) * circumference;

    return (
        <svg width="70" height="70" className="transform -rotate-90">
            {/* Background circle */}
            <circle
                cx="35"
                cy="35"
                r={radius}
                stroke="#e5e7eb"
                strokeWidth="6"
                fill="none"
            />
            {/* Progress circle */}
            <motion.circle
                cx="35"
                cy="35"
                r={radius}
                stroke={color}
                strokeWidth="6"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                strokeLinecap="round"
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 1, ease: "easeOut" }}
            />
            {/* Center text */}
            <text
                x="35"
                y="35"
                textAnchor="middle"
                dy="6"
                className="text-xs font-bold transform rotate-90"
                style={{ transformOrigin: "35px 35px" }}
                fill={color}
            >
                {percentage}%
            </text>
        </svg>
    );
}

export function ProjectStats({ stats }: ProjectStatsProps) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {STAT_CARDS.map(({ label, icon: Icon, valueKey, color, bgColor, percentage, trend }, index) => (
                <motion.div
                    key={valueKey}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                >
                    <Card className="border shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
                        <CardContent className="p-4">
                            <div className="flex items-start justify-between mb-3">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <div className={`p-1.5 ${bgColor} rounded-lg`}>
                                            <Icon className="h-3.5 w-3.5" style={{ color }} />
                                        </div>
                                        <p className="text-xs font-medium text-muted-foreground">{label}</p>
                                    </div>
                                    <div className="flex items-baseline gap-2">
                                        <p className="text-2xl font-bold text-foreground">
                                            {stats[valueKey]}
                                        </p>
                                        <span className="text-xs font-semibold text-green-600">{trend}</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        {valueKey === "total" && "All projects"}
                                        {valueKey === "active" && "Currently running"}
                                        {valueKey === "planning" && "In planning phase"}
                                        {valueKey === "completed" && "Successfully finished"}
                                    </p>
                                </div>
                                <CircularProgress percentage={percentage} color={color} />
                            </div>
                        </CardContent>
                    </Card>
                </motion.div>
            ))}
        </div>
    );
}

export default ProjectStats;
