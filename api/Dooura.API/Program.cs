using Dooura.API.Configurations;
using Dooura.API.Common.Middleware;
using Dooura.API.Hubs;
using Microsoft.OpenApi.Models;
using Microsoft.AspNetCore.Mvc.ApiExplorer;

var builder = WebApplication.CreateBuilder(args);

// Stop before anything else if this is the PUBLIC production site and it is still
// holding development values — the failure mode otherwise is a silent, successful
// boot against the dev database with a source-controlled JWT signing key.
// No-op in every other environment.
ProductionConfigGuard.ThrowIfMisconfigured(builder.Configuration, builder.Environment);

// Add services to the container.

builder.Services.AddControllers();
builder.Services.AddSignalR();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    // JWT Bearer auth in Swagger
    var securityScheme = new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Description = "Enter JWT Bearer token only. Example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Reference = new OpenApiReference
        {
            Type = ReferenceType.SecurityScheme,
            Id = "Bearer"
        }
    };

    options.AddSecurityDefinition("Bearer", securityScheme);
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            }, Array.Empty<string>()
        }
    });

    // Add tenant info to Swagger
    options.SwaggerDoc("v1", new OpenApiInfo 
    { 
        Title = "Dooura API - Multi-Tenant", 
        Version = "v1",
        Description = "Multi-tenant API with dynamic connection strings. Use X-Tenant-Id header or tenantId query parameter for tenant identification."
    });
});

// Centralized service registration (includes multi-tenant services)
builder.Services.AddDoouraServices(builder.Configuration);

// Global exception handling: unhandled faults are logged and answered with a
// generic RFC 7807 problem response (no exception details leak to the caller).
builder.Services.AddProblemDetails();

var app = builder.Build();

// CORS must run first so preflight (OPTIONS) always gets headers before any middleware may end the request
app.UseDoouraCors();

// Immediately after CORS, so it wraps every other middleware and every endpoint —
// but still lets preflight responses through untouched.
app.UseExceptionHandler();

// Resolve API version descriptions
var provider = app.Services.GetRequiredService<IApiVersionDescriptionProvider>();

 
  
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        foreach (var description in provider.ApiVersionDescriptions)
        {
            options.SwaggerEndpoint($"/swagger/{description.GroupName}/swagger.json", $"Dooura API {description.GroupName.ToUpperInvariant()}");
        }
        
        // Add instructions for multi-tenant usage
        options.DocumentTitle = "Dooura Multi-Tenant API";
        options.HeadContent = @"
            <style>
                .swagger-ui .topbar { background-color: #1b5e20; }
            </style>
            <script>
                console.log('Multi-Tenant API: Use X-Tenant-Id header or ?tenantId query parameter');
            </script>";
    });
 

app.UseHttpsRedirection();

// Multi-tenant middleware (IMPORTANT: Must be before authentication)
app.UseMultiTenant();

// Authentication and Authorization (IMPORTANT: Must be in this order)
app.UseAuthentication();
app.UseAuthorization();

// Serve locally-stored files ONLY when the local-disk provider is active.
// With Storage:Provider = "R2" (the deployed setting) this is never mapped,
// so App_Data is not exposed. Local mode is a dev convenience: it lets the
// read URLs the file service hands back actually resolve in the browser.
if (!string.Equals(builder.Configuration["Storage:Provider"], "R2", StringComparison.OrdinalIgnoreCase))
{
    var localRoot = builder.Configuration["LocalStorage:RootPath"] ?? "App_Data/files";
    var localFull = Path.IsPathRooted(localRoot)
        ? localRoot
        : Path.Combine(AppContext.BaseDirectory, localRoot);
    Directory.CreateDirectory(localFull);
    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(localFull),
        RequestPath = "/files",
        ServeUnknownFileTypes = true,
    });
}

app.MapControllers();
app.MapHub<NotificationHub>("/hubs/notifications");
 
app.Run();
