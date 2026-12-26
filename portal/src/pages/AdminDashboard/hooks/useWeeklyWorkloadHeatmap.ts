import { useMemo } from "react";
import { useQuery } from "react-query";
import {
  buildWeeklyHeatmapModel,
  getWeeklyWorkloadHeatmap,
  type WeeklyHeatmapModel,
} from "@/services/teamManagerDashboard";

export const useWeeklyWorkloadHeatmap = (teamId?: number | null) => {
  const query = useQuery(
    ["weekly-workload-heatmap", teamId ?? "all"],
    () => getWeeklyWorkloadHeatmap(teamId),
    {
      staleTime: 1000 * 60 * 5,
      refetchOnMount: "always",
      retry: 1,
    }
  );

  const model: WeeklyHeatmapModel = useMemo(
    () => buildWeeklyHeatmapModel(query.data ?? []),
    [query.data]
  );

  return { ...query, model };
};
