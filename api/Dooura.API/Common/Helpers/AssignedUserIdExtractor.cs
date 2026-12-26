using System.Text.RegularExpressions;

namespace Dooura.API.Common.Helpers
{
    public static class AssignedUserIdExtractor
    {
        public static HashSet<int> ExtractAssignedUserIds(IDictionary<string, object?> taskRow)
        {
            var ids = new HashSet<int>();

            var primaryAssignee = TryGetIntFromKeys(taskRow, "assigneeId", "AssigneeId", "AssigneeID", "createdByUserId");
            if (primaryAssignee.HasValue && primaryAssignee.Value > 0)
            {
                ids.Add(primaryAssignee.Value);
            }

            foreach (var key in new[] { "selectedAssigneeIds", "SelectedAssigneeIds", "selectedAssignees" })
            {
                if (!taskRow.TryGetValue(key, out var raw) || raw is null)
                    continue;

                switch (raw)
                {
                    case IEnumerable<int> directIds:
                        foreach (var id in directIds.Where(static x => x > 0))
                            ids.Add(id);
                        break;
                    case IEnumerable<object?> objItems:
                        foreach (var item in objItems)
                        {
                            if (int.TryParse(item?.ToString(), out var parsed) && parsed > 0)
                                ids.Add(parsed);
                        }
                        break;
                    default:
                        var value = raw.ToString();
                        if (string.IsNullOrWhiteSpace(value))
                            break;

                        var matches = Regex.Matches(value, @"\d+");
                        foreach (Match match in matches)
                        {
                            if (int.TryParse(match.Value, out var parsed) && parsed > 0)
                                ids.Add(parsed);
                        }
                        break;
                }
            }

            return ids;
        }

        private static int? TryGetIntFromKeys(IDictionary<string, object?> row, params string[] keys)
        {
            foreach (var key in keys)
            {
                if (!row.TryGetValue(key, out var value) || value is null)
                    continue;

                if (int.TryParse(value.ToString(), out var parsed))
                    return parsed;
            }

            return null;
        }
    }
}
