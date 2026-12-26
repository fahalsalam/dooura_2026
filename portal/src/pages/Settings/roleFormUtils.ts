import {
  defaultActionFlags,
  getAllPermissionPageIds,
} from "@/constants/permissionRoutes";
import type { PagePermissionMap, RoleDetailsPayload } from "@/types/role";

export function createEmptyPermissionMap(): PagePermissionMap {
  const initial: PagePermissionMap = {};
  for (const pageId of getAllPermissionPageIds()) {
    initial[pageId] = defaultActionFlags();
  }
  return initial;
}

/** Built-in company admin role. Its access is always full and cannot be edited. */
export function isBuiltInAdminRole(roleName: string | null | undefined): boolean {
  const name = (roleName ?? "").trim().toLowerCase();
  return name === "admin" || name === "administrator";
}

/** Every applicable permission on. Reports only have View. */
export function createFullPermissionMap(): PagePermissionMap {
  const initial: PagePermissionMap = {};
  for (const pageId of getAllPermissionPageIds()) {
    if (pageId.startsWith("report:")) {
      initial[pageId] = { create: false, view: true, edit: false, delete: false };
    } else {
      initial[pageId] = { create: true, view: true, edit: true, delete: true };
    }
  }
  return initial;
}

export function permissionsForRole(role: {
  roleName: string;
  detailsJson?: string | null;
}): PagePermissionMap {
  if (isBuiltInAdminRole(role.roleName)) return createFullPermissionMap();
  return mergeDetailsJsonIntoPermissions(role.detailsJson);
}

export function buildDetailsPayload(
  permission: PagePermissionMap
): RoleDetailsPayload {
  const allowedRoutes = Object.entries(permission)
    .filter(([, actions]) => Object.values(actions).some(Boolean))
    .map(([pageId]) => pageId);

  return {
    allowedRoutes,
    permission,
  };
}

/** Hydrate permission map from stored API string; unknown keys ignored */
export function mergeDetailsJsonIntoPermissions(
  detailsJson: string | null | undefined
): PagePermissionMap {
  const base = createEmptyPermissionMap();
  if (!detailsJson || typeof detailsJson !== "string" || !detailsJson.trim()) {
    return base;
  }
  try {
    const parsed = JSON.parse(detailsJson) as unknown;
    if (!parsed || typeof parsed !== "object") return base;
    const raw =
      "permission" in parsed &&
      parsed.permission &&
      typeof parsed.permission === "object"
        ? (parsed.permission as Record<string, Record<string, unknown>>)
        : {};

    for (const pageId of getAllPermissionPageIds()) {
      const row = raw[pageId];
      if (!row || typeof row !== "object") continue;
      base[pageId] = {
        create: Boolean(row.create),
        view: Boolean(row.view),
        edit: Boolean(row.edit),
        delete: Boolean(row.delete),
      };
    }
    return base;
  } catch {
    return base;
  }
}

export { PERMISSION_ACTIONS } from "@/constants/permissionRoutes";
export type { PermissionAction } from "@/constants/permissionRoutes";
