namespace Dooura.Application.AgentGateway.DTOs
{
    /// <summary>Who and when: an employee (UserId) or, when the login is not linked to one, the Windows login.</summary>
    public class AgentEmployeeQuery
    {
        public DateTimeOffset From { get; set; }
        public DateTimeOffset To { get; set; }
        public int? UserId { get; set; }
        public string? WindowsLogin { get; set; }
        /// <summary>The caller's offset from UTC in minutes, so days match what they see.</summary>
        public int TzOffsetMinutes { get; set; }
    }

    /// <summary>Totals for the period. Seconds are active time unless named idle or away. Times are UTC.</summary>
    public class AgentEmployeeSummary
    {
        public int? UserId { get; set; }
        public string? Name { get; set; }
        public string? Logins { get; set; }
        public double ActiveSeconds { get; set; }
        public double TaskSeconds { get; set; }
        public double ProductiveSeconds { get; set; }
        public double NeutralSeconds { get; set; }
        public double UnproductiveSeconds { get; set; }
        /// <summary>No keyboard or mouse, inside the working day.</summary>
        public double IdleSeconds { get; set; }
        /// <summary>Locked, disconnected or screen off, inside the working day.</summary>
        public double AwaySeconds { get; set; }
        public DateTime? FirstAt { get; set; }
        public DateTime? LastAt { get; set; }
        public int Apps { get; set; }
        public int Screenshots { get; set; }
        public string? Devices { get; set; }
    }

    public class AgentEmployeeDayRow
    {
        public DateTime Day { get; set; }
        public double ProductiveSeconds { get; set; }
        public double NeutralSeconds { get; set; }
        public double UnproductiveSeconds { get; set; }
        public double IdleSeconds { get; set; }
    }

    /// <summary>One block of the day. Kind: task, notask, idle or away.</summary>
    public class AgentEmployeeTimelineRow
    {
        public string Kind { get; set; } = string.Empty;
        public DateTime StartAt { get; set; }
        public DateTime EndAt { get; set; }
        public string? Label { get; set; }
        public double Seconds { get; set; }
    }

    /// <summary>Rating: 0 unproductive, 1 neutral, 2 productive.</summary>
    public class AgentEmployeeAppRow
    {
        public string ApplicationName { get; set; } = string.Empty;
        public double ActiveSeconds { get; set; }
        public string? CategoryName { get; set; }
        public int Rating { get; set; }
        public string? CategoryColor { get; set; }
        public string? IconBase64 { get; set; }
    }

    public class AgentEmployeeSiteRow
    {
        public string Domain { get; set; } = string.Empty;
        public int Visits { get; set; }
        public int Pages { get; set; }
        public DateTime? LastVisitAt { get; set; }
        public string? CategoryName { get; set; }
        public int Rating { get; set; }
        public string? CategoryColor { get; set; }
    }

    public class AgentEmployeeTitleRow
    {
        public string ApplicationName { get; set; } = string.Empty;
        public string? WindowTitle { get; set; }
        public double ActiveSeconds { get; set; }
    }

    /// <summary>Company totals for a period. Seconds are active time unless named idle.</summary>
    public class AgentOverviewSummary
    {
        public double ActiveSeconds { get; set; }
        public double TaskSeconds { get; set; }
        public double ProductiveSeconds { get; set; }
        public double NeutralSeconds { get; set; }
        public double UnproductiveSeconds { get; set; }
        /// <summary>Time in programs no productivity rule covers.</summary>
        public double UncategorizedSeconds { get; set; }
        public double IdleSeconds { get; set; }
        /// <summary>People with activity in the period.</summary>
        public int People { get; set; }
        public int Employees { get; set; }
        public int OnlineNow { get; set; }
        public int Screenshots { get; set; }
        public int Devices { get; set; }
        public int DevicesReporting { get; set; }
        public int UnlinkedLogins { get; set; }
    }

    /// <summary>One person in the period. WindowsLogin is set only when the login is not linked to an employee.</summary>
    public class AgentOverviewPersonRow
    {
        public int? UserId { get; set; }
        public string? UserName { get; set; }
        public string? WindowsLogin { get; set; }
        public double ActiveSeconds { get; set; }
        public double TaskSeconds { get; set; }
        public double ProductiveSeconds { get; set; }
        public double UnproductiveSeconds { get; set; }
        public double IdleSeconds { get; set; }
        public int Screenshots { get; set; }
        public DateTime? LastAt { get; set; }
    }

    public class AgentOverview
    {
        public AgentOverviewSummary? Summary { get; set; }
        public List<AgentEmployeeDayRow> Days { get; set; } = new();
        public List<AgentOverviewPersonRow> People { get; set; } = new();
        public List<AgentEmployeeAppRow> Apps { get; set; } = new();
        public List<AgentEmployeeSiteRow> Sites { get; set; } = new();
    }

    /// <summary>One program in the company's list. HasRule false = no productivity rule covers it.</summary>
    public class AgentAppListRow
    {
        public string ApplicationName { get; set; } = string.Empty;
        public string? ExecutableName { get; set; }
        public double ActiveSeconds { get; set; }
        public int People { get; set; }
        public string? CategoryName { get; set; }
        public int Rating { get; set; }
        public string? CategoryColor { get; set; }
        public bool HasRule { get; set; }
        public DateTime? LastUsedAt { get; set; }
        public string? IconBase64 { get; set; }
    }

    public class AgentSiteListRow
    {
        public string Domain { get; set; } = string.Empty;
        public int Visits { get; set; }
        public int Pages { get; set; }
        public int People { get; set; }
        public DateTime? LastVisitAt { get; set; }
        public string? CategoryName { get; set; }
        public int Rating { get; set; }
        public string? CategoryColor { get; set; }
        public bool HasRule { get; set; }
    }

    /// <summary>
    /// One line behind a program or website. Kind "person": who used it (Amount = active seconds or visits).
    /// Kind "item": a window or page title (Name), with the same Amount.
    /// </summary>
    public class AgentUsageDetailRow
    {
        public string Kind { get; set; } = string.Empty;
        public int? UserId { get; set; }
        public string? Name { get; set; }
        public string? WindowsLogin { get; set; }
        public double Amount { get; set; }
        public DateTime? LastAt { get; set; }
    }

    /// <summary>One person's rated time. Teams is the person's team names joined with "|".</summary>
    public class AgentProductivityPersonRow
    {
        public int? UserId { get; set; }
        public string? UserName { get; set; }
        public string? WindowsLogin { get; set; }
        public string? Department { get; set; }
        public string? Teams { get; set; }
        public double ActiveSeconds { get; set; }
        public double ProductiveSeconds { get; set; }
        public double NeutralSeconds { get; set; }
        public double UnproductiveSeconds { get; set; }
        public double UncategorizedSeconds { get; set; }
    }

    /// <summary>A productivity category with its rule counts and the time it covered in the period.</summary>
    public class AgentCategoryRow
    {
        public int CategoryId { get; set; }
        public string Name { get; set; } = string.Empty;
        public int Rating { get; set; }
        public string? Color { get; set; }
        public bool IsSystem { get; set; }
        public int AppRules { get; set; }
        public int SiteRules { get; set; }
        public double ActiveSeconds { get; set; }
        public int Apps { get; set; }
    }

    /// <summary>MatchType 0: Pattern is an executable file name. MatchType 1: a website domain.</summary>
    public class AgentRuleRow
    {
        public int RuleId { get; set; }
        public int CategoryId { get; set; }
        public int MatchType { get; set; }
        public string Pattern { get; set; } = string.Empty;
        public bool IsSystem { get; set; }
    }

    /// <summary>Rated time on one task. TaskId null is the time with no task timer running.</summary>
    public class AgentProductivityTaskRow
    {
        public string? TaskId { get; set; }
        public string? TaskName { get; set; }
        public int? ProjectId { get; set; }
        public string? ProjectName { get; set; }
        public int People { get; set; }
        public double ActiveSeconds { get; set; }
        public double ProductiveSeconds { get; set; }
        public double NeutralSeconds { get; set; }
        public double UnproductiveSeconds { get; set; }
        public double UncategorizedSeconds { get; set; }
    }

    public class AgentProductivity
    {
        public List<AgentProductivityTaskRow> Tasks { get; set; } = new();
        public List<AgentEmployeeDayRow> Days { get; set; } = new();
        public List<AgentProductivityPersonRow> People { get; set; } = new();
        public List<AgentCategoryRow> Categories { get; set; } = new();
    }

    /// <summary>What a save or delete of a category or rule came to.</summary>
    public class AgentSaveResult
    {
        public bool Ok { get; set; }
        public string? Message { get; set; }
        public int? Id { get; set; }
    }

    public class AgentCategoryRequest
    {
        public int? CategoryId { get; set; }
        public string? Name { get; set; }
        public int Rating { get; set; }
        public string? Color { get; set; }
    }

    public class AgentRuleRequest
    {
        public int MatchType { get; set; }
        public string? Pattern { get; set; }
        public int CategoryId { get; set; }
    }

    /// <summary>One person in the screenshots gallery. WindowsLogin is set only when the login is not linked to an employee.</summary>
    public class AgentScreenshotPersonRow
    {
        public int? UserId { get; set; }
        public string? UserName { get; set; }
        public string? WindowsLogin { get; set; }
        public int Screenshots { get; set; }
        public int TaskScreenshots { get; set; }
        public int Devices { get; set; }
        public DateTime? LastAt { get; set; }
    }

    /// <summary>One screenshot in the gallery. The image is fetched separately by id.</summary>
    public class AgentScreenshotListRow
    {
        public long ScreenshotId { get; set; }
        public DateTime? TakenAt { get; set; }
        public string? WindowCaption { get; set; }
        /// <summary>False while the image has not been uploaded yet.</summary>
        public bool HasImage { get; set; }
        public int? UserId { get; set; }
        public string? UserName { get; set; }
        public string? WindowsLogin { get; set; }
        public string? TaskName { get; set; }
        public string? Device { get; set; }
    }

    /// <summary>Which screenshots to list: everyone's, or one employee's or unlinked login's, optionally matching a window title or task.</summary>
    public class AgentScreenshotQuery
    {
        public DateTimeOffset From { get; set; }
        public DateTimeOffset To { get; set; }
        public int? UserId { get; set; }
        public string? WindowsLogin { get; set; }
        public string? Search { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 24;
    }

    /// <summary>One PC running the agent, with the signs that show whether it is working. Times are UTC.</summary>
    public class AgentDeviceHealthRow
    {
        public long DeviceId { get; set; }
        public string MachineId { get; set; } = string.Empty;
        public string? Hostname { get; set; }
        public DateTime FirstSeen { get; set; }
        public DateTime LastSeen { get; set; }
        /// <summary>Seconds since the agent last contacted the portal, by the server's clock.</summary>
        public int SecondsSinceSeen { get; set; }
        public int? AppliedScreenshotSeconds { get; set; }
        /// <summary>A screenshot interval the PC has been sent but has not confirmed yet.</summary>
        public int? PendingScreenshotSeconds { get; set; }
        public DateTime? LastActivityAt { get; set; }
        public double ActiveSeconds24h { get; set; }
        public int Logins { get; set; }
        public DateTime? LastScreenshotAt { get; set; }
        public int Screenshots24h { get; set; }
        /// <summary>Screenshots recorded over an hour ago whose image has not arrived.</summary>
        public int ScreenshotsNotUploaded { get; set; }
        public DateTime? LastIdleAt { get; set; }
        public string? LastLogin { get; set; }
        public int? LastUserId { get; set; }
        public string? LastUserName { get; set; }
        public int UnlinkedLogins { get; set; }
    }

    /// <summary>Kind "user": someone who used the PC. Kind "day": one local day of its last 14.</summary>
    public class AgentDeviceDetailRow
    {
        public string Kind { get; set; } = string.Empty;
        public int? UserId { get; set; }
        public string? Name { get; set; }
        public string? WindowsLogin { get; set; }
        public DateTime? Day { get; set; }
        public double ActiveSeconds { get; set; }
        public int Screenshots { get; set; }
        public DateTime? LastAt { get; set; }
    }

    /// <summary>The key a company's agents enrol with.</summary>
    public class AgentEnrollmentKeyRow
    {
        public string? AgentKey { get; set; }
    }

    /// <summary>What the portal needs to offer the agent installer. DownloadPath is relative to the API base and works for ten minutes.</summary>
    public class AgentInstallerInfo
    {
        public bool Available { get; set; }
        /// <summary>Why there is nothing to download, when Available is false.</summary>
        public string? Reason { get; set; }
        public string? Version { get; set; }
        public long SizeBytes { get; set; }
        public string? FileName { get; set; }
        public string? DownloadPath { get; set; }
    }

    /// <summary>One person's pauses in a period. Idle = no keyboard or mouse; away = locked, disconnected or screen off.</summary>
    public class AgentIdlePersonRow
    {
        public int? UserId { get; set; }
        public string? UserName { get; set; }
        public string? WindowsLogin { get; set; }
        public double ActiveSeconds { get; set; }
        public double IdleSeconds { get; set; }
        public double AwaySeconds { get; set; }
        public int Periods { get; set; }
        public double LongestSeconds { get; set; }
        public DateTime? LastIdleAt { get; set; }
    }

    public class AgentIdleDayRow
    {
        public DateTime Day { get; set; }
        public double ActiveSeconds { get; set; }
        public double IdleSeconds { get; set; }
        public double AwaySeconds { get; set; }
    }

    /// <summary>One pause. Kind is "idle" or "away".</summary>
    public class AgentIdlePeriodRow
    {
        public long IdleId { get; set; }
        public DateTime StartAt { get; set; }
        public DateTime? EndAt { get; set; }
        public double Seconds { get; set; }
        public string Kind { get; set; } = string.Empty;
        public string? IdleType { get; set; }
        public int? UserId { get; set; }
        public string? UserName { get; set; }
        public string? WindowsLogin { get; set; }
        public string? Device { get; set; }
    }

    public class AgentIdleReport
    {
        public List<AgentIdleDayRow> Days { get; set; } = new();
        public List<AgentIdlePersonRow> People { get; set; } = new();
    }

    /// <summary>Which pauses to report. MinSeconds: shorter pauses are ignored.</summary>
    public class AgentIdleQuery
    {
        public DateTimeOffset From { get; set; }
        public DateTimeOffset To { get; set; }
        public int TzOffsetMinutes { get; set; }
        public int MinSeconds { get; set; }
        public int? UserId { get; set; }
        public string? WindowsLogin { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 50;
    }

    public class AgentEmployeeActivity
    {
        public AgentEmployeeSummary? Summary { get; set; }
        public List<AgentEmployeeDayRow> Days { get; set; } = new();
        /// <summary>Filled only for ranges of up to two days.</summary>
        public List<AgentEmployeeTimelineRow> Timeline { get; set; } = new();
        public List<AgentEmployeeAppRow> Apps { get; set; } = new();
        public List<AgentEmployeeSiteRow> Sites { get; set; } = new();
        public List<AgentEmployeeTitleRow> Titles { get; set; } = new();
    }
}
