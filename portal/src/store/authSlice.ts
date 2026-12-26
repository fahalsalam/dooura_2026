import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiService, type LoginRequest, type User } from "@/services/api";
import { canAccessRoute, canAuthViewModule, isAdminRole } from "@/store/auth-permissions";
import type { RootState } from "@/store";

type AuthState = {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isBootstrapped: boolean;
  isLoading: boolean;
  error: string | null;
};

type AuthSnapshot = {
  token: string | null;
  user: User | null;
};

type AuthSnapshotRequired = {
  token: string;
  user: User;
};

function normalizeRoleContext(user: User | null): User | null {
  if (!user?.roleContext) return user;

  const current = user.roleContext;
  const details =
    current.details ??
    (() => {
      if (!current.detailsJson?.trim()) return null;
      try {
        return JSON.parse(current.detailsJson) as Record<string, unknown>;
      } catch {
        return null;
      }
    })();

  const detailsJson =
    current.detailsJson ??
    (details ? JSON.stringify(details) : null);

  return {
    ...user,
    roleContext: {
      ...current,
      details,
      detailsJson,
    },
  };
}

function readAuthSnapshot(): AuthSnapshot {
  const user = normalizeRoleContext(apiService.getUserData());
  // BFF mode: the JWT lives in the server-side cookie, not the client. Use a
  // synthetic session marker so the existing `token && user` checks keep working
  // without ever exposing (or attaching) a real token in the browser.
  return {
    token: apiService.isAuthenticated() ? 'bff-session' : null,
    user,
  };
}

function buildAuthState(snapshot: AuthSnapshot): AuthState {
  const isAuthenticated = Boolean(snapshot.token && snapshot.user);
  return {
    token: snapshot.token,
    user: snapshot.user,
    isAuthenticated,
    isAdmin: isAuthenticated && isAdminRole(snapshot.user?.role),
    isBootstrapped: false,
    isLoading: false,
    error: null,
  };
}

const initialState: AuthState = buildAuthState(readAuthSnapshot());

export const bootstrapAuthThunk = createAsyncThunk("auth/bootstrap", async () => {
  // BFF mode: ask the server (cookie-authenticated) who we are. If a session
  // exists this caches the full user; if not it returns null and the router
  // sends the user to the BFF sign-in.
  await apiService.loadSession();
  return readAuthSnapshot();
});

export const loginThunk = createAsyncThunk(
  "auth/login",
  async (credentials: LoginRequest): Promise<AuthSnapshotRequired> => {
    await apiService.login(credentials);
    const snapshot = readAuthSnapshot();
    if (!snapshot.token || !snapshot.user) {
      throw new Error("Login succeeded but auth state is incomplete.");
    }
    return {
      token: snapshot.token,
      user: snapshot.user,
    };
  }
);

export const ssoExchangeThunk = createAsyncThunk(
  "auth/ssoExchange",
  async (args: { code: string; codeVerifier: string; redirectUri: string }): Promise<AuthSnapshotRequired> => {
    await apiService.ssoExchange(args.code, args.codeVerifier, args.redirectUri);
    const snapshot = readAuthSnapshot();
    if (!snapshot.token || !snapshot.user) {
      throw new Error("SSO succeeded but auth state is incomplete.");
    }
    return {
      token: snapshot.token,
      user: snapshot.user,
    };
  }
);

export const refreshRoleContextThunk = createAsyncThunk(
  "auth/refreshRoleContext",
  async () => {
    await apiService.refreshUserRoleContext();
    return readAuthSnapshot();
  }
);

export const logoutThunk = createAsyncThunk("auth/logout", async () => {
  apiService.logout();
  return readAuthSnapshot();
});

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapAuthThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(bootstrapAuthThunk.fulfilled, (state, action) => {
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.isAuthenticated = Boolean(action.payload.token && action.payload.user);
        state.isAdmin = state.isAuthenticated && isAdminRole(action.payload.user?.role);
        state.isBootstrapped = true;
        state.isLoading = false;
      })
      .addCase(bootstrapAuthThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.isBootstrapped = true;
        state.error = action.error.message ?? "Failed to bootstrap auth state.";
      })
      .addCase(loginThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.isAdmin = isAdminRole(action.payload.user?.role);
        state.isLoading = false;
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? "Login failed.";
      })
      .addCase(ssoExchangeThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(ssoExchangeThunk.fulfilled, (state, action) => {
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.isAdmin = isAdminRole(action.payload.user?.role);
        state.isLoading = false;
      })
      .addCase(ssoExchangeThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? "SSO login failed.";
      })
      .addCase(refreshRoleContextThunk.fulfilled, (state, action) => {
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.isAuthenticated = Boolean(action.payload.token && action.payload.user);
        state.isAdmin = state.isAuthenticated && isAdminRole(action.payload.user?.role);
      })
      .addCase(refreshRoleContextThunk.rejected, (state, action) => {
        state.error = action.error.message ?? "Failed to refresh role context.";
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.token = null;
        state.user = null;
        state.isAuthenticated = false;
        state.isAdmin = false;
        state.isLoading = false;
        state.error = null;
      });
  },
});

export const authReducer = authSlice.reducer;

export const selectAuthState = (state: RootState) => state.auth;
export const selectAuthUser = (state: RootState) => state.auth.user;
export const selectAuthToken = (state: RootState) => state.auth.token;
export const selectHasSession = (state: RootState) => state.auth.isAuthenticated;
export const selectIsAdmin = (state: RootState) => state.auth.isAdmin;
export const selectIsManager = (state: RootState) =>
  state.auth.user?.isManager === true;
export const selectAuthLoading = (state: RootState) => state.auth.isLoading;
export const selectRoleContext = (state: RootState) => state.auth.user?.roleContext ?? null;
export const selectRoleDetailsJson = (state: RootState) =>
  state.auth.user?.roleContext?.detailsJson ?? null;
export const selectUserRoleName = (state: RootState) => state.auth.user?.role ?? "";
export const selectCanViewModule = (module: string) => (state: RootState) =>
  canAuthViewModule(state.auth.user, module);
export const selectCanAccessRoute = (href: string) => (state: RootState) =>
  canAccessRoute(state.auth.user, href);
