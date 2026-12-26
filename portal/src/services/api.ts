import { API_CONFIG } from './api-config';
import { clearSsoAttempts, isPkceSsoMode } from '@/lib/ssoRedirectGuard';
import { tokenService } from './tokenService';

// API Configuration - now imported from centralized config
const API_BASE_URL = API_CONFIG.BASE_URL;

/** Absolute API base (winserv19 / local) = client JWT. Relative `/api/v1` = BFF cookie. */
function usesClientJwt(baseUrl: string): boolean {
  return isPkceSsoMode() || /^https?:\/\//i.test(baseUrl);
}

/**
 * Read isManager from a login/`/auth/me` user payload.
 * `/auth/me` often omits the field even when login returns `isManager: true` —
 * in that case keep the cached login value so Team Manager dashboard survives refresh.
 */
function resolveIsManager(
  source: Record<string, unknown> | null | undefined,
  fallback = false
): boolean {
  if (!source) return fallback;
  if (!("isManager" in source) && !("IsManager" in source)) return fallback;
  const raw = source.isManager ?? source.IsManager;
  if (raw === true || raw === 1 || raw === "1") return true;
  if (typeof raw === "string" && raw.trim().toLowerCase() === "true") return true;
  if (raw === false || raw === 0 || raw === "0") return false;
  if (typeof raw === "string" && raw.trim().toLowerCase() === "false") return false;
  return fallback;
}

// Types for API responses
export interface LoginRequest {
  email: string;
  password: string;
}

export interface ChangePasswordRequest {
  email: string;
  oldPassword: string;
  newPassword: string;
}

interface PortalLoginRequest {
  portalUserEmail: string;
  portalPassword: string;
}

interface PortalChangePasswordRequest {
  portalUserEmail: string;
  oldPassword: string;
  newPassword: string;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  roleId: number;
  hourlyRate: number;
  portalUserEmail: string;
  portalPassword: string;
  // Must be a real object (NOT a stringified string): the API binds it with
  // System.Text.Json and the SP reads it via JSON_QUERY('$.UserDetails'), which
  // returns NULL for a string — silently dropping the details. See buildUserDetails.
  userDetails: Record<string, unknown>;
}

/// Result of creating an employee. The Dooura row is created whenever success is
/// true, but the matching central VRILIX login is a separate outcome — when
/// vrilixLogin is false the person exists in Dooura and cannot sign in through
/// VRILIX, and vrilixMessage says why.
export interface CreateUserData {
  userId: number;
  vrilixLogin: boolean;
  vrilixStatus: "Provisioned" | "Disabled" | "Skipped" | "AlreadyExists" | "Failed";
  vrilixMessage: string | null;
}

export interface CreateUserResponse {
  success: boolean;
  message: string;
  data: CreateUserData;
  errors: any;
  statusCode: number;
}

// Update user: same shape as create, but portal fields optional (blank password
// = keep current) and userId is sent via header, not in the body.
export interface UpdateUserRequest {
  name: string;
  email: string;
  roleId: number;
  hourlyRate: number;
  portalUserEmail?: string;
  portalPassword?: string;
  // Object, not a string — see CreateUserRequest.userDetails.
  userDetails: Record<string, unknown>;
}

export interface UpdateUserResponse extends CreateUserResponse {}

// Teams API types — matches swagger CreateTeamRequest (postTeam)
export interface CreateTeamRequest {
  teamName: string;
  memberIds: number[];
  /** Team manager / reporter (employee user id) */
  managerId: number;
}

/** Matches swagger UpdateTeamRequest (putTeam) */
export interface UpdateTeamRequest {
  teamName: string;
  memberIds: number[];
  /** Team manager / reporter (employee user id); nullable in swagger */
  managerId?: number | null;
}

export interface TeamApi {
  teamId: number;
  name: string;
  isActive: boolean;
  // Backend returns employees as a JSON-encoded string
  employees: string;
  managerId?: number;
  ManagerId?: number;
  managerName?: string;
  ManagerName?: string;
}

export interface GetTeamsResponse {
  success: boolean;
  message: string;
  data: TeamApi[];
  errors: any;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

export interface CreateTeamResponse {
  success: boolean;
  message: string;
  data: any;
  errors: any;
  timestamp?: string;
  statusCode: number;
  traceId?: string;
}

export interface UpdateTeamResponse extends CreateTeamResponse {}

export interface User {
  clientId: number;
  userId: number;
  userName: string;
  email: string;
  hourlyRate: number;
  skills: string | null;
  role: string;
  roleId?: number;
  /** From login /auth — team managers get the Team Manager dashboard. */
  isManager?: boolean;
  roleContext?: {
    roleId: number;
    roleName: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    detailsJson: string | null;
    details: Record<string, unknown> | null;
  } | null;
}

export interface Tenant {
  clientId: number;
  name: string;
  isValid: boolean;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data: {
    token: string;
    user: User;
    tenant: Tenant;
  };
  errors: any;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

interface AuthRoleDto {
  roleId: number;
  roleName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  detailsJson: string | null;
}

interface AuthRolesResponse {
  success: boolean;
  message: string;
  data: AuthRoleDto[] | null;
  errors: unknown;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

export interface WorkSessionStartRequest {
  userId: number;
  checkInTime: string;
}

export interface WorkSessionStartResponse {
  success: boolean;
  message: string;
  data: {
    sessionId: number;
    userId: number;
    checkInTime: string;
    checkOutTime: string | null;
    totalWorkingTime: number | null;
    totalBreakTime: number | null;
    totalLunchTime: number | null;
    status: string;
    currentActivity: string;
    currentActivityStartTime: string;
    sessionDate: string;
    notes: string | null;
  };
  errors: any;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

export interface WorkSessionEndRequest {
  sessionId: number;
  checkOutTime: string;
  notes?: string;
}

export interface WorkSessionEndResponse {
  success: boolean;
  message: string;
  data: {
    sessionId: number;
    userId: number;
    checkInTime: string;
    checkOutTime: string;
    totalWorkingTime: number;
    totalBreakTime: number;
    totalLunchTime: number;
    status: string;
    currentActivity: string | null;
    currentActivityStartTime: string | null;
    sessionDate: string;
    notes: string | null;
  };
  errors: any;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

// Time Entry Types
export interface TimeEntryStartRequest {
  sessionId: number;
  entryType: string;
  startTime: string;
  notes?: string;
}

export interface TimeEntryStartResponse {
  success: boolean;
  message: string;
  data: {
    timeEntryId: number;
    sessionId: number;
    entryType: string;
    startTime: string;
    endTime: string | null;
    duration: number | null;
    isActive: boolean;
    notes: string;
  };
  errors: any;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

export interface TimeEntryEndRequest {
  sessionId: number;
  entryType: string;
  endTime: string;
  notes?: string;
}

export interface TimeEntryEndResponse {
  success: boolean;
  message: string;
  data: {
    timeEntryId: number;
    sessionId: number;
    entryType: string;
    startTime: string;
    endTime: string;
    duration: number;
    isActive: boolean;
    notes: string;
  };
  errors: any;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

export interface TimeEntry {
  timeEntryId: number;
  sessionId: number;
  entryType: string;
  startTime: string;
  endTime: string | null;
  duration: number | null;
  isActive: boolean;
  notes: string;
}

export interface TimeEntriesResponse {
  success: boolean;
  message: string;
  data: TimeEntry[];
  errors: any;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

// Current Session Types
export interface CurrentSessionData {
  sessionId: number;
  userId: number;
  checkInTime: string;
  checkOutTime: string | null;
  totalWorkingTime: number;
  totalBreakTime: number;
  totalLunchTime: number;
  status: string;
  currentActivity: string;
  currentActivityStartTime: string;
  sessionDate: string;
  notes: string | null;
}

export interface CurrentSessionResponse {
  success: boolean;
  message: string;
  data: CurrentSessionData;
  errors: any;
  timestamp: string;
  statusCode: number;
  traceId: string;
}

export class ApiError extends Error {
  statusCode?: number;
  errors?: any;

  constructor(message: string, statusCode?: number, errors?: any) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

// API Service Class
class ApiService {
  private baseUrl: string;
  private token: string | null = null;
  // BFF mode: the real session is the shared-BFF cookie (server-side). This flag
  // tracks whether we have a live session client-side (set by loadSession()).
  private sessionActive = false;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
    if (usesClientJwt(baseUrl)) {
      // Direct API (PKCE / email login against winserv19): restore the JWT so a
      // refresh can re-validate via /auth/me with Authorization: Bearer.
      this.token = localStorage.getItem('auth_token');
    } else {
      // BFF mode: no client-side JWT. Drop any stale token from the old direct-auth
      // build so nothing sends a bogus Authorization header — the cookie is the auth.
      localStorage.removeItem('auth_token');
    }
  }

  /**
   * Session bootstrap. BFF: cookie-authenticated /auth/me.
   * Direct JWT (winserv19 PKCE / portal login): same endpoint with Bearer token.
   * Uses a raw fetch so a logged-out 401 does NOT trigger the global re-login
   * redirect (the router decides what to do with no session).
   */
  async loadSession(): Promise<User | null> {
    try {
      const headers: Record<string, string> = { accept: '*/*' };
      if (this.token) {
        headers.Authorization = `Bearer ${this.token}`;
      }
      const res = await fetch(`${this.baseUrl}/auth/me`, {
        method: 'GET',
        headers,
        credentials: usesClientJwt(this.baseUrl) ? 'omit' : 'include',
      });
      if (!res.ok) {
        this.sessionActive = false;
        if (usesClientJwt(this.baseUrl)) {
          this.clearToken();
        } else {
          this.clearUserData();
        }
        return null;
      }
      const body = await res.json();
      const u = body?.data?.user;
      if (!u) {
        this.sessionActive = false;
        if (usesClientJwt(this.baseUrl)) {
          this.clearToken();
        } else {
          this.clearUserData();
        }
        return null;
      }

      const roleId = Number(u.roleId);
      let roleContext: User['roleContext'] = null;
      if (Number.isFinite(roleId) && roleId > 0) {
        try { roleContext = await this.fetchRoleById(roleId); } catch { /* non-fatal */ }
      }

      // Preserve login-time isManager when /auth/me omits the field.
      const cachedUser = this.getUserData();
      const meUser = u as Record<string, unknown>;
      const user: User = {
        clientId: Number(u.clientId) || 0,
        userId: Number(u.userId) || 0,
        userName: u.userName || u.name || '',
        email: u.email || '',
        hourlyRate: Number(u.hourlyRate) || 0,
        skills: u.skills ?? null,
        role: u.role || '',
        roleId: Number.isFinite(roleId) ? roleId : undefined,
        isManager: resolveIsManager(meUser, cachedUser?.isManager === true),
        roleContext,
      };
      this.setUserData(user);
      this.sessionActive = true;
      // A confirmed session means any earlier redirect burst is history - reset
      // the budget so a genuine expiry hours from now is not mistaken for a loop.
      clearSsoAttempts(window.sessionStorage);
      return user;
    } catch {
      this.sessionActive = false;
      return null;
    }
  }

  // Store token in localStorage and memory (public method for external use)
  setToken(token: string) {
    this.token = token;
    localStorage.setItem('auth_token', token);
  }

  // Remove token from localStorage and memory
  private clearToken() {
    this.token = null;
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_data');
  }

  // Set logout callback for token expiration
  setLogoutCallback(callback: () => void) {
    tokenService.setLogoutCallback(callback);
  }

  // Validate current token
  validateCurrentToken(): boolean {
    return tokenService.validateToken(this.token);
  }

  // Get current token
  getToken(): string | null {
    return this.token;
  }

  // Get stored user data
  getUserData(): User | null {
    const userData = localStorage.getItem('user_data');
    if (userData) {
      try {
        return JSON.parse(userData);
      } catch {
        return null;
      }
    }
    return null;
  }

  // Get current user ID
  getCurrentUserId(): number | null {
    const userData = this.getUserData();
    return userData ? userData.userId : null;
  }

  // Store user data
  private setUserData(user: User) {
    localStorage.setItem('user_data', JSON.stringify(user));
  }

  private parseRoleDetailsJson(detailsJson: string | null): Record<string, unknown> | null {
    if (!detailsJson || !detailsJson.trim()) return null;
    try {
      return JSON.parse(detailsJson) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private async fetchRoleById(roleId: number): Promise<User["roleContext"]> {
    const response = await this.fetchApi<AuthRolesResponse>(
      `${API_CONFIG.AUTH.ROLES}?roleId=${roleId}`,
      { method: "GET" }
    );

    if (!response.success || !Array.isArray(response.data)) {
      return null;
    }

    const role = response.data.find((r) => r.roleId === roleId);
    if (!role) return null;

    return {
      roleId: role.roleId,
      roleName: role.roleName,
      isActive: role.isActive,
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
      detailsJson: role.detailsJson,
      details: this.parseRoleDetailsJson(role.detailsJson),
    };
  }

  // Clear user data
  private clearUserData() {
    localStorage.removeItem('user_data');
  }

  // Generic fetch method with error handling
  private async fetchApi<T>(
    endpoint: string,
    options: RequestInit = {},
    extras?: { suppressAuthRedirect?: boolean }
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    const defaultHeaders: HeadersInit = {
      'Content-Type': 'application/json',
      'accept': '*/*',
    };

    // Add authorization header if token exists
    if (this.token) {
      defaultHeaders['Authorization'] = `Bearer ${this.token}`;
    }

    const config: RequestInit = {
      ...options,
      // Same-origin (BFF / IIS proxy): include the session cookie.
      // Absolute cross-origin API (local npm run dev, no Vite proxy): omit cookies
      // and rely on the Bearer token — `include` would require CORS credentials.
      credentials: /^https?:\/\//i.test(this.baseUrl) ? 'omit' : 'include',
      headers: {
        ...defaultHeaders,
        ...options.headers,
      },
    };

    // Development mode logging
    if (isDevelopment) {
      console.log('🌐 [FETCH] Making API request:', {
        url,
        method: options.method || 'GET',
        headers: {
          ...config.headers,
          'Authorization': (config.headers as any)?.['Authorization'] ? 
            `${(config.headers as any)['Authorization'].toString().substring(0, 20)}...` : 
            'NO AUTH'
        },
        body: options.body ? JSON.parse(options.body as string) : undefined
      });
    }

    try {
      const response = await fetch(url, config);
      
      // Development mode logging
      if (isDevelopment) {
        console.log('📡 [FETCH] Response received:', {
          status: response.status,
          statusText: response.statusText,
          ok: response.ok,
          headers: Object.fromEntries(response.headers.entries())
        });
      }
      
      let data;
      try {
        data = await response.json();
      } catch (jsonError) {
        // Handle cases where response is not valid JSON (like 401 with empty body)
        console.error('❌ [FETCH] JSON parsing failed:', jsonError);
        data = {
          success: false,
          message: `HTTP ${response.status}: ${response.statusText}`,
          statusCode: response.status
        };
      }
      
      // Development mode logging
      if (isDevelopment) {
        console.log('📊 [FETCH] Response data:', data);
      }
      
      if (!response.ok) {
        // Always log errors, even in production
        console.error('❌ [FETCH] API Error:', {
          status: response.status,
          statusText: response.statusText,
          data
        });
        
        // Handle 401 Unauthorized — clear session and send user to email login.
        // Skip redirect for pre-auth flows (e.g. change-password on the login page).
        if (response.status === 401 && !extras?.suppressAuthRedirect) {
          console.warn('🔐 [FETCH] Unauthorized — redirecting to login');
          this.sessionActive = false;
          this.clearUserData();
          const path = window.location.pathname;
          if (!path.startsWith('/login') && !path.startsWith('/auth/callback')) {
            window.location.assign('/login?sso_error=session_expired');
          }
          throw new ApiError('Session expired. Please log in again.', 401);
        }
        
        // Handle API error response format
        if (data.errors && Array.isArray(data.errors)) {
          throw new ApiError(
            data.message || 'API Error',
            data.statusCode || response.status,
            data.errors
          );
        }
        throw new ApiError(
          data.message || `HTTP error! status: ${response.status}`,
          data.statusCode || response.status
        );
      }

      // Development mode logging
      if (isDevelopment) {
        console.log('✅ [FETCH] Request successful');
      }
      return data;
    } catch (error) {
      // Always log errors, even in production
      console.error('❌ [FETCH] Request failed:', error);
      
      if (error instanceof ApiError) {
        throw error;
      }
      if (error instanceof Error) {
        throw new ApiError(error.message);
      }
      throw new ApiError('An unexpected error occurred');
    }
  }

  // Change password (login page / pre-auth). Maps to POST /auth/change-password.
  async changePassword(request: ChangePasswordRequest): Promise<{ success?: boolean; message?: string }> {
    try {
      const payload: PortalChangePasswordRequest = {
        portalUserEmail: request.email,
        oldPassword: request.oldPassword,
        newPassword: request.newPassword,
      };

      const response = await this.fetchApi<{ success?: boolean; message?: string; errors?: string[] }>(
        API_CONFIG.AUTH.CHANGE_PASSWORD,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
        { suppressAuthRedirect: true }
      );

      if (response && response.success === false) {
        throw new ApiError(
          response.message || 'Failed to change password',
          400,
          response.errors
        );
      }

      return response;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to change password'
      );
    }
  }

  // Login method
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    try {
      const payload: PortalLoginRequest = {
        portalUserEmail: credentials.email,
        portalPassword: credentials.password,
      };

      const response = await this.fetchApi<LoginResponse>(API_CONFIG.AUTH.LOGIN, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (response.success && response.data.token) {
        // Store token and user data
        this.setToken(response.data.token);
        const roleId = Number((response.data.user as User & { roleId?: unknown }).roleId);
        let roleContext: User["roleContext"] = null;
        if (Number.isFinite(roleId) && roleId > 0) {
          try {
            roleContext = await this.fetchRoleById(roleId);
          } catch (error) {
            console.warn("Failed to fetch role context during login:", error);
          }
        }

        const loginUser = response.data.user as User & Record<string, unknown>;
        this.setUserData({
          ...response.data.user,
          roleId: Number.isFinite(roleId) ? roleId : undefined,
          isManager: resolveIsManager(loginUser, false),
          roleContext,
        });
        this.sessionActive = true;
        clearSsoAttempts(window.sessionStorage);

        return response;
      } else {
        throw new Error(response.message || 'Login failed');
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Login failed'
      );
    }
  }

  // Central VRILIX SSO: exchange the OAuth code (PKCE) for a Dooura session.
  // Mirrors login(): stores the returned Dooura token + user exactly the same way,
  // so the rest of the app (bootstrap, selectors, role context) is unchanged.
  async ssoExchange(code: string, codeVerifier: string, redirectUri: string): Promise<LoginResponse> {
    try {
      const response = await this.fetchApi<LoginResponse>(API_CONFIG.AUTH.SSO_EXCHANGE, {
        method: 'POST',
        body: JSON.stringify({ code, codeVerifier, redirectUri }),
      });

      if (response.success && response.data.token) {
        this.setToken(response.data.token);
        const roleId = Number((response.data.user as User & { roleId?: unknown }).roleId);
        let roleContext: User["roleContext"] = null;
        if (Number.isFinite(roleId) && roleId > 0) {
          try {
            roleContext = await this.fetchRoleById(roleId);
          } catch (error) {
            console.warn("Failed to fetch role context during SSO:", error);
          }
        }

        const ssoUser = response.data.user as User & Record<string, unknown>;
        this.setUserData({
          ...response.data.user,
          roleId: Number.isFinite(roleId) ? roleId : undefined,
          isManager: resolveIsManager(ssoUser, false),
          roleContext,
        });
        this.sessionActive = true;
        clearSsoAttempts(window.sessionStorage);

        return response;
      } else {
        throw new Error(response.message || 'SSO login failed');
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'SSO login failed'
      );
    }
  }

  // Refresh role context from API for existing session (used on app boot/refresh)
  async refreshUserRoleContext(): Promise<void> {
    const user = this.getUserData();
    if (!user) return;

    const roleId = Number((user as User & { roleId?: unknown }).roleId);
    if (!Number.isFinite(roleId) || roleId <= 0) return;

    let roleContext: User["roleContext"] = null;
    try {
      roleContext = await this.fetchRoleById(roleId);
    } catch (error) {
      console.warn("Failed to refresh role context:", error);
      return;
    }

    // Keep isManager in sync when /auth/me explicitly returns it. If the field
    // is omitted (common), preserve the login-cached value so Team Manager
    // dashboard does not disappear after hard refresh.
    let isManager = user.isManager === true;
    try {
      const headers: Record<string, string> = { accept: "*/*" };
      if (this.token) headers.Authorization = `Bearer ${this.token}`;
      const res = await fetch(`${this.baseUrl}/auth/me`, {
        method: "GET",
        headers,
        credentials: usesClientJwt(this.baseUrl) ? "omit" : "include",
      });
      if (res.ok) {
        const body = await res.json();
        const u = body?.data?.user as Record<string, unknown> | undefined;
        if (u) {
          isManager = resolveIsManager(u, isManager);
        }
      }
    } catch {
      // Non-fatal — keep the existing isManager flag.
    }

    this.setUserData({
      ...user,
      roleId,
      isManager,
      roleContext,
    });
  }

  // Create user method
  async createUser(request: CreateUserRequest): Promise<CreateUserResponse> {
    try {
      const response = await this.authenticatedRequest<CreateUserResponse>(API_CONFIG.USERS.CREATE, {
        method: 'POST',
        body: JSON.stringify(request),
      });

      if (response.success) {
        return response;
      } else {
        throw new ApiError(
          response.message || 'Failed to create user',
          response.statusCode,
          response.errors
        );
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to create user'
      );
    }
  }

  // Update user method (userId via header, mirrors updateTeam)
  async updateUser(userId: number, request: UpdateUserRequest): Promise<UpdateUserResponse> {
    try {
      const response = await this.authenticatedRequest<UpdateUserResponse>(
        API_CONFIG.USERS.UPDATE,
        {
          method: 'PUT',
          headers: {
            userId: String(userId),
          },
          body: JSON.stringify(request),
        }
      );

      if (response.success) {
        return response;
      }

      throw new ApiError(
        response.message || 'Failed to update user',
        response.statusCode,
        response.errors
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to update user'
      );
    }
  }

  // Create team method
  async createTeam(request: CreateTeamRequest): Promise<CreateTeamResponse> {
    try {
      const response = await this.authenticatedRequest<CreateTeamResponse>(
        API_CONFIG.TEAMS.CREATE,
        {
          method: 'POST',
          body: JSON.stringify(request),
        }
      );

      if (response.success) {
        return response;
      }

      throw new ApiError(
        response.message || 'Failed to create team',
        response.statusCode,
        response.errors
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to create team'
      );
    }
  }

  // Get all teams method
  async getAllTeams(): Promise<GetTeamsResponse> {
    try {
      const response = await this.authenticatedRequest<GetTeamsResponse>(
        API_CONFIG.TEAMS.LIST,
        { method: 'GET' }
      );

      if (response.success) {
        return response;
      }

      throw new ApiError(
        response.message || 'Failed to load teams',
        response.statusCode,
        response.errors
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to load teams'
      );
    }
  }

  // Update team method (rename + member changes + manager)
  async updateTeam(teamId: number, request: UpdateTeamRequest): Promise<UpdateTeamResponse> {
    try {
      const response = await this.authenticatedRequest<UpdateTeamResponse>(
        API_CONFIG.TEAMS.UPDATE,
        {
          method: 'PUT',
          headers: {
            teamId: String(teamId),
          },
          body: JSON.stringify(request),
        }
      );

      if (response.success) {
        return response;
      }

      throw new ApiError(
        response.message || 'Failed to update team',
        response.statusCode,
        response.errors
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to update team'
      );
    }
  }

  /** Soft-deactivate / reactivate a team (`teamDeactivate` headers: teamId, isActive). */
  async deactivateTeam(
    teamId: number,
    isActive = false
  ): Promise<UpdateTeamResponse> {
    try {
      const response = await this.authenticatedRequest<UpdateTeamResponse>(
        API_CONFIG.TEAMS.DEACTIVATE,
        {
          method: 'DELETE',
          headers: {
            teamId: String(teamId),
            isActive: String(isActive),
          },
        }
      );

      if (response.success) {
        return response;
      }

      throw new ApiError(
        response.message || 'Failed to update team status',
        response.statusCode,
        response.errors
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to update team status'
      );
    }
  }

  // Logout method
  logout() {
    this.sessionActive = false;
    this.clearToken();
    this.clearUserData();
  }

  // Check if user is authenticated.
  // Direct JWT: live session flag, in-memory/localStorage token, or cached user.
  // BFF: loadSession() succeeded (cookie) or cached user — not a client token.
  isAuthenticated(): boolean {
    if (usesClientJwt(this.baseUrl)) {
      return this.sessionActive || Boolean(this.token) || this.getUserData() !== null;
    }
    return this.sessionActive || this.getUserData() !== null;
  }

  // Get authorization headers for authenticated requests
  getAuthHeaders(): HeadersInit {
    if (!this.token) {
      return {};
    }
    
    return {
      'Authorization': `Bearer ${this.token}`,
    };
  }

  // Start work session
  async startWorkSession(request: WorkSessionStartRequest): Promise<WorkSessionStartResponse> {
    try {
      const response = await this.fetchApi<WorkSessionStartResponse>(API_CONFIG.TIMEDESK.START, {
        method: 'POST',
        body: JSON.stringify(request),
      });

      if (response.success) {
        return response;
      } else {
        throw new ApiError(
          response.message || 'Failed to start work session',
          response.statusCode,
          response.errors
        );
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to start work session'
      );
    }
  }

  // End work session
  async endWorkSession(request: WorkSessionEndRequest): Promise<WorkSessionEndResponse> {
    try {
      const response = await this.fetchApi<WorkSessionEndResponse>(API_CONFIG.TIMEDESK.END, {
        method: 'POST',
        body: JSON.stringify(request),
      });

      if (response.success) {
        return response;
      } else {
        throw new ApiError(
          response.message || 'Failed to end work session',
          response.statusCode,
          response.errors
        );
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to end work session'
      );
    }
  }

  // Start time entry
  async startTimeEntry(request: TimeEntryStartRequest): Promise<TimeEntryStartResponse> {
    try {
      const response = await this.fetchApi<TimeEntryStartResponse>(API_CONFIG.TIMEDESK.ENTRY.START, {
        method: 'POST',
        body: JSON.stringify(request),
      });

      if (response.success) {
        return response;
      } else {
        throw new ApiError(
          response.message || 'Failed to start time entry',
          response.statusCode,
          response.errors
        );
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to start time entry'
      );
    }
  }

  // End time entry
  async endTimeEntry(request: TimeEntryEndRequest): Promise<TimeEntryEndResponse> {
    try {
      const response = await this.fetchApi<TimeEntryEndResponse>(API_CONFIG.TIMEDESK.ENTRY.END, {
        method: 'POST',
        body: JSON.stringify(request),
      });

      if (response.success) {
        return response;
      } else {
        throw new ApiError(
          response.message || 'Failed to end time entry',
          response.statusCode,
          response.errors
        );
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to end time entry'
      );
    }
  }

  // Get time entries for a session
  async getTimeEntries(sessionId: number): Promise<TimeEntriesResponse> {
    try {
      const response = await this.fetchApi<TimeEntriesResponse>(API_CONFIG.TIMEDESK.ENTRY.SESSION(sessionId), {
        method: 'GET',
      });

      if (response.success) {
        return response;
      } else {
        throw new ApiError(
          response.message || 'Failed to get time entries',
          response.statusCode,
          response.errors
        );
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to get time entries'
      );
    }
  }

  // Get active time entry
  async getActiveTimeEntry(sessionId: number): Promise<TimeEntryStartResponse | null> {
    try {
      const response = await this.fetchApi<TimeEntriesResponse>(API_CONFIG.TIMEDESK.ENTRY.ACTIVE(sessionId), {
        method: 'GET',
      });

      if (response.success && response.data.length > 0) {
        const activeEntry = response.data.find(entry => entry.isActive);
        if (activeEntry) {
          return {
            success: true,
            message: 'Active time entry found',
            data: activeEntry,
            errors: null,
            timestamp: response.timestamp,
            statusCode: response.statusCode,
            traceId: response.traceId
          };
        }
      }
      return null;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to get active time entry'
      );
    }
  }

  // Get current work session
  async getCurrentSession(userId?: number, sessionId?: number): Promise<CurrentSessionResponse> {
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    try {
      const userIdParam = userId || this.getCurrentUserId();

      // Development mode logging
      if (isDevelopment) {
        console.log('🌐 [API] getCurrentSession request:', {
          userId,
          userIdParam,
          sessionId,
          token: this.token ? `${this.token.substring(0, 20)}...` : 'NO TOKEN',
          endpoint: `/timedesk/current?userId=${userIdParam}${sessionId ? `&sessionId=${sessionId}` : ''}`
        });
      }
      
      if (!userIdParam) {
        console.error('❌ [API] getCurrentSession failed: User ID is required');
        throw new ApiError('User ID is required to get current session');
      }

      // Build the endpoint with both userId and sessionId if provided
      const endpoint = `${API_CONFIG.TIMEDESK.CURRENT}?userId=${userIdParam}${sessionId ? `&sessionId=${sessionId}` : ''}`;
      
      const response = await this.fetchApi<CurrentSessionResponse>(endpoint, {
        method: 'GET',
      });

      // Development mode logging
      if (isDevelopment) {
        console.log('📡 [API] getCurrentSession response:', {
          success: response.success,
          statusCode: response.statusCode,
          message: response.message,
          data: response.data,
          timestamp: response.timestamp,
          traceId: response.traceId
        });
      }

      if (response.success) {
        return response;
      } else {
        // Always log errors, even in production
        console.error('❌ [API] getCurrentSession failed:', {
          message: response.message,
          statusCode: response.statusCode,
          errors: response.errors
        });
        throw new ApiError(
          response.message || 'Failed to get current session',
          response.statusCode,
          response.errors
        );
      }
    } catch (error) {
      // Always log errors, even in production
      console.error('❌ [API] getCurrentSession error:', error);
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError(
        error instanceof Error ? error.message : 'Failed to get current session'
      );
    }
  }

  // Make authenticated API calls.
  // BFF mode: auth is the shared-BFF session cookie (server-side), NOT a client-side
  // JWT — `this.token` is always null here, so the old `if (!this.token) throw` guard
  // wrongly blocked every call (empty Employees/Teams lists). Same-origin fetch sends
  // the cookie automatically; the BFF injects the native bearer downstream.
  async authenticatedRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    return this.fetchApi<T>(endpoint, options);
  }
}

// Create singleton instance
export const apiService = new ApiService();
