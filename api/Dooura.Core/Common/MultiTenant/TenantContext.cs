namespace Dooura.Core.Common.MultiTenant
{
    public interface ITenantContext
    {
        long ClientId { get; }
        string TenantName { get; }
        string ConnectionString { get; }
        bool IsValid { get; }
    }

    public class TenantContext : ITenantContext
    {
        public long ClientId { get; private set; }
        public string TenantName { get; private set; } = string.Empty;
        public string ConnectionString { get; private set; } = string.Empty;
        public bool IsValid => ClientId > 0 && !string.IsNullOrEmpty(ConnectionString);

        public TenantContext(long clientId, string tenantName, string connectionString)
        {
            ClientId = clientId;
            TenantName = tenantName;
            ConnectionString = connectionString;
        }

        public static TenantContext Empty => new(0, string.Empty, string.Empty);
    }
}