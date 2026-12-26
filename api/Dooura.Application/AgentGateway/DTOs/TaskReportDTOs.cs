namespace Dooura.Application.AgentGateway.DTOs
{
    /// <summary>One task + person line of the Task Activity report. TaskId null = no timer running. Times are UTC.</summary>
    public class AgentTaskReportRow
    {
        public string? TaskId { get; set; }
        public string? TaskName { get; set; }
        public int? UserId { get; set; }
        public string? UserName { get; set; }
        /// <summary>Set only when the login is not mapped to an employee.</summary>
        public string? WindowsLogin { get; set; }
        public double ActiveSeconds { get; set; }
        public int AppCount { get; set; }
        public int ScreenshotCount { get; set; }
        public DateTime? FirstAt { get; set; }
        public DateTime? LastAt { get; set; }
    }

    /// <summary>One work block of one person's day. TaskId null = no timer running. Times are UTC.</summary>
    public class AgentTeamDayRow
    {
        public int? UserId { get; set; }
        public string? UserName { get; set; }
        public string? WindowsLogin { get; set; }
        public string? TaskId { get; set; }
        public string? TaskName { get; set; }
        public DateTime? StartAt { get; set; }
        public DateTime? EndAt { get; set; }
        public double ActiveSeconds { get; set; }
    }

    /// <summary>Active time of one local day, split by whether a task timer was running.</summary>
    public class AgentDailyActivityRow
    {
        public DateTime Day { get; set; }
        public double TaskSeconds { get; set; }
        public double NoTaskSeconds { get; set; }
        public int People { get; set; }
    }

    public class AgentTopAppRow
    {
        public string ApplicationName { get; set; } = string.Empty;
        public double ActiveSeconds { get; set; }
        public int People { get; set; }
        /// <summary>The program's icon as a base64 PNG, or null when no agent has uploaded one yet.</summary>
        public string? IconBase64 { get; set; }
    }

    /// <summary>A program the tenant already has an icon for (executable file name, lower case).</summary>
    public class AgentAppIconKeyRow
    {
        public string ExeKey { get; set; } = string.Empty;
    }

    public class AgentTaskAppRow
    {
        public string ApplicationName { get; set; } = string.Empty;
        public double ActiveSeconds { get; set; }
    }

    public class AgentTaskTimelineRow
    {
        public string ApplicationName { get; set; } = string.Empty;
        public string? WindowTitle { get; set; }
        public DateTime StartAt { get; set; }
        public DateTime EndAt { get; set; }
        public double ActiveSeconds { get; set; }
    }

    public class AgentTaskScreenshotRow
    {
        public long ScreenshotId { get; set; }
        public DateTime? TakenAt { get; set; }
        public string? WindowCaption { get; set; }
        /// <summary>False while the image has not been uploaded yet.</summary>
        public bool HasImage { get; set; }
    }

    /// <summary>Internal row shape for resolving a screenshot's private file.</summary>
    public class AgentScreenshotReferenceRow
    {
        public string? Reference { get; set; }
    }

    public class AgentTaskReportDetail
    {
        public List<AgentTaskAppRow> Apps { get; set; } = new();
        public List<AgentTaskTimelineRow> Timeline { get; set; } = new();
    }

    /// <summary>Identifies one report line: task (null = untracked) + employee, or raw login when unmapped.</summary>
    public class AgentTaskReportKey
    {
        public DateTimeOffset From { get; set; }
        public DateTimeOffset To { get; set; }
        public string? TaskId { get; set; }
        public int? UserId { get; set; }
        public string? WindowsLogin { get; set; }
    }
}
