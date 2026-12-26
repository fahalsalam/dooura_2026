export type AdminDepartmentDto = {
  departmentId: number;
  departmentName: string;
  departmentDetailsJson: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminDepartmentsListResponse = {
  success: boolean;
  message?: string;
  data: AdminDepartmentDto[] | null;
  errors: unknown;
  timestamp?: string;
  statusCode?: number;
};

export type CreateAdminDepartmentRequest = {
  departmentId: number;
  departmentName: string;
  departmentDetailsJson: string;
  isActive: boolean;
};
