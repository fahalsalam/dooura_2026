export type ProjectCategoryDto = {
  categoryId: number;
  categoryName: string;
  categoryDetailsJson: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
};

export type ProjectCategoriesListResponse = {
  success: boolean;
  message?: string;
  data: ProjectCategoryDto[] | null;
  errors: unknown;
  timestamp?: string;
  statusCode?: number;
};

export type UpsertProjectCategoryRequest = {
  categoryId?: number;
  categoryName: string;
  categoryDetailsJson?: string;
  isActive: boolean;
};
