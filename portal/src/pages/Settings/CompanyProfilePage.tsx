import { PageShimmer } from "@/components/ui/content-shimmer";
import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { selectIsAdmin } from "@/store/authSlice";
import { useCompanyProfile, useUpdateCompanyProfile } from "@/hooks/useCompanyProfile";
import type { CompanyProfile, CompanyProfilePatch } from "@/types/company";
import {
  countryNameFromCode,
  regionsForCountry,
  CURRENCIES,
  TIMEZONES,
} from "@/lib/company/regional";
import {
  FormField,
  SectionHeader,
  SelectField,
  TextAreaField,
  TextField,
} from "@/pages/Settings/SettingsControls";

const COMPANY_SIZES = [
  { value: "1-10", label: "1–10 employees" },
  { value: "11-50", label: "11–50 employees" },
  { value: "51-200", label: "51–200 employees" },
  { value: "201-500", label: "201–500 employees" },
  { value: "501-1000", label: "501–1000 employees" },
  { value: "1000+", label: "1000+ employees" },
];

const WEEK_STARTS = [
  { value: "0", label: "Sunday" },
  { value: "1", label: "Monday" },
  { value: "6", label: "Saturday" },
];

const SCREENSHOT_MINUTES = [
  { value: "1", label: "1 minute" },
  { value: "2", label: "2 minutes" },
  { value: "5", label: "5 minutes" },
  { value: "10", label: "10 minutes" },
  { value: "15", label: "15 minutes" },
  { value: "30", label: "30 minutes" },
];

const COUNTRY_OPTIONS = [
  { value: "IN", label: "India (IN)" },
  { value: "AE", label: "United Arab Emirates (AE)" },
  { value: "US", label: "United States (US)" },
  { value: "GB", label: "United Kingdom (GB)" },
  { value: "SA", label: "Saudi Arabia (SA)" },
  { value: "SG", label: "Singapore (SG)" },
];

type FormState = {
  companyName: string;
  legalName: string;
  industry: string;
  companySize: string;
  website: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  countryCode: string;
  timeZone: string;
  currency: string;
  weekStartsOn: string;
  screenshotMinute: string;
};

function profileToForm(p: CompanyProfile): FormState {
  return {
    companyName: p.companyName ?? "",
    legalName: p.legalName ?? p.tradeName ?? "",
    industry: p.industry ?? "",
    companySize: p.companySize ?? "",
    website: p.website ?? "",
    phone: p.phone ?? p.contactPhone ?? "",
    email: p.email ?? p.contactEmail ?? "",
    addressLine1: p.addressLine1 ?? "",
    addressLine2: p.addressLine2 ?? "",
    city: p.city ?? "",
    state: p.state ?? "",
    postalCode: p.postalCode ?? "",
    countryCode: (p.countryCode ?? "").toUpperCase(),
    timeZone: p.timeZone ?? p.regionalSettings?.timeZone ?? "",
    currency: p.currency ?? p.regionalSettings?.baseCurrency ?? "",
    weekStartsOn:
      p.weekStartsOn != null && Number.isFinite(p.weekStartsOn)
        ? String(p.weekStartsOn)
        : "1",
    screenshotMinute:
      p.screenshotMinute != null && Number.isFinite(p.screenshotMinute)
        ? String(p.screenshotMinute)
        : "2",
  };
}

function emptyToNull(v: string): string | null {
  return v.trim() === "" ? null : v.trim();
}

/** The server only accepts full addresses; people type "www.example.com". */
function withProtocol(v: string | null): string | null {
  return v && !/^https?:\/\//i.test(v) ? `https://${v}` : v;
}

function errorMessage(err: unknown, fallback: string): string {
  if (
    err &&
    typeof err === "object" &&
    "response" in err &&
    (err as { response?: { data?: { message?: unknown } } }).response?.data
  ) {
    const msg = (err as { response: { data: { message?: unknown } } }).response.data
      .message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * Company Profile — loaded/saved via Onboarding:
 * GET/PUT `/api/v1/onboarding/company-profile`
 */
export default function CompanyProfilePage() {
  const isAdmin = useAppSelector(selectIsAdmin);
  const { data: profile, isLoading, isError, error, refetch } = useCompanyProfile();
  const updateMutation = useUpdateCompanyProfile();

  const [form, setForm] = useState<FormState>(profileToForm({
    clientId: 0,
    companyName: "",
    legalName: null,
    industry: null,
    companySize: null,
    website: null,
    phone: null,
    email: null,
    addressLine1: null,
    addressLine2: null,
    city: null,
    state: null,
    postalCode: null,
    countryCode: "",
    timeZone: null,
    currency: null,
    weekStartsOn: 1,
    screenshotMinute: 2,
    tradeName: null,
    contactEmail: null,
    contactPhone: null,
    primaryEmail: null,
    status: "active",
    taxIds: {},
    logoUrl: null,
    stampUrl: null,
    signatureUrl: null,
    brandKit: {},
    regionalSettings: {},
    decimalPlaces: 2,
    updatedAt: null,
  }));

  useEffect(() => {
    if (!profile) return;
    setForm(profileToForm(profile));
  }, [profile]);

  const header = (actions?: React.ReactNode) => (
    <SectionHeader
      icon={<Building2 className="h-4 w-4 text-primary" />}
      title="Company Profile"
      subtitle="Organization · company profile"
      actions={actions}
    />
  );

  if (isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        {header()}
        <div className="p-6"><PageShimmer /></div>
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        {header()}
        <div className="p-6 text-sm">
          <p className="text-destructive">
            {errorMessage(error, "Could not load the company profile.")}
          </p>
          <button
            type="button"
            className="mt-2 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            onClick={() => refetch()}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const canEdit = isAdmin;
  const saving = updateMutation.isLoading;
  const setField = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const baseline = profileToForm(profile);
  const isDirty = JSON.stringify(form) !== JSON.stringify(baseline);

  const countryCode = form.countryCode.toUpperCase();
  const regions = regionsForCountry(countryCode);
  const countryOptions =
    countryCode && !COUNTRY_OPTIONS.some((c) => c.value === countryCode)
      ? [
          ...COUNTRY_OPTIONS,
          {
            value: countryCode,
            label: `${countryNameFromCode(countryCode)} (${countryCode})`,
          },
        ]
      : COUNTRY_OPTIONS;

  const handleCancel = () => setForm(profileToForm(profile));

  const handleSave = async () => {
    const patch: CompanyProfilePatch = {
      companyName: emptyToNull(form.companyName),
      legalName: emptyToNull(form.legalName),
      industry: emptyToNull(form.industry),
      companySize: emptyToNull(form.companySize),
      website: withProtocol(emptyToNull(form.website)),
      phone: emptyToNull(form.phone),
      email: emptyToNull(form.email),
      addressLine1: emptyToNull(form.addressLine1),
      addressLine2: emptyToNull(form.addressLine2),
      city: emptyToNull(form.city),
      state: emptyToNull(form.state),
      postalCode: emptyToNull(form.postalCode),
      countryCode: emptyToNull(form.countryCode)?.toUpperCase() ?? null,
      timeZone: emptyToNull(form.timeZone),
      currency: emptyToNull(form.currency),
      weekStartsOn: form.weekStartsOn === "" ? null : Number(form.weekStartsOn),
      screenshotMinute:
        form.screenshotMinute === "" ? null : Number(form.screenshotMinute),
    };

    try {
      await updateMutation.mutateAsync(patch);
      toast.success("Company profile saved.");
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Could not save the company profile."));
    }
  };

  const actions = canEdit ? (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-8"
        onClick={handleCancel}
        disabled={!isDirty || saving}
      >
        Cancel
      </Button>
      <Button
        size="sm"
        className="h-8 bg-primary text-primary-foreground hover:bg-primary/90"
        onClick={handleSave}
        disabled={!isDirty || saving || !form.companyName.trim()}
      >
        {saving ? "Saving…" : "Save"}
      </Button>
    </>
  ) : null;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {header(actions)}

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-4">
        <div className="space-y-8 rounded-2xl border border-border/60 bg-card p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
            <section>
              <h3 className="mb-1 text-sm font-semibold">Organization Details</h3>
              <p className="mb-5 text-xs text-muted-foreground">
                Basic information about your company
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField label="Company Name" required>
                    <TextField
                      value={form.companyName}
                      onChange={(v) => setField("companyName", v)}
                      placeholder="Enter company name"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                  <FormField label="Legal Name">
                    <TextField
                      value={form.legalName}
                      onChange={(v) => setField("legalName", v)}
                      placeholder="Enter legal / registered name"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField label="Industry">
                    <TextField
                      value={form.industry}
                      onChange={(v) => setField("industry", v)}
                      placeholder="e.g. Software, Construction"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                  <FormField label="Company Size">
                    <SelectField
                      value={form.companySize}
                      onChange={(v) => setField("companySize", v)}
                      options={COMPANY_SIZES}
                      placeholder="Select size"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField label="Country">
                    <SelectField
                      value={form.countryCode}
                      onChange={(v) => setField("countryCode", v)}
                      options={countryOptions}
                      placeholder="Select country"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                  <FormField label="State / Region">
                    {regions.length > 0 ? (
                      <SelectField
                        value={form.state}
                        onChange={(v) => setField("state", v)}
                        options={regions.map((r) => ({ value: r.code, label: r.name }))}
                        placeholder="Select state"
                        disabled={saving || !canEdit}
                      />
                    ) : (
                      <TextField
                        value={form.state}
                        onChange={(v) => setField("state", v)}
                        placeholder="Enter state / region"
                        disabled={saving || !canEdit}
                      />
                    )}
                  </FormField>
                </div>

                <FormField label="Address line 1">
                  <TextAreaField
                    value={form.addressLine1}
                    onChange={(v) => setField("addressLine1", v)}
                    placeholder="Street address"
                    disabled={saving || !canEdit}
                  />
                </FormField>

                <FormField label="Address line 2">
                  <TextField
                    value={form.addressLine2}
                    onChange={(v) => setField("addressLine2", v)}
                    placeholder="Suite, floor, landmark (optional)"
                    disabled={saving || !canEdit}
                  />
                </FormField>

                <div className="grid grid-cols-3 gap-4">
                  <FormField label="City">
                    <TextField
                      value={form.city}
                      onChange={(v) => setField("city", v)}
                      placeholder="Enter city"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                  <FormField label="Postal code">
                    <TextField
                      value={form.postalCode}
                      onChange={(v) => setField("postalCode", v)}
                      placeholder="Enter postal / ZIP"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                  <FormField label="Website">
                    <TextField
                      value={form.website}
                      onChange={(v) => setField("website", v)}
                      placeholder="www.example.com"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField label="Phone">
                    <TextField
                      value={form.phone}
                      onChange={(v) => setField("phone", v)}
                      placeholder="Enter phone number"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                  <FormField label="Email">
                    <TextField
                      value={form.email}
                      onChange={(v) => setField("email", v)}
                      placeholder="Enter email"
                      type="email"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                </div>
              </div>
            </section>

            <section>
              <h3 className="mb-1 text-sm font-semibold">Regional Settings</h3>
              <p className="mb-5 text-xs text-muted-foreground">
                Currency, time zone, week start, and screenshot capture
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField label="Currency">
                    <SelectField
                      value={form.currency}
                      onChange={(v) => setField("currency", v)}
                      options={CURRENCIES}
                      placeholder="Select currency"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                  <FormField label="Week starts on">
                    <SelectField
                      value={form.weekStartsOn}
                      onChange={(v) => setField("weekStartsOn", v)}
                      options={WEEK_STARTS}
                      placeholder="Select day"
                      disabled={saving || !canEdit}
                    />
                  </FormField>
                </div>

                <FormField label="Time Zone">
                  <SelectField
                    value={form.timeZone}
                    onChange={(v) => setField("timeZone", v)}
                    options={TIMEZONES}
                    placeholder="Select time zone"
                    disabled={saving || !canEdit}
                  />
                </FormField>

                <FormField label="Screenshot interval (minutes)">
                  <SelectField
                    value={form.screenshotMinute}
                    onChange={(v) => setField("screenshotMinute", v)}
                    options={
                      form.screenshotMinute &&
                      !SCREENSHOT_MINUTES.some(
                        (o) => o.value === form.screenshotMinute
                      )
                        ? [
                            {
                              value: form.screenshotMinute,
                              label: `${form.screenshotMinute} minutes`,
                            },
                            ...SCREENSHOT_MINUTES,
                          ]
                        : SCREENSHOT_MINUTES
                    }
                    placeholder="Select interval"
                    disabled={saving || !canEdit}
                  />
                </FormField>
                <p className="text-xs text-muted-foreground">
                  How often the desktop app should capture and upload screenshots.
                </p>
              </div>
            </section>
          </div>

          <p className="text-xs text-muted-foreground">
            {canEdit
              ? "Changes apply to everyone in the company."
              : "You have read-only access. Company details are managed by an administrator."}
          </p>
        </div>
      </div>
    </div>
  );
}
