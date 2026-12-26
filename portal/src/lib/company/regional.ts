/**
 * Country / region / regional-option lookups for the company settings page.
 * Ported verbatim from the shared VRILIX set (HRMS/CRM/ERP) so every product's
 * company page offers the SAME countries, regions and regional options.
 * Extend as new markets onboard.
 */

export interface Option {
  readonly value: string
  readonly label: string
}

// ─── Countries (ISO 3166-1 alpha-2) ──────────────────────────────────────
const COUNTRY_NAMES: Record<string, string> = {
  IN: 'India',
  AE: 'United Arab Emirates',
  SA: 'Saudi Arabia',
  OM: 'Oman',
  QA: 'Qatar',
  BH: 'Bahrain',
  KW: 'Kuwait',
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  SG: 'Singapore',
  MY: 'Malaysia',
}

export function countryNameFromCode(code: string | null | undefined): string {
  if (!code) return '—'
  const upper = code.toUpperCase()
  return COUNTRY_NAMES[upper] ?? upper
}

// ─── Regions / states / emirates ─────────────────────────────────────────
export interface Region {
  readonly code: string
  readonly name: string
}

const REGIONS_BY_COUNTRY: Record<string, readonly Region[]> = {
  IN: [
    { code: 'AP', name: 'Andhra Pradesh' },
    { code: 'AR', name: 'Arunachal Pradesh' },
    { code: 'AS', name: 'Assam' },
    { code: 'BR', name: 'Bihar' },
    { code: 'CT', name: 'Chhattisgarh' },
    { code: 'GA', name: 'Goa' },
    { code: 'GJ', name: 'Gujarat' },
    { code: 'HR', name: 'Haryana' },
    { code: 'HP', name: 'Himachal Pradesh' },
    { code: 'JH', name: 'Jharkhand' },
    { code: 'KA', name: 'Karnataka' },
    { code: 'KL', name: 'Kerala' },
    { code: 'MP', name: 'Madhya Pradesh' },
    { code: 'MH', name: 'Maharashtra' },
    { code: 'MN', name: 'Manipur' },
    { code: 'ML', name: 'Meghalaya' },
    { code: 'MZ', name: 'Mizoram' },
    { code: 'NL', name: 'Nagaland' },
    { code: 'OR', name: 'Odisha' },
    { code: 'PB', name: 'Punjab' },
    { code: 'RJ', name: 'Rajasthan' },
    { code: 'SK', name: 'Sikkim' },
    { code: 'TN', name: 'Tamil Nadu' },
    { code: 'TG', name: 'Telangana' },
    { code: 'TR', name: 'Tripura' },
    { code: 'UP', name: 'Uttar Pradesh' },
    { code: 'UT', name: 'Uttarakhand' },
    { code: 'WB', name: 'West Bengal' },
    { code: 'AN', name: 'Andaman & Nicobar Islands' },
    { code: 'CH', name: 'Chandigarh' },
    { code: 'DH', name: 'Dadra & Nagar Haveli and Daman & Diu' },
    { code: 'DL', name: 'Delhi' },
    { code: 'JK', name: 'Jammu & Kashmir' },
    { code: 'LA', name: 'Ladakh' },
    { code: 'LD', name: 'Lakshadweep' },
    { code: 'PY', name: 'Puducherry' },
  ],
  AE: [
    { code: 'AZ', name: 'Abu Dhabi' },
    { code: 'DU', name: 'Dubai' },
    { code: 'SH', name: 'Sharjah' },
    { code: 'AJ', name: 'Ajman' },
    { code: 'UQ', name: 'Umm Al Quwain' },
    { code: 'RK', name: 'Ras Al Khaimah' },
    { code: 'FU', name: 'Fujairah' },
  ],
}

/** Known regions for a country, or empty (form falls back to free-text). */
export function regionsForCountry(countryCode: string | null | undefined): readonly Region[] {
  if (!countryCode) return []
  return REGIONS_BY_COUNTRY[countryCode.toUpperCase()] ?? []
}

/** A region's display name for a given country + code. */
export function regionNameFromCode(
  countryCode: string | null | undefined,
  regionCode: string | null | undefined,
): string {
  if (!regionCode) return ''
  const match = regionsForCountry(countryCode).find(
    (r) => r.code.toUpperCase() === regionCode.toUpperCase(),
  )
  return match?.name ?? regionCode
}

// ─── Regional-settings dropdown option lists ─────────────────────────────
export const CURRENCIES: readonly Option[] = [
  { value: 'INR', label: 'INR - Indian Rupee (₹)' },
  { value: 'AED', label: 'AED - UAE Dirham (د.إ)' },
  { value: 'USD', label: 'USD - US Dollar ($)' },
  { value: 'EUR', label: 'EUR - Euro (€)' },
  { value: 'GBP', label: 'GBP - British Pound (£)' },
  { value: 'SAR', label: 'SAR - Saudi Riyal (﷼)' },
  { value: 'QAR', label: 'QAR - Qatari Riyal' },
  { value: 'OMR', label: 'OMR - Omani Rial' },
  { value: 'BHD', label: 'BHD - Bahraini Dinar' },
  { value: 'KWD', label: 'KWD - Kuwaiti Dinar' },
  { value: 'SGD', label: 'SGD - Singapore Dollar (S$)' },
  { value: 'AUD', label: 'AUD - Australian Dollar (A$)' },
  { value: 'CAD', label: 'CAD - Canadian Dollar (C$)' },
]

export const TIMEZONES: readonly Option[] = [
  { value: 'Asia/Kolkata', label: '(GMT +5:30) India Standard Time' },
  { value: 'Asia/Dubai', label: '(GMT +4:00) Gulf Standard Time' },
  { value: 'Asia/Riyadh', label: '(GMT +3:00) Arabia Standard Time' },
  { value: 'Asia/Singapore', label: '(GMT +8:00) Singapore Time' },
  { value: 'UTC', label: '(GMT +0:00) UTC' },
  { value: 'Europe/London', label: '(GMT +0:00) London' },
  { value: 'Europe/Paris', label: '(GMT +1:00) Central European Time' },
  { value: 'America/New_York', label: '(GMT -5:00) Eastern Time (US)' },
  { value: 'America/Chicago', label: '(GMT -6:00) Central Time (US)' },
  { value: 'America/Denver', label: '(GMT -7:00) Mountain Time (US)' },
  { value: 'America/Los_Angeles', label: '(GMT -8:00) Pacific Time (US)' },
  { value: 'Australia/Sydney', label: '(GMT +11:00) Australian Eastern Time' },
]

export const FISCAL_YEARS: readonly Option[] = [
  { value: 'april-march', label: 'April - March' },
  { value: 'january-december', label: 'January - December' },
  { value: 'july-june', label: 'July - June' },
  { value: 'october-september', label: 'October - September' },
]

export const DATE_FORMATS: readonly Option[] = [
  { value: 'dd/MM/yyyy', label: 'dd/MM/yyyy' },
  { value: 'MM/dd/yyyy', label: 'MM/dd/yyyy' },
  { value: 'yyyy-MM-dd', label: 'yyyy-MM-dd' },
  { value: 'dd-MMM-yyyy', label: 'dd-MMM-yyyy' },
]

export const DATE_SEPARATORS: readonly Option[] = [
  { value: '/', label: '/' },
  { value: '-', label: '-' },
  { value: '.', label: '.' },
]

export const DECIMAL_OPTIONS: readonly Option[] = [0, 1, 2, 3, 4].map((d) => ({
  value: String(d),
  label: String(d),
}))
