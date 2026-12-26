namespace Dooura.API.Configurations
{
    /// <summary>
    /// Refuses to start the PUBLIC production site on development values.
    ///
    /// appsettings.json is deliberately the DEVELOPMENT baseline — the shared
    /// dev SQL box and well-known placeholder secrets.
    /// That is correct: local dev and the winserv19 test server both run on it,
    /// and the test server intentionally shares the dev database.
    ///
    /// The danger is that those values are ALSO the silent fallback. Production
    /// values live in appsettings.Public.json, which .NET loads only when
    /// ASPNETCORE_ENVIRONMENT is exactly "Public". Set it to "Production", leave
    /// it unset, or typo it, and the site starts perfectly happily against the dev
    /// database, signing tokens with a secret that is committed to source control
    /// — with no error anywhere.
    ///
    /// So this fails loudly at boot instead. It runs ONLY in the Public
    /// environment; dev and winserv19 are untouched.
    /// </summary>
    public static class ProductionConfigGuard
    {
        /// <summary>The environment name that means "real public production".</summary>
        public const string PublicEnvironment = "Public";

        /// <summary>
        /// Config key a production server sets to identify itself, for the
        /// single-file deployment style where appsettings.json IS the production
        /// file and ASPNETCORE_ENVIRONMENT is left at its default.
        /// </summary>
        public const string TierKey = "Deployment:Tier";

        /// <summary>
        /// True when this process is the real public production site — either by
        /// environment name, or because the config file declares itself.
        ///
        /// The declared tier matters: winserv19 also runs as "Production" and
        /// legitimately uses the dev database and dev keys, so the environment name
        /// alone cannot tell the two apart. Only a file that opts in gets checked,
        /// which leaves the test server working untouched.
        /// </summary>
        private static bool IsPublicProduction(IConfiguration config, IHostEnvironment env) =>
            string.Equals(env.EnvironmentName, PublicEnvironment, StringComparison.OrdinalIgnoreCase) ||
            string.Equals(config[TierKey], PublicEnvironment, StringComparison.OrdinalIgnoreCase);

        public static void ThrowIfMisconfigured(IConfiguration config, IHostEnvironment env)
        {
            if (!IsPublicProduction(config, env))
                return;

            var problems = new List<string>();

            // Placeholder secrets shipped in appsettings.json. If any survives into
            // Public, appsettings.Public.json did not load or was not filled in.
            Reject(problems, config["Jwt:Secret"],
                // SHA-256 of the development key, so the key itself is not in the source.
                "28EA5D71EBAFB84AAF78C6BDED3D0F8E1CBF8275E8090CDA24B337117567DBB9",
                "Jwt:Secret is still the committed development signing key — anyone with repo access could mint valid tokens.");

            // Unreplaced template markers from appsettings.Public.json.
            foreach (var (key, value) in new[]
                     {
                         ("ConnectionStrings:DefaultConnection", config.GetConnectionString("DefaultConnection")),
                         ("R2Storage:AccessKeyId",               config["R2Storage:AccessKeyId"]),
                         ("R2Storage:SecretAccessKey",           config["R2Storage:SecretAccessKey"]),
                     })
            {
                if (!string.IsNullOrEmpty(value) &&
                    (value.Contains("__PUBLIC_", StringComparison.Ordinal) ||
                     value.Contains("__PASTE_", StringComparison.Ordinal)))
                    problems.Add($"{key} still contains an unreplaced placeholder.");
            }

            // Uploads would appear to work and then fail on the first file.
            if (string.Equals(config["Storage:Provider"], "R2", StringComparison.OrdinalIgnoreCase))
            {
                foreach (var key in new[] { "AccessKeyId", "SecretAccessKey", "BucketName", "PublicBaseUrl" })
                {
                    if (string.IsNullOrWhiteSpace(config["R2Storage:" + key]))
                        problems.Add($"Storage:Provider is 'R2' but R2Storage:{key} is not set — fill it in " +
                                     $"appsettings.json, or supply the env var R2Storage__{key}.");
                }
            }

            if (problems.Count == 0) return;

            throw new InvalidOperationException(
                "Dooura.API refused to start: production configuration is incomplete." +
                Environment.NewLine + Environment.NewLine +
                string.Join(Environment.NewLine, problems.Select(p => "  - " + p)) +
                Environment.NewLine + Environment.NewLine +
                "Fix appsettings.Public.json and the web.config <environmentVariables>. " +
                "Several at once usually means one root cause. Most likely, in order: " +
                "(1) ASPNETCORE_ENVIRONMENT is set to 'Public' while appsettings.json is already " +
                "the filled production file - appsettings.Public.json then loads ON TOP and puts its " +
                "__PUBLIC_...__ placeholders back. Unset the variable and delete appsettings.Public.json. " +
                "(2) A redeploy overwrote the production appsettings.json with the development one - " +
                "exclude it from the copy. " +
                "(3) The two-file style is intended but ASPNETCORE_ENVIRONMENT is not 'Public', so " +
                "appsettings.Public.json was never read.");
        }

        private static void Reject(List<string> problems, string? actual, string devValueSha256, string message)
        {
            if (actual is null) return;
            var hash = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(actual)));
            if (string.Equals(hash, devValueSha256, StringComparison.Ordinal))
                problems.Add(message);
        }
    }
}
