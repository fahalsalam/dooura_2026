import type { CompanyProfile, CompanyProfilePatch } from "@/types/company";
import {
  getOnboardingCompanyProfile,
  updateOnboardingCompanyProfile,
  type UpdateOnboardingCompanyProfileRequest,
} from "@/services/onboardingService";

/**
 * Company profile via Dooura Onboarding API:
 *   GET  /api/v1/onboarding/company-profile
 *   PUT  /api/v1/onboarding/company-profile
 */

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function pickStr(row: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const v = row[key];
    if (v == null) continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return null;
}

function pickNum(row: Record<string, unknown>, ...keys: string[]): number | null {
  for (const key of keys) {
    const v = row[key];
    if (v == null || v === "") continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

const PROFILE_VALUE_KEYS = [
  "companyName",
  "CompanyName",
  "legalName",
  "LegalName",
  "email",
  "Email",
  "phone",
  "Phone",
  "countryCode",
  "CountryCode",
  "currency",
  "Currency",
  "timeZone",
  "TimeZone",
  "addressLine1",
  "AddressLine1",
  "industry",
  "Industry",
  "website",
  "Website",
  "city",
  "City",
  "weekStartsOn",
  "WeekStartsOn",
  "screenshotMinute",
  "ScreenshotMinute",
] as const;

function hasProfileValue(row: Record<string, unknown> | null): boolean {
  if (!row) return false;
  return PROFILE_VALUE_KEYS.some((key) => {
    if (!(key in row)) return false;
    const value = row[key];
    if (value == null) return false;
    if (typeof value === "number") return Number.isFinite(value);
    return String(value).trim() !== "";
  });
}

/**
 * Unwrap nested company-profile payloads from onboarding responses.
 * Descend only into a nested object that actually carries profile fields.
 * A PUT often returns `{ message, data: null }` or an onboarding wrapper;
 * treating that wrapper as the profile blanks every field.
 */
export function unwrapCompanyProfilePayload(data: unknown): Record<string, unknown> {
  const root = asRecord(data);
  if (!root) return {};
  const nestedKeys = [
    "companyProfile",
    "CompanyProfile",
    "company",
    "Company",
    "profile",
    "Profile",
    "data",
    "Data",
  ];
  for (const key of nestedKeys) {
    const nested = asRecord(root[key]);
    if (hasProfileValue(nested)) return nested as Record<string, unknown>;
  }
  return root;
}

export function normalizeCompanyProfile(raw: unknown): CompanyProfile {
  const src = unwrapCompanyProfilePayload(raw);
  const companyName =
    pickStr(src, "companyName", "CompanyName", "name", "Name") ?? "";
  const legalName =
    pickStr(src, "legalName", "LegalName", "tradeName", "TradeName") ?? null;
  const email =
    pickStr(src, "email", "Email", "contactEmail", "ContactEmail", "primaryEmail") ??
    null;
  const phone =
    pickStr(src, "phone", "Phone", "contactPhone", "ContactPhone") ?? null;
  const currency =
    pickStr(src, "currency", "Currency", "baseCurrency", "BaseCurrency") ?? null;
  const timeZone =
    pickStr(src, "timeZone", "TimeZone", "timezone", "Timezone") ?? null;
  const countryCode =
    pickStr(src, "countryCode", "CountryCode", "country", "Country") ?? "";
  const weekStartsOn = pickNum(src, "weekStartsOn", "WeekStartsOn");
  const screenshotMinute = pickNum(src, "screenshotMinute", "ScreenshotMinute");
  const decimalPlaces = pickNum(src, "decimalPlaces", "DecimalPlaces") ?? 2;
  const clientId = pickNum(src, "clientId", "ClientId") ?? 0;

  let taxIds: Record<string, string> = {};
  const taxRaw = src.taxIds ?? src.TaxIds;
  if (taxRaw && typeof taxRaw === "object" && !Array.isArray(taxRaw)) {
    taxIds = Object.fromEntries(
      Object.entries(taxRaw as Record<string, unknown>).map(([k, v]) => [
        k,
        v == null ? "" : String(v),
      ])
    );
  }

  const regionalFromApi = asRecord(src.regionalSettings ?? src.RegionalSettings);
  const regionalSettings = {
    baseCurrency:
      pickStr(regionalFromApi ?? {}, "baseCurrency", "BaseCurrency") ??
      currency ??
      undefined,
    fiscalYear:
      pickStr(regionalFromApi ?? {}, "fiscalYear", "FiscalYear") ?? undefined,
    timeZone:
      pickStr(regionalFromApi ?? {}, "timeZone", "TimeZone") ?? timeZone ?? undefined,
    dateFormat:
      pickStr(regionalFromApi ?? {}, "dateFormat", "DateFormat") ?? undefined,
    dateSeparator:
      pickStr(regionalFromApi ?? {}, "dateSeparator", "DateSeparator") ?? undefined,
  };

  return {
    clientId,
    companyName,
    legalName,
    industry: pickStr(src, "industry", "Industry"),
    companySize: pickStr(src, "companySize", "CompanySize"),
    website: pickStr(src, "website", "Website"),
    phone,
    email,
    addressLine1: pickStr(src, "addressLine1", "AddressLine1"),
    addressLine2: pickStr(src, "addressLine2", "AddressLine2"),
    city: pickStr(src, "city", "City"),
    state: pickStr(src, "state", "State"),
    postalCode: pickStr(src, "postalCode", "PostalCode"),
    countryCode,
    timeZone,
    currency,
    weekStartsOn,
    screenshotMinute,
    tradeName: legalName,
    contactEmail: email,
    contactPhone: phone,
    primaryEmail: email,
    status: pickStr(src, "status", "Status") ?? "active",
    taxIds,
    logoUrl: pickStr(src, "logoUrl", "LogoUrl"),
    stampUrl: pickStr(src, "stampUrl", "StampUrl"),
    signatureUrl: pickStr(src, "signatureUrl", "SignatureUrl"),
    brandKit: asRecord(src.brandKit ?? src.BrandKit) ?? {},
    regionalSettings,
    decimalPlaces,
    updatedAt: pickStr(src, "updatedAt", "UpdatedAt"),
  };
}

/** Map UI patch → Swagger CompanyProfileRequest body. */
export function toCompanyProfileRequest(
  patch: CompanyProfilePatch
): UpdateOnboardingCompanyProfileRequest {
  const currency =
    patch.currency ?? patch.regionalSettings?.baseCurrency ?? undefined;
  const timeZone =
    patch.timeZone ?? patch.regionalSettings?.timeZone ?? undefined;

  return {
    companyName: patch.companyName ?? undefined,
    legalName: patch.legalName ?? patch.tradeName ?? undefined,
    industry: patch.industry ?? undefined,
    companySize: patch.companySize ?? undefined,
    website: patch.website ?? undefined,
    phone: patch.phone ?? patch.contactPhone ?? undefined,
    email: patch.email ?? patch.contactEmail ?? undefined,
    addressLine1: patch.addressLine1 ?? undefined,
    addressLine2: patch.addressLine2 ?? undefined,
    city: patch.city ?? undefined,
    state: patch.state ?? undefined,
    postalCode: patch.postalCode ?? undefined,
    countryCode: patch.countryCode ?? undefined,
    timeZone,
    currency,
    weekStartsOn: patch.weekStartsOn ?? undefined,
    screenshotMinute: patch.screenshotMinute ?? undefined,
  };
}

export async function getCompanyProfile(): Promise<CompanyProfile> {
  const response = await getOnboardingCompanyProfile();
  if (response.success === false) {
    throw new Error(response.message || "Could not load the company profile.");
  }
  // Empty / null data → blank form defaults (first-time onboarding).
  return normalizeCompanyProfile(response.data ?? {});
}

function mergePatch(
  previous: CompanyProfile | null | undefined,
  patch: CompanyProfilePatch
): CompanyProfile {
  const submitted = normalizeCompanyProfile(toCompanyProfileRequest(patch));
  if (!previous) return submitted;

  const str = (
    sent: string | null | undefined,
    prior: string | null
  ): string | null => (sent !== undefined ? sent : prior);

  const num = (
    sent: number | null | undefined,
    prior: number | null
  ): number | null => (sent !== undefined ? sent : prior);

  const companyName = str(patch.companyName, previous.companyName) ?? "";
  const legalName =
    patch.legalName !== undefined
      ? patch.legalName
      : patch.tradeName !== undefined
        ? patch.tradeName
        : previous.legalName;
  const email =
    patch.email !== undefined
      ? patch.email
      : patch.contactEmail !== undefined
        ? patch.contactEmail
        : previous.email;
  const phone =
    patch.phone !== undefined
      ? patch.phone
      : patch.contactPhone !== undefined
        ? patch.contactPhone
        : previous.phone;
  const currency =
    patch.currency !== undefined
      ? patch.currency
      : patch.regionalSettings?.baseCurrency !== undefined
        ? patch.regionalSettings.baseCurrency
        : previous.currency;
  const timeZone =
    patch.timeZone !== undefined
      ? patch.timeZone
      : patch.regionalSettings?.timeZone !== undefined
        ? patch.regionalSettings.timeZone
        : previous.timeZone;

  return {
    ...previous,
    companyName,
    legalName,
    industry: str(patch.industry, previous.industry),
    companySize: str(patch.companySize, previous.companySize),
    website: str(patch.website, previous.website),
    phone,
    email,
    addressLine1: str(patch.addressLine1, previous.addressLine1),
    addressLine2: str(patch.addressLine2, previous.addressLine2),
    city: str(patch.city, previous.city),
    state: str(patch.state, previous.state),
    postalCode: str(patch.postalCode, previous.postalCode),
    countryCode: str(patch.countryCode, previous.countryCode) ?? "",
    timeZone,
    currency,
    weekStartsOn: num(patch.weekStartsOn, previous.weekStartsOn),
    screenshotMinute: num(patch.screenshotMinute, previous.screenshotMinute),
    tradeName: legalName,
    contactEmail: email,
    contactPhone: phone,
    primaryEmail: email,
    regionalSettings: {
      ...previous.regionalSettings,
      baseCurrency: currency ?? previous.regionalSettings.baseCurrency,
      timeZone: timeZone ?? previous.regionalSettings.timeZone,
    },
  };
}

export async function updateCompanyProfile(
  patch: CompanyProfilePatch,
  previous?: CompanyProfile | null
): Promise<CompanyProfile> {
  const body = toCompanyProfileRequest(patch);
  const response = await updateOnboardingCompanyProfile(body);
  if (response.success === false) {
    throw new Error(response.message || "Could not save the company profile.");
  }

  // The PUT often returns a status wrapper, not the saved profile. Normalizing
  // that wrapper produces a blank company and the form clears every field.
  const merged = mergePatch(previous, patch);
  if (!response.data || !hasProfileValue(unwrapCompanyProfilePayload(response.data))) {
    return merged;
  }

  const saved = normalizeCompanyProfile(response.data);
  if (!previous) return saved.companyName.trim() ? saved : merged;
  if (!saved.companyName.trim()) return merged;

  const keep = (next: string | null, prior: string | null) => next ?? prior;
  return {
    ...merged,
    clientId: saved.clientId || merged.clientId,
    companyName: saved.companyName,
    legalName: keep(saved.legalName, merged.legalName),
    industry: keep(saved.industry, merged.industry),
    companySize: keep(saved.companySize, merged.companySize),
    website: keep(saved.website, merged.website),
    phone: keep(saved.phone, merged.phone),
    email: keep(saved.email, merged.email),
    addressLine1: keep(saved.addressLine1, merged.addressLine1),
    addressLine2: keep(saved.addressLine2, merged.addressLine2),
    city: keep(saved.city, merged.city),
    state: keep(saved.state, merged.state),
    postalCode: keep(saved.postalCode, merged.postalCode),
    countryCode: saved.countryCode || merged.countryCode,
    timeZone: keep(saved.timeZone, merged.timeZone),
    currency: keep(saved.currency, merged.currency),
    weekStartsOn: saved.weekStartsOn ?? merged.weekStartsOn,
    screenshotMinute: saved.screenshotMinute ?? merged.screenshotMinute,
    tradeName: keep(saved.legalName, merged.legalName),
    contactEmail: keep(saved.email, merged.email),
    contactPhone: keep(saved.phone, merged.phone),
    primaryEmail: keep(saved.email, merged.email),
    regionalSettings: {
      ...merged.regionalSettings,
      baseCurrency: saved.currency ?? merged.regionalSettings.baseCurrency,
      timeZone: saved.timeZone ?? merged.regionalSettings.timeZone,
    },
  };
}
