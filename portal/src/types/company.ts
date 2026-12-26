/**
 * Company profile from Dooura Onboarding API
 * (`GET`/`PUT` `/api/v1/onboarding/company-profile`).
 * Shape mirrors Swagger `CompanyProfileRequest` (camelCase over the wire).
 */

export interface RegionalSettings {
  baseCurrency?: string;
  fiscalYear?: string;
  timeZone?: string;
  dateFormat?: string;
  dateSeparator?: string;
}

/** Normalized profile used by Settings + CurrencyProvider. */
export interface CompanyProfile {
  clientId: number;
  companyName: string;
  legalName: string | null;
  industry: string | null;
  companySize: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  countryCode: string;
  timeZone: string | null;
  currency: string | null;
  weekStartsOn: number | null;
  /** Minutes between automatic screenshot captures (company-wide). */
  screenshotMinute: number | null;
  /** @deprecated Prefer `legalName` — kept for older form helpers. */
  tradeName: string | null;
  /** @deprecated Prefer `email`. */
  contactEmail: string | null;
  /** @deprecated Prefer `phone`. */
  contactPhone: string | null;
  primaryEmail: string | null;
  status: string;
  taxIds: Record<string, string>;
  logoUrl: string | null;
  stampUrl: string | null;
  signatureUrl: string | null;
  brandKit: Record<string, unknown>;
  /** Derived from `currency` / `timeZone` for shared currency helpers. */
  regionalSettings: RegionalSettings;
  decimalPlaces: number;
  updatedAt: string | null;
}

/** Editable fields for PUT `/onboarding/company-profile` (Swagger CompanyProfileRequest). */
export interface CompanyProfilePatch {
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
  /** Minutes between automatic screenshot captures (company-wide). */
  screenshotMinute?: number | null;
  /** UI-only aliases mapped into phone/email/legalName/currency/timeZone on save. */
  tradeName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  taxIds?: Record<string, string>;
  regionalSettings?: RegionalSettings;
  decimalPlaces?: number;
}
