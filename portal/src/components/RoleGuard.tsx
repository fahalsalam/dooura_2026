import React from 'react';
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser, selectIsAdmin } from "@/store/authSlice";

interface RoleGuardProps {
  allowedRoles: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * RoleGuard component - Controls access to UI elements based on user roles
 * 
 * Usage examples:
 * <RoleGuard allowedRoles={['admin']}>
 *   <AdminPanel />
 * </RoleGuard>
 * 
 * <RoleGuard allowedRoles={['admin', 'manager']}>
 *   <ManagerTools />
 * </RoleGuard>
 */
export const RoleGuard: React.FC<RoleGuardProps> = ({ 
  allowedRoles, 
  children, 
  fallback = null 
}) => {
  const user = useAppSelector(selectAuthUser);
  const userRole = user?.role?.toLowerCase() || '';
  
  // Check if user has any of the allowed roles
  const hasAccess = allowedRoles.some(role => 
    role.toLowerCase() === userRole
  );
  
  return hasAccess ? <>{children}</> : <>{fallback}</>;
};

/**
 * Hook to check user roles in components
 */
export const useUserRole = () => {
  const user = useAppSelector(selectAuthUser);
  const isAdmin = useAppSelector(selectIsAdmin);
  const userRole = user?.role || "Employee";
  const normalizedRole = userRole.toLowerCase();
  
  return {
    role: userRole,
    isAdmin,
    isManager: normalizedRole === "manager" || isAdmin,
    hasRole: (role: string) => normalizedRole === role.toLowerCase(),
    userProfile: user
      ? {
          name: user.userName,
          email: user.email,
          role: user.role,
          userId: user.userId,
        }
      : null,
  };
};