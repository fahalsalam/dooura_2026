using System.Text.Json.Serialization;

namespace Dooura.Application.Onboarding.DTOs
{
    /// <summary>Wizard step keys, in the order the frontend should show them.</summary>
    public static class OnboardingSteps
    {
        public const string CompanyCreated = "companyCreated";
        public const string CompanyProfile = "companyProfile";
        public const string Branding = "branding";
    }

    /// <summary>Body for PUT /onboarding/company-profile.</summary>
    public class CompanyProfileRequest
    {
        public string? CompanyName { get; set; }
        public string? LegalName { get; set; }
        public string? Industry { get; set; }
        /// <summary>Headcount band, e.g. "1-10", "11-50", "51-200", "201-500", "500+".</summary>
        public string? CompanySize { get; set; }
        public string? Website { get; set; }
        public string? Phone { get; set; }
        public string? Email { get; set; }
        public string? AddressLine1 { get; set; }
        public string? AddressLine2 { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public string? PostalCode { get; set; }
        /// <summary>ISO 3166-1 alpha-2, e.g. "IN", "AE".</summary>
        public string? CountryCode { get; set; }
        /// <summary>IANA time zone, e.g. "Asia/Kolkata".</summary>
        public string? TimeZone { get; set; }
        /// <summary>ISO 4217, e.g. "INR", "USD".</summary>
        public string? Currency { get; set; }
        /// <summary>0 = Sunday … 6 = Saturday.</summary>
        public int? WeekStartsOn { get; set; }
        /// <summary>Minutes between automatic screenshots.</summary>
        public int? ScreenshotMinute { get; set; }
    }

    public class OnboardingStepDto
    {
        [JsonPropertyName("key")] public string Key { get; set; } = string.Empty;
        [JsonPropertyName("title")] public string Title { get; set; } = string.Empty;
        [JsonPropertyName("required")] public bool Required { get; set; }
        /// <summary>pending | done | skipped</summary>
        [JsonPropertyName("status")] public string Status { get; set; } = "pending";
        [JsonPropertyName("completedAt")] public string? CompletedAt { get; set; }
    }

    public class OnboardingStatusDto
    {
        [JsonPropertyName("clientId")] public long ClientId { get; set; }
        [JsonPropertyName("companyName")] public string? CompanyName { get; set; }
        [JsonPropertyName("isActive")] public bool IsActive { get; set; }
        [JsonPropertyName("createdAt")] public DateTime? CreatedAt { get; set; }

        /// <summary>not_started | in_progress | completed</summary>
        [JsonPropertyName("status")] public string Status { get; set; } = "not_started";
        [JsonPropertyName("isCompleted")] public bool IsCompleted { get; set; }
        [JsonPropertyName("completedAt")] public string? CompletedAt { get; set; }

        /// <summary>Key of the first step that is still pending; null when nothing is left.</summary>
        [JsonPropertyName("nextStep")] public string? NextStep { get; set; }
        [JsonPropertyName("progressPercent")] public int ProgressPercent { get; set; }
        [JsonPropertyName("steps")] public List<OnboardingStepDto> Steps { get; set; } = new();

        [JsonPropertyName("companyProfile")] public CompanyProfileRequest? CompanyProfile { get; set; }
    }

    /// <summary>
    /// Outcome of an onboarding call. <see cref="Status"/> mirrors SP_TenantOnboarding:
    /// OK | NOT_FOUND | NAME_TAKEN | INVALID | INCOMPLETE.
    /// </summary>
    public sealed record OnboardingOutcome(string Status, string? Message, OnboardingStatusDto? Data)
    {
        public bool Ok => Status == "OK";
    }
}
