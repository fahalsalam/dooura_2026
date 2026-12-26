import { apiClient } from "@/services/api-client";
import { API_CONFIG } from "@/services/api-config";

export interface OnboardingApiResponse<T> {
  success: boolean;
  message?: string;
  data: T | null;
  errors?: unknown;
  timestamp?: string;
  statusCode?: number;
}

export interface OnboardingBrandingFields {
  brandingId?: number;
  clientId?: number;
  companyName?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  accentColor?: string | null;
  themeMode?: string | null;
  detailsJson?: string | null;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string | null;
}

/** Nested / flat shapes the onboarding GET may return. */
export interface OnboardingState extends OnboardingBrandingFields {
  isComplete?: boolean;
  isCompleted?: boolean;
  completed?: boolean;
  currentStep?: string | null;
  step?: string | null;
  branding?: OnboardingBrandingFields | null;
  companyProfile?: Record<string, unknown> | null;
  company?: Record<string, unknown> | null;
}

/** Swagger `CompanyProfileRequest` for PUT `/onboarding/company-profile`. */
export interface UpdateOnboardingCompanyProfileRequest {
  companyName?: string | null;
  legalName?: string | null;
  industry?: string | null;
  companySize?: string | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  countryCode?: string | null;
  timeZone?: string | null;
  currency?: string | null;
  weekStartsOn?: number | null;
  screenshotMinute?: number | null;
}

export interface UpdateOnboardingBrandingRequest {
  companyName?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  accentColor?: string | null;
  themeMode?: string | null;
}

export interface NormalizedBranding {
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

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const v = obj[key];
    if (typeof v === "string" && v.trim()) return v;
  }
  return null;
}

/** Normalize onboarding / branding payload into branding fields we care about. */
export function extractBrandingFromOnboarding(
  payload: OnboardingState | OnboardingBrandingFields | null | undefined
): NormalizedBranding | null {
  if (!payload) return null;

  const root = asRecord(payload) ?? {};
  const nested = asRecord(root.branding) ?? asRecord(root.Branding) ?? null;

  const source = nested ?? root;
  const primaryColor =
    pickString(source, ["primaryColor", "PrimaryColor", "accentColor", "AccentColor"]) ??
    null;
  const accentColor =
    pickString(source, ["accentColor", "AccentColor", "primaryColor", "PrimaryColor"]) ??
    primaryColor;
  const companyName = pickString(source, ["companyName", "CompanyName"]);
  const logoUrl = pickString(source, ["logoUrl", "LogoUrl"]);
  const themeMode = pickString(source, ["themeMode", "ThemeMode"]);

  if (!primaryColor && !accentColor && !companyName && !logoUrl && !nested) {
    if (!nested && !("brandingId" in source) && !("BrandingId" in source)) {
      return null;
    }
  }

  const brandingId = Number(source.brandingId ?? source.BrandingId ?? 0) || 0;
  const clientId = Number(source.clientId ?? source.ClientId ?? 0) || 0;

  return {
    brandingId,
    clientId,
    companyName,
    logoUrl,
    primaryColor,
    accentColor,
    themeMode,
    detailsJson:
      typeof source.detailsJson === "string"
        ? source.detailsJson
        : typeof source.DetailsJson === "string"
          ? (source.DetailsJson as string)
          : null,
    isActive: source.isActive !== false && source.IsActive !== false,
    createdAt:
      typeof source.createdAt === "string"
        ? source.createdAt
        : typeof source.CreatedAt === "string"
          ? (source.CreatedAt as string)
          : "",
    updatedAt:
      typeof source.updatedAt === "string"
        ? source.updatedAt
        : typeof source.UpdatedAt === "string"
          ? (source.UpdatedAt as string)
          : null,
  };
}

export async function getOnboarding(): Promise<OnboardingApiResponse<OnboardingState>> {
  const { data } = await apiClient.get<OnboardingApiResponse<OnboardingState>>(
    API_CONFIG.ONBOARDING.BASE
  );
  return data;
}

export async function getOnboardingCompanyProfile(): Promise<
  OnboardingApiResponse<Record<string, unknown>>
> {
  const { data } = await apiClient.get<OnboardingApiResponse<Record<string, unknown>>>(
    API_CONFIG.ONBOARDING.COMPANY_PROFILE
  );
  return data;
}

export async function updateOnboardingCompanyProfile(
  body: UpdateOnboardingCompanyProfileRequest
): Promise<OnboardingApiResponse<Record<string, unknown> | OnboardingState>> {
  const { data } = await apiClient.put<
    OnboardingApiResponse<Record<string, unknown> | OnboardingState>
  >(API_CONFIG.ONBOARDING.COMPANY_PROFILE, body);
  return data;
}

export async function updateOnboardingBranding(
  body: UpdateOnboardingBrandingRequest
): Promise<OnboardingApiResponse<OnboardingState | OnboardingBrandingFields>> {
  const { data } = await apiClient.put<
    OnboardingApiResponse<OnboardingState | OnboardingBrandingFields>
  >(API_CONFIG.ONBOARDING.BRANDING, body);
  return data;
}

export async function skipOnboardingBranding(): Promise<
  OnboardingApiResponse<OnboardingState>
> {
  const { data } = await apiClient.post<OnboardingApiResponse<OnboardingState>>(
    API_CONFIG.ONBOARDING.BRANDING_SKIP
  );
  return data;
}

export async function completeOnboarding(): Promise<OnboardingApiResponse<OnboardingState>> {
  const { data } = await apiClient.post<OnboardingApiResponse<OnboardingState>>(
    API_CONFIG.ONBOARDING.COMPLETE
  );
  return data;
}
