namespace Dooura.Infrastructure.Storage
{
    /// <summary>
    /// Reference format: <c>private:{clientId}/{folder}/{yyyyMM}/{guid}.{ext}</c>.
    /// The tenant is part of the reference and is checked again on read, so a row that
    /// points at another tenant's file (or tries path traversal) resolves to nothing.
    /// </summary>
    internal static class PrivateFileReference
    {
        public const string Prefix = "private:";

        public static string NewKey(long clientId, string folder, string extension)
        {
            if (clientId <= 0) throw new InvalidOperationException("No tenant context — cannot store files.");
            return $"{clientId}/{folder}/{DateTime.UtcNow:yyyyMM}/{Guid.NewGuid():N}.{extension.TrimStart('.')}";
        }

        public static string? KeyFor(long clientId, string? reference)
        {
            if (clientId <= 0 || reference is null || !reference.StartsWith(Prefix, StringComparison.Ordinal)) return null;
            var key = reference[Prefix.Length..];
            if (!key.StartsWith($"{clientId}/", StringComparison.Ordinal)) return null;
            if (key.Contains("..") || key.Contains('\\') || key.Contains(':')) return null;
            return key;
        }
    }
}
