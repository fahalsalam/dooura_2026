import { apiClient } from "@/services/api-client";
import { API_CONFIG } from "@/services/api-config";
import {
  extractBrandingFromOnboarding,
  getOnboarding,
  updateOnboardingBranding,
} from "@/services/onboardingService";

export interface BrandingDto {
  brandingId: number;
  clientId: number;
  companyName: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  accentColor: string | null;
  themeMode: string | null;
  detailsJson: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface UpdateBrandingRequest {
  companyName?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  accentColor?: string | null;
  themeMode?: string | null;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T | null;
  errors?: unknown;
  timestamp?: string;
  statusCode?: number;
}

async function getBrandingLegacy(): Promise<ApiResponse<BrandingDto>> {
  const { data } = await apiClient.get<ApiResponse<BrandingDto>>(
    API_CONFIG.BRANDING.BASE
  );
  return data;
}

async function updateBrandingLegacy(
  body: UpdateBrandingRequest
): Promise<ApiResponse<BrandingDto>> {
  const { data } = await apiClient.put<ApiResponse<BrandingDto>>(
    API_CONFIG.BRANDING.BASE,
    body
  );
  return data;
}

/**
 * Prefer Onboarding GET (`/api/v1/onboarding`) for settings + global accent.
 * Falls back to legacy `/api/v1/branding` if onboarding is unavailable.
 */
export async function getBranding(): Promise<ApiResponse<BrandingDto>> {
  try {
    const onboarding = await getOnboarding();
    const extracted = extractBrandingFromOnboarding(onboarding.data);
    if (onboarding.success && extracted) {
      return {
        success: true,
        message: onboarding.message,
        data: extracted,
        statusCode: onboarding.statusCode,
      };
    }
  } catch {
    /* fall through to legacy branding */
  }

  return getBrandingLegacy();
}

/**
 * Prefer Onboarding PUT (`/api/v1/onboarding/branding`).
 * Falls back to legacy `/api/v1/branding`.
 */
export async function updateBranding(
  body: UpdateBrandingRequest
): Promise<ApiResponse<BrandingDto>> {
  try {
    const res = await updateOnboardingBranding(body);
    const extracted = extractBrandingFromOnboarding(res.data ?? null);
    if (res.success && extracted) {
      return {
        success: true,
        message: res.message,
        data: extracted,
        statusCode: res.statusCode,
      };
    }
  } catch {
    /* fall through */
  }

  return updateBrandingLegacy(body);
}
