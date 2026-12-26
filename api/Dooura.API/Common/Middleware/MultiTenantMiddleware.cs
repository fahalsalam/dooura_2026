using Dooura.Application.Common.Interfaces;
using Microsoft.AspNetCore.Http;

namespace Dooura.API.Common.Middleware
{
    public class MultiTenantMiddleware
    {
        private readonly RequestDelegate _next;

        public MultiTenantMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context, ITenantResolver tenantResolver, ITenantService tenantService)
        {
            // Skip tenant resolution for health checks and static files
            if (ShouldSkipTenantResolution(context.Request.Path))
            {
                await _next(context);
                return;
            }

            // Resolve tenant context
            var tenantContext = await tenantResolver.ResolveTenantAsync(context);
            
            // Set current tenant for this request
            tenantService.SetCurrentTenant(tenantContext);

            // Add tenant info to response headers (for debugging)
            if (tenantContext.IsValid)
            {
                context.Response.Headers.Add("X-Tenant-Resolved", tenantContext.ClientId.ToString());
                context.Response.Headers.Add("X-Tenant-Name", tenantContext.TenantName);
            }

            await _next(context);
        }

        private static bool ShouldSkipTenantResolution(PathString path)
        {
            var pathValue = path.Value?.ToLowerInvariant() ?? string.Empty;
            
            return pathValue.StartsWith("/health") ||
                   pathValue.StartsWith("/swagger") ||
                   pathValue.StartsWith("/api/v1/auth/login") || // Allow login without tenant
                   pathValue.Contains("/static/") ||
                   pathValue.Contains("/.well-known/");
        }
    }

    public static class MultiTenantMiddlewareExtensions
    {
        public static IApplicationBuilder UseMultiTenant(this IApplicationBuilder builder)
        {
            return builder.UseMiddleware<MultiTenantMiddleware>();
        }
    }
}