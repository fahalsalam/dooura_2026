// api-client.ts
import axios from "axios";
import { API_CONFIG } from "./api-config";
import { apiService } from "./api";

export const apiClient = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  // Same-origin BFF/IIS: send session cookie. Absolute API in local dev: omit
  // (Bearer only) so CORS does not require Allow-Credentials.
  withCredentials: !/^https?:\/\//i.test(API_CONFIG.BASE_URL),
  headers: {
    "Content-Type": "application/json",
    accept: "*/*",
  },
});

apiClient.interceptors.request.use((config) => {
  // BFF mode returns no client-side token, so this no-ops — the cookie is the
  // auth. Kept so a direct-API dev build (which does set a token) still works.
  const token = apiService.getToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});