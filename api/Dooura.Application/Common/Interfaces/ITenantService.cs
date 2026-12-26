using Dooura.Core.Common.MultiTenant;
using Microsoft.AspNetCore.Http;

namespace Dooura.Application.Common.Interfaces
{
    public interface ITenantService
    {
        Task<ITenantContext> GetTenantContextAsync(long clientId);
        Task<ITenantContext> GetTenantContextAsync(string tenantIdentifier);
        Task<ITenantContext> GetCurrentTenantContextAsync();
        void SetCurrentTenant(ITenantContext tenantContext);
    }

    public interface ITenantResolver
    {
        Task<ITenantContext> ResolveTenantAsync(HttpContext httpContext);
    }
}