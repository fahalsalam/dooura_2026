import { useQuery } from "react-query";
import { getProjectCategories } from "@/services/projectCategoryService";
import type { ProjectCategoryDto } from "@/types/projectCategory";

/**
 * All project categories for the tenant. Pass `activeOnly` to filter to the
 * pickable set (used by the project form dropdown); the Settings page lists all.
 */
export function useProjectCategories(activeOnly = false) {
  return useQuery(["project-categories"], getProjectCategories, {
    select: (response): ProjectCategoryDto[] => {
      if (!response.success || !Array.isArray(response.data)) return [];
      const rows = activeOnly
        ? response.data.filter((c) => c.isActive)
        : response.data;
      return [...rows].sort((a, b) =>
        a.categoryName.localeCompare(b.categoryName)
      );
    },
  });
}
