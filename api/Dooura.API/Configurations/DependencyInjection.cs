using Dooura.API.Configurations.Options;
using Dooura.Core.Common.Options;
using Dooura.Application.UserMaster.Interfaces;
using Dooura.Application.TeamMaster.Interfaces;
using Dooura.Application.ProjectMaster.Interfaces;
using Dooura.Application.Authentication.Interfaces;
using Dooura.Application.Common.Interfaces;
using Dooura.Infrastructure.UserMaster.Services;
using Dooura.Infrastructure.Authentication.Services;
using Dooura.Infrastructure.Common.Services;
using Dooura.Application.TaskManagement.Interfaces;
using Dooura.Infrastructure.TaskManagement.Services;
using Dooura.Application.EmployeeDashboard.Interfaces;
using Dooura.Infrastructure.EmployeeDashboard.Services;
using Dooura.Infrastructure.ProjectMaster.Services;
using Dooura.Application.Notifications.Interfaces;
using Dooura.Infrastructure.Notifications.Services;
using Dooura.Application.Analytics.Interfaces;
using Dooura.Infrastructure.Analytics.Services;
using Dooura.Application.Reports.Interfaces;
using Dooura.Infrastructure.Reports.Services;
using Dooura.API.Services;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Versioning;
using Microsoft.AspNetCore.Mvc.ApiExplorer;
using System.Text;
using System.Collections.Generic;

namespace Dooura.API.Configurations
{
    // Split registrations into focused IServiceCollection extension classes (same file)
    public static class OptionsServiceCollectionExtensions
    {
        public static IServiceCollection AddDoouraOptions(this IServiceCollection services, IConfiguration configuration)
        {
            services.Configure<ConnectionStrings>(configuration.GetSection("ConnectionStrings"));
            services.Configure<JwtOptions>(configuration.GetSection("Jwt"));
            // MultiTenant carries ONE setting now: the Dooura database. Tenants
            // themselves are created via POST /api/v1/admin/tenants and live in
            // dbo.mtbl_Tenants — never in config.
            //
            // The fallback means the connection string is written ONCE per
            // environment, under ConnectionStrings:DefaultConnection. It used to be
            // duplicated up to four times across a single appsettings file, where
            // updating three of the four produced a half-working app rather than a
            // clean failure.
            services.Configure<MultiTenantOptions>(o =>
            {
                configuration.GetSection("MultiTenant").Bind(o);
                if (string.IsNullOrWhiteSpace(o.DefaultConnectionString))
                    o.DefaultConnectionString = configuration.GetConnectionString("DefaultConnection") ?? string.Empty;
            });
            return services;
        }
    }

    public static class CorsServiceCollectionExtensions
    {
        public const string CorsPolicyName = "DoouraCors";

        public static IServiceCollection AddDoouraCors(this IServiceCollection services, IConfiguration configuration)
        {
            var fromConfig = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();
            var allowedOrigins = new HashSet<string>(
                fromConfig.Where(static o => !string.IsNullOrWhiteSpace(o)),
                StringComparer.OrdinalIgnoreCase);

            if (allowedOrigins.Count == 0)
            {
                foreach (var o in new[]
                         {
                             "http://localhost:3000", "https://localhost:3000",
                             "http://127.0.0.1:3000", "https://127.0.0.1:3000"
                         })
                    allowedOrigins.Add(o);
            }

            services.AddCors(options =>
            {
                options.AddPolicy(CorsPolicyName, builder =>
                {
                    builder
                        .SetIsOriginAllowed(origin =>
                        {
                            if (string.IsNullOrWhiteSpace(origin))
                                return false;
                            if (allowedOrigins.Contains(origin))
                                return true;
                            if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri))
                                return false;
                            return uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
                                   || uri.Host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase);
                        })
                        .AllowAnyHeader()
                        .AllowAnyMethod()
                        .AllowCredentials()
                        .WithExposedHeaders("X-Tenant-Resolved", "X-Tenant-Name");
                });
            });
            return services;
        }
    }

    public static class ApiVersioningServiceCollectionExtensions
    {
        public static IServiceCollection AddDoouraApiVersioning(this IServiceCollection services)
        {
            services.AddApiVersioning(options =>
            {
                options.DefaultApiVersion = new ApiVersion(1, 0);
                options.AssumeDefaultVersionWhenUnspecified = true;
                options.ReportApiVersions = true;
                options.ApiVersionReader = new UrlSegmentApiVersionReader();
            });

            services.AddVersionedApiExplorer(options =>
            {
                options.GroupNameFormat = "'v'VVV"; // e.g., v1, v1.1
                options.SubstituteApiVersionInUrl = true;
            });

            return services;
        }
    }

    public static class MultiTenantServiceCollectionExtensions
    {
        public static IServiceCollection AddMultiTenantServices(this IServiceCollection services)
        {
            // Multi-tenant services
            services.AddScoped<ITenantService, TenantService>();
            services.AddScoped<ITenantResolver, TenantResolver>();
            
            return services;
        }
    }

    public static class ApplicationServiceCollectionExtensions
    {
        public static IServiceCollection AddDoouraApplicationServices(this IServiceCollection services, IConfiguration configuration)
        {
            // UserMaster services - now uses ITenantService for dynamic connections
            services.AddScoped<IUserService, UserService>();

            // TeamMaster services
            services.AddScoped<ITeamService, Dooura.Infrastructure.TeamMaster.Services.TeamService>();

            // ProjectMaster (SP_ProjectMaster)
            services.AddScoped<IProjectService, ProjectService>();

            // Agent gateway (SP_Agent_*) — monitoring-agent ingest + active-task
            services.AddSingleton<Dooura.API.Services.AgentInstallerFile>();
            services.AddScoped<Dooura.Application.AgentGateway.Interfaces.IAgentGatewayService,
                               Dooura.Infrastructure.AgentGateway.Services.AgentGatewayService>();

            // Company workspace (SP_CompanyTasks, SP_CompanyOverview) — admin dashboard + company task list
            services.AddScoped<Dooura.Application.CompanyWorkspace.ICompanyWorkspaceService,
                               Dooura.Infrastructure.CompanyWorkspace.CompanyWorkspaceService>();

            // SiteMaster (standalone SP_Site) — site master + project<->site links
            services.AddScoped<Dooura.Application.SiteMaster.Interfaces.ISiteService,
                               Dooura.Infrastructure.SiteMaster.Services.SiteService>();
            // ── File storage (standalone SP_File + pluggable provider) ──
            // Two implementations behind IFileStorageService:
            //   1. R2FileStorageService   — Cloudflare R2 via its S3-compatible API
            //   2. LocalDiskFileStorageService — no credentials needed
            // Chosen by `Storage:Provider`; defaults to Local so a fresh
            // checkout boots and uploads work without any key.
            services.Configure<Dooura.Infrastructure.Storage.R2StorageOptions>(
                configuration.GetSection(Dooura.Infrastructure.Storage.R2StorageOptions.SectionName));
            services.Configure<Dooura.Infrastructure.Storage.LocalDiskStorageOptions>(
                configuration.GetSection(Dooura.Infrastructure.Storage.LocalDiskStorageOptions.SectionName));

            // R2 reads the tenant from the request JWT, so it needs the accessor.
            services.AddHttpContextAccessor();

            if (string.Equals(configuration["Storage:Provider"], "R2", StringComparison.OrdinalIgnoreCase))
            {
                services.AddSingleton<Dooura.Application.Common.Interfaces.IFileStorageService,
                                      Dooura.Infrastructure.Storage.R2FileStorageService>();
                services.AddSingleton<Dooura.Application.Common.Interfaces.IPrivateFileStore,
                                      Dooura.Infrastructure.Storage.R2PrivateFileStore>();
            }
            else
            {
                services.AddSingleton<Dooura.Application.Common.Interfaces.IFileStorageService,
                                      Dooura.Infrastructure.Storage.LocalDiskFileStorageService>();
                services.AddSingleton<Dooura.Application.Common.Interfaces.IPrivateFileStore,
                                      Dooura.Infrastructure.Storage.LocalPrivateFileStore>();
            }

            services.AddScoped<Dooura.Application.Files.Interfaces.IFileService,
                               Dooura.Infrastructure.Files.Services.FileService>();

            // Authentication services - now multi-tenant aware
            services.AddScoped<IJwtTokenService, JwtTokenService>();
            services.AddScoped<IAuthService, AuthService>();

            // Tenant onboarding: POST /api/v1/admin/tenants -> SP_OnboardTenant.
            services.AddScoped<Dooura.Application.Provisioning.Interfaces.ITenantProvisioningService,
                Dooura.Infrastructure.Provisioning.Services.TenantProvisioningService>();
            // Company onboarding wizard (SP_TenantOnboarding): profile -> branding -> complete.
            services.AddScoped<Dooura.Application.Onboarding.Interfaces.ITenantOnboardingService,
                Dooura.Infrastructure.Onboarding.Services.TenantOnboardingService>();

            // Project Management services - new addition
            // TimeDesk services
            services.AddScoped<Dooura.Application.TimeDesk.Interfaces.ITimeDeskService, Dooura.Infrastructure.TimeDesk.Services.TimeDeskService>();
            services.AddScoped<Dooura.Application.TimeDesk.Interfaces.ITimeEntryService, Dooura.Infrastructure.TimeDesk.Services.TimeEntryService>();
            services.AddScoped<Dooura.Application.TimeDesk.Interfaces.IScreenshotService, Dooura.Infrastructure.TimeDesk.Services.ScreenshotService>();

            // Employee Dashboard (SP_EmployeeDashboard)
            services.AddScoped<IEmployeeDashboardService, EmployeeDashboardService>();

            // Task Management services
            services.AddScoped<ITaskService, TaskService>();

            // Analytics services
            services.AddScoped<IAnalyticsService, AnalyticsService>();

            // Reports services (SP_Report*)
            services.AddScoped<IReportService, ReportService>();

            // Notifications services (SP_Notification)
            services.AddScoped<INotificationService, NotificationService>();
            services.AddScoped<INotificationPushService, NotificationPushService>();

            // Branding services (SP_BrandingMaster)
            services.AddScoped<Dooura.Application.Branding.Interfaces.IBrandingService,
                Dooura.Infrastructure.Branding.Services.BrandingService>();

            return services;
        }
    }

    public static class AuthenticationServiceCollectionExtensions
    {
        public static IServiceCollection AddDoouraAuthentication(this IServiceCollection services, IConfiguration configuration)
        {
            var jwt = configuration.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();
            var keyBytes = string.IsNullOrWhiteSpace(jwt.Secret) ? Array.Empty<byte>() : System.Text.Encoding.UTF8.GetBytes(jwt.Secret);

            services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.TokenValidationParameters = new Microsoft.IdentityModel.Tokens.TokenValidationParameters
                    {
                        ValidateIssuerSigningKey = true,
                        IssuerSigningKey = new Microsoft.IdentityModel.Tokens.SymmetricSecurityKey(keyBytes),
                        ValidateIssuer = true,
                        ValidIssuer = jwt.Issuer,
                        ValidateAudience = true,
                        ValidAudience = jwt.Audience,
                        ValidateLifetime = true,
                        ClockSkew = TimeSpan.Zero
                    };
                });

            return services;
        }
    }

    public static class ApplicationBuilderExtensions
    {
        public static IApplicationBuilder UseDoouraCors(this IApplicationBuilder app)
        {
            app.UseCors(CorsServiceCollectionExtensions.CorsPolicyName);
            return app;
        }

        public static IApplicationBuilder UseDoouraAuthentication(this IApplicationBuilder app)
        {
            app.UseAuthentication();
            app.UseAuthorization();
            return app;
        }
    }

    // Aggregator to keep a single call in Program.cs if desired
    public static class DependencyInjection
    {
        public static IServiceCollection AddDoouraServices(this IServiceCollection services, IConfiguration configuration)
        {
            return services
                .AddDoouraOptions(configuration)
                .AddDoouraCors(configuration)
                .AddDoouraApiVersioning()
                .AddMultiTenantServices()
                .AddDoouraApplicationServices(configuration)
                .AddDoouraAuthentication(configuration);
        }
    }
}
