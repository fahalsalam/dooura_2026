import { useNotificationStore } from '../stores/NotificationStore';
import { UserEntity } from '../../core/entities/User';
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  bootstrapAuthThunk,
  logoutThunk,
  selectAuthLoading,
  selectAuthUser,
  selectHasSession,
} from "@/store/authSlice";
import { isAdminRole } from "@/store/auth-permissions";

export function useAuth() {
  const dispatch = useAppDispatch();
  const authUser = useAppSelector(selectAuthUser);
  const isAuthenticated = useAppSelector(selectHasSession);
  const isLoading = useAppSelector(selectAuthLoading);
  const { addSuccess, addError } = useNotificationStore();

  const user = authUser
    ? ({
        id: authUser.userId,
        name: authUser.userName,
        email: authUser.email,
        role: isAdminRole(authUser.role) ? "admin" : "user",
        isActive: true,
      } as const)
    : null;
  const userEntity = user ? new UserEntity(user) : null;

  const handleLogin = (userData: any) => {
    try {
      addSuccess('Login Successful', `Welcome back, ${userData.name || 'User'}!`);
    } catch (error) {
      addError('Login Failed', error instanceof Error ? error.message : 'Failed to login');
    }
  };

  const handleLogout = () => {
    try {
      void dispatch(logoutThunk());
      addSuccess('Logout Successful', 'You have been logged out successfully.');
    } catch (error) {
      addError('Logout Failed', error instanceof Error ? error.message : 'Failed to logout');
    }
  };

  const handleSetLoading = (_loading: boolean) => {};

  const handleSetError = (_error: string | null) => {};

  const handleLoadUserFromStorage = () => {
    try {
      void dispatch(bootstrapAuthThunk());
    } catch (error) {
      addError('Load User Failed', error instanceof Error ? error.message : 'Failed to load user from storage');
    }
  };

  return {
    // State
    user,
    isAuthenticated,
    isLoading,
    error: null,
    userEntity,
    
    // Computed
    isAdmin: userEntity?.isAdmin() || false,
    canManageTasks: userEntity?.canManageTasks() || false,
    canViewAdminDashboard: userEntity?.canViewAdminDashboard() || false,
    displayName: userEntity?.getDisplayName() || 'User',
    userRole: userEntity?.getRole() || 'user',
    
    // Actions
    login: handleLogin,
    logout: handleLogout,
    setLoading: handleSetLoading,
    setError: handleSetError,
    loadUserFromStorage: handleLoadUserFromStorage
  };
}
