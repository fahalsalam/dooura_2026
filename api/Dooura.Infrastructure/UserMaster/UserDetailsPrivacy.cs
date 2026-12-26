using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace Dooura.Infrastructure.UserMaster
{
    /// <summary>
    /// UserDetailsJson also holds the portal sign-in password. It must never leave the server:
    /// pass every UserDetailsJson that goes into a response through <see cref="WithoutPassword"/>.
    /// </summary>
    public static class UserDetailsPrivacy
    {
        public static string? WithoutPassword(string? detailsJson)
        {
            if (string.IsNullOrWhiteSpace(detailsJson)) return detailsJson;
            try
            {
                if (Parse(detailsJson) is not JObject details) return null;
                RemovePassword(details);
                return details.ToString(Formatting.None);
            }
            catch (JsonException)
            {
                return null; // unreadable: do not risk sending it
            }
        }

        public static void RemovePassword(JObject details)
        {
            foreach (var property in details.Properties()
                         .Where(p => p.Name.Contains("password", StringComparison.OrdinalIgnoreCase)).ToList())
                property.Remove();
        }

        private static readonly string[] PayFields = { "remuneration", "salary", "overhead", "hourlyRate", "billRate", "wage" };

        /// <summary>Takes everything about pay out of a row from GetAllUsersAsync.</summary>
        public static void RemovePay(IDictionary<string, object?> user)
        {
            user.Remove("hourlyRate");
            if (user["userDetailsJson"] is not string json || string.IsNullOrWhiteSpace(json)) return;
            try
            {
                if (Parse(json) is not JObject details) { user["userDetailsJson"] = null; return; }
                foreach (var property in details.Properties()
                             .Where(p => PayFields.Any(f => p.Name.Contains(f, StringComparison.OrdinalIgnoreCase))).ToList())
                    property.Remove();
                user["userDetailsJson"] = details.ToString(Formatting.None);
            }
            catch (JsonException)
            {
                user["userDetailsJson"] = null;
            }
        }

        public static string? ReadString(string? detailsJson, string name)
        {
            if (string.IsNullOrWhiteSpace(detailsJson)) return null;
            try { return (Parse(detailsJson) as JObject)?.Value<string>(name); }
            catch (JsonException) { return null; }
        }

        // Dates stay as the text that was stored.
        private static JToken Parse(string json)
        {
            using var reader = new JsonTextReader(new StringReader(json)) { DateParseHandling = DateParseHandling.None };
            return JToken.ReadFrom(reader);
        }
    }
}
