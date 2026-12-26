using System.Text.RegularExpressions;
using Dooura.Application.AgentGateway.DTOs;
using Dooura.Application.AgentGateway.Interfaces;
using Microsoft.AspNetCore.DataProtection;

namespace Dooura.API.Services
{
    /// <summary>
    /// The desktop agent's installer, kept as one file on this server (setting AgentInstaller:FilePath).
    /// Every company downloads the same file under its own name: the installer reads the company's
    /// enrolment key from the part of its file name after "__", so nobody has to type a key.
    /// </summary>
    public sealed class AgentInstallerFile
    {
        /// <summary>How long a download link works. Long enough to click it, short enough that a copied link is useless later.</summary>
        private static readonly TimeSpan LinkLifetime = TimeSpan.FromMinutes(10);
        private static readonly Regex VersionInName = new(@"-v(\d+(?:\.\d+){1,3})", RegexOptions.Compiled);
        private static readonly Regex FileNameSafe = new("^[A-Za-z0-9_-]{8,100}$", RegexOptions.Compiled);

        private readonly IConfiguration _config;
        private readonly ITimeLimitedDataProtector _tickets;

        public AgentInstallerFile(IConfiguration config, IDataProtectionProvider protection)
        {
            _config = config;
            _tickets = protection.CreateProtector("Dooura.AgentInstaller.Download.v1").ToTimeLimitedDataProtector();
        }

        /// <summary>The installer on disk, or null when none is configured or the file is missing.</summary>
        public FileInfo? Find()
        {
            var path = _config["AgentInstaller:FilePath"];
            if (string.IsNullOrWhiteSpace(path)) return null;
            var file = new FileInfo(path);
            return file.Exists && file.Length > 0 ? file : null;
        }

        public string? Version(FileInfo file)
        {
            var configured = _config["AgentInstaller:Version"];
            if (!string.IsNullOrWhiteSpace(configured)) return configured.Trim();
            var match = VersionInName.Match(file.Name);
            return match.Success ? match.Groups[1].Value : null;
        }

        /// <summary>The name the browser saves the installer under. The key must stay in it.</summary>
        public string DownloadName(FileInfo file, string agentKey)
        {
            var version = Version(file);
            return (version is null ? "DoouraAgentSetup" : $"DoouraAgentSetup-v{version}") + $"__{agentKey}.exe";
        }

        public static bool IsFileNameSafe(string? agentKey) => agentKey is not null && FileNameSafe.IsMatch(agentKey);

        public async Task<AgentInstallerInfo> DescribeAsync(long clientId, IAgentGatewayService agents, CancellationToken ct)
        {
            var file = Find();
            if (file is null)
                return new AgentInstallerInfo { Reason = "The agent installer has not been placed on the server yet." };
            var key = await agents.GetEnrollmentKeyAsync(clientId, ct);
            if (!IsFileNameSafe(key))
                return new AgentInstallerInfo { Reason = "This company's agent key cannot be used in a file name. Ask support to issue a new key." };
            return new AgentInstallerInfo
            {
                Available = true,
                Version = Version(file),
                SizeBytes = file.Length,
                FileName = DownloadName(file, key!),
                DownloadPath = "agent-download/" + _tickets.Protect(clientId.ToString(System.Globalization.CultureInfo.InvariantCulture), LinkLifetime)
            };
        }

        /// <summary>The company a download link was made for, or null when the link is not ours or has expired.</summary>
        public long? ReadTicket(string ticket)
        {
            try
            {
                return long.TryParse(_tickets.Unprotect(ticket), out var clientId) ? clientId : null;
            }
            catch (System.Security.Cryptography.CryptographicException)
            {
                return null;
            }
            catch (FormatException)
            {
                return null;
            }
        }
    }
}
