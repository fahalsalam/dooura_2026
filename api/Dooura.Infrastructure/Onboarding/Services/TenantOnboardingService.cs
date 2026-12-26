using System.Data.SqlClient;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using Dooura.Application.Branding.DTOs;
using Dooura.Application.Branding.Interfaces;
using Dooura.Application.Onboarding.DTOs;
using Dooura.Application.Onboarding.Interfaces;
using Dooura.Core.Common.Options;
using Dooura.Infrastructure.Common.Data;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Dooura.Infrastructure.Onboarding.Services
{
    /// <summary>
    /// Company onboarding wizard via [dbo].[SP_TenantOnboarding]
    /// (100 = GET, 200 = profile, 300 = optional step, 400 = complete, 500 = list).
    /// The SP stores the raw state in mtbl_Tenants.Settings; this class turns it
    /// into the step list the frontend renders.
    /// </summary>
    public class TenantOnboardingService : ITenantOnboardingService
    {
        private static readonly JsonSerializerOptions ProfileWriteOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
        };

        private static readonly JsonSerializerOptions ProfileReadOptions = new()
        {
            PropertyNameCaseInsensitive = true
        };

        private readonly string _connectionString;
        private readonly IBrandingService _brandingService;
        private readonly ILogger<TenantOnboardingService> _logger;

        public TenantOnboardingService(
            IOptions<MultiTenantOptions> tenantOptions,
            IBrandingService brandingService,
            ILogger<TenantOnboardingService> logger)
        {
            _connectionString = tenantOptions.Value.DefaultConnectionString;
            _brandingService = brandingService;
            _logger = logger;
        }

        public Task<OnboardingOutcome> GetStatusAsync(long clientId, CancellationToken ct = default) =>
            ExecuteAsync(100, clientId, null, ct);

        public async Task<OnboardingOutcome> SaveCompanyProfileAsync(
            long clientId, CompanyProfileRequest request, CancellationToken ct = default)
        {
            var (profile, error) = NormaliseProfile(request);
            if (error != null)
                return new OnboardingOutcome("INVALID", error, null);

            var json = JsonSerializer.Serialize(profile, ProfileWriteOptions);
            var outcome = await ExecuteAsync(200, clientId, json, ct);

            if (outcome.Ok)
                _logger.LogInformation("Onboarding: company profile saved for ClientID {ClientId}", clientId);
            return outcome;
        }

        public async Task<OnboardingOutcome> SaveBrandingAsync(
            long clientId, UpdateBrandingRequest request, CancellationToken ct = default)
        {
            var current = await GetStatusAsync(clientId, ct);
            if (!current.Ok) return current;

            // SP_BrandingMaster overwrites every column, so keep the company name
            // when the wizard's branding form does not send one.
            if (string.IsNullOrWhiteSpace(request.CompanyName))
                request.CompanyName = current.Data?.CompanyName;

            var saved = await _brandingService.UpsertBrandingAsync(request, clientId, ct);
            if (saved == null)
                return new OnboardingOutcome("INVALID", "Branding could not be saved.", null);

            return await SetStepAsync(clientId, OnboardingSteps.Branding, "done", ct);
        }

        public Task<OnboardingOutcome> SkipBrandingAsync(long clientId, CancellationToken ct = default) =>
            SetStepAsync(clientId, OnboardingSteps.Branding, "skipped", ct);

        public async Task<OnboardingOutcome> CompleteAsync(long clientId, CancellationToken ct = default)
        {
            var outcome = await ExecuteAsync(400, clientId, null, ct);
            if (outcome.Ok)
                _logger.LogInformation("Onboarding: completed for ClientID {ClientId}", clientId);
            return outcome;
        }

        public async Task<List<OnboardingStatusDto>> ListTenantsAsync(CancellationToken ct = default)
        {
            await using var connection = new SqlConnection(_connectionString);
            var rows = await SqlStoredProcedure.ExecuteQueryListAsync<OnboardingRow>(
                connection, "[dbo].[SP_TenantOnboarding]",
                new[]
                {
                    SqlStoredProcedure.InParam("@Flag", 500),
                    SqlStoredProcedure.InParam("@ClientID", null),
                    SqlStoredProcedure.InParam("@JsonData", null)
                }, ct);

            return rows.Select(ToStatus).ToList();
        }

        /* ── helpers ───────────────────────────────────────────────────── */

        private Task<OnboardingOutcome> SetStepAsync(long clientId, string step, string status, CancellationToken ct) =>
            ExecuteAsync(300, clientId, JsonSerializer.Serialize(new { step, status }), ct);

        private async Task<OnboardingOutcome> ExecuteAsync(int flag, long clientId, string? json, CancellationToken ct)
        {
            await using var connection = new SqlConnection(_connectionString);
            var row = await SqlStoredProcedure.ExecuteQuerySingleAsync<OnboardingRow>(
                connection, "[dbo].[SP_TenantOnboarding]",
                new[]
                {
                    SqlStoredProcedure.InParam("@Flag", flag),
                    SqlStoredProcedure.InParam("@ClientID", clientId),
                    SqlStoredProcedure.InParam("@JsonData", json)
                }, ct);

            if (row == null)
                return new OnboardingOutcome("NOT_FOUND", "Company not found.", null);
            if (row.Status != "OK")
                return new OnboardingOutcome(row.Status, row.Message, null);

            return new OnboardingOutcome("OK", null, ToStatus(row));
        }

        private static OnboardingStatusDto ToStatus(OnboardingRow row)
        {
            JsonNode? settings = null;
            try
            {
                if (!string.IsNullOrWhiteSpace(row.Settings))
                    settings = JsonNode.Parse(row.Settings);
            }
            catch (JsonException)
            {
                // Corrupt settings behave like "no onboarding state yet".
            }

            var onboarding = settings?["onboarding"];
            var stepsNode = onboarding?["steps"];

            OnboardingStepDto Step(string key, string title, bool required)
            {
                var node = stepsNode?[key];
                return new OnboardingStepDto
                {
                    Key = key,
                    Title = title,
                    Required = required,
                    Status = node?["status"]?.GetValue<string>() ?? "pending",
                    CompletedAt = node?["at"]?.GetValue<string>()
                };
            }

            var steps = new List<OnboardingStepDto>
            {
                new()
                {
                    Key = OnboardingSteps.CompanyCreated,
                    Title = "Company account created",
                    Required = true,
                    Status = "done",
                    CompletedAt = row.CreatedAt?.ToString("yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture)
                },
                Step(OnboardingSteps.CompanyProfile, "Company profile", required: true),
                Step(OnboardingSteps.Branding, "Branding", required: false),
            };

            var status = onboarding?["status"]?.GetValue<string>() ?? "not_started";
            var isCompleted = status == "completed";
            var finished = steps.Count(s => s.Status is "done" or "skipped");

            CompanyProfileRequest? profile = null;
            var profileNode = settings?["companyProfile"];
            if (profileNode != null)
            {
                try { profile = profileNode.Deserialize<CompanyProfileRequest>(ProfileReadOptions); }
                catch (JsonException) { profile = null; }
            }

            return new OnboardingStatusDto
            {
                ClientId = row.ClientId,
                CompanyName = row.TenantName,
                IsActive = row.IsActive ?? false,
                CreatedAt = row.CreatedAt,
                Status = status,
                IsCompleted = isCompleted,
                CompletedAt = onboarding?["completedAt"]?.GetValue<string>(),
                NextStep = isCompleted ? null : steps.FirstOrDefault(s => s.Status == "pending")?.Key,
                ProgressPercent = isCompleted ? 100 : finished * 100 / steps.Count,
                Steps = steps,
                CompanyProfile = profile
            };
        }

        /// <summary>Trims, length-caps and validates the profile before it is stored.</summary>
        private static (CompanyProfileRequest profile, string? error) NormaliseProfile(CompanyProfileRequest r)
        {
            static string? T(string? v, int max)
            {
                if (string.IsNullOrWhiteSpace(v)) return null;
                var t = v.Trim();
                return t.Length > max ? t[..max] : t;
            }

            var p = new CompanyProfileRequest
            {
                CompanyName  = T(r.CompanyName, 255),
                LegalName    = T(r.LegalName, 255),
                Industry     = T(r.Industry, 100),
                CompanySize  = T(r.CompanySize, 20),
                Website      = T(r.Website, 255),
                Phone        = T(r.Phone, 30),
                Email        = T(r.Email, 255),
                AddressLine1 = T(r.AddressLine1, 255),
                AddressLine2 = T(r.AddressLine2, 255),
                City         = T(r.City, 100),
                State        = T(r.State, 100),
                PostalCode   = T(r.PostalCode, 20),
                CountryCode  = T(r.CountryCode, 10)?.ToUpperInvariant(),   // not truncated: validated below
                TimeZone     = T(r.TimeZone, 64),
                Currency     = T(r.Currency, 10)?.ToUpperInvariant(),
                WeekStartsOn = r.WeekStartsOn,
                ScreenshotMinute = r.ScreenshotMinute
            };

            if (p.CompanyName == null)
                return (p, "companyName is required.");
            if (p.Email != null && !p.Email.Contains('@'))
                return (p, "email is not a valid email address.");
            if (p.Website != null &&
                !(Uri.TryCreate(p.Website, UriKind.Absolute, out var uri) && (uri.Scheme == "http" || uri.Scheme == "https")))
                return (p, "website must be a full http(s) URL.");
            if (p.CountryCode != null && (p.CountryCode.Length != 2 || !p.CountryCode.All(char.IsLetter)))
                return (p, "countryCode must be a 2-letter ISO code, e.g. \"IN\".");
            if (p.Currency != null && (p.Currency.Length != 3 || !p.Currency.All(char.IsLetter)))
                return (p, "currency must be a 3-letter ISO code, e.g. \"INR\".");
            if (p.WeekStartsOn is < 0 or > 6)
                return (p, "weekStartsOn must be between 0 (Sunday) and 6 (Saturday).");

            if (p.ScreenshotMinute is < 1 or > 60)
                return (p, "screenshotMinute must be between 1 and 60.");

            return (p, null);
        }

        /// <summary>Row shape returned by every SP_TenantOnboarding flag.</summary>
        private sealed class OnboardingRow
        {
            public string Status { get; set; } = string.Empty;
            public string? Message { get; set; }
            public long ClientId { get; set; }
            public string? TenantName { get; set; }
            public bool? IsActive { get; set; }
            public DateTime? CreatedAt { get; set; }
            public string? Settings { get; set; }
        }
    }
}
