export type SiteDto = {
  siteId: number;
  siteName: string;
  siteCode: string | null;
  address: string | null;
  city: string | null;
  contactPerson: string | null;
  contactPhone: string | null;
  siteDetailsJson: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
  /** How many employees are mapped to this site. Returned by the list call. */
  employeeCount: number;
};

/** Row shape returned by getProjectSites — the master row without the audit fields. */
export type ProjectSiteDto = Pick<
  SiteDto,
  | "siteId"
  | "siteName"
  | "siteCode"
  | "address"
  | "city"
  | "contactPerson"
  | "contactPhone"
  | "isActive"
>;

export type SitesListResponse = {
  success: boolean;
  message?: string;
  data: SiteDto[] | null;
  errors: unknown;
  timestamp?: string;
  statusCode?: number;
};

export type ProjectSitesListResponse = {
  success: boolean;
  message?: string;
  data: ProjectSiteDto[] | null;
  errors: unknown;
  timestamp?: string;
  statusCode?: number;
};

/**
 * Create/update body. Optional text fields follow the backend's
 * "absent = leave alone, empty string = clear" rule, so only send the keys you
 * mean to change on update.
 */
export type UpsertSiteRequest = {
  siteId?: number;
  siteName: string;
  siteCode?: string;
  address?: string;
  city?: string;
  contactPerson?: string;
  contactPhone?: string;
  siteDetailsJson?: string;
  isActive?: boolean;
};

/** One employee mapped to a site. */
export type SiteEmployeeDto = {
  userId: number;
  userName: string;
  email: string | null;
  roleId: number | null;
  roleName: string | null;
  isActive: boolean;
  /** When this person was added to the site. */
  assignedAt: string;
};

export type SiteEmployeesListResponse = {
  success: boolean;
  message?: string;
  data: SiteEmployeeDto[] | null;
  errors: unknown;
  timestamp?: string;
  statusCode?: number;
};

/** Replaces a site's whole crew — send every employee who should be on it. */
export type SetSiteEmployeesRequest = {
  siteId: number;
  userIds: number[];
};

/** Replaces a project's whole site list — send the complete set. */
export type SetProjectSitesRequest = {
  projectId: number;
  siteIds: number[];
};
