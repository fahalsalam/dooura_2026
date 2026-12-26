using System.ComponentModel.DataAnnotations;

namespace Dooura.Application.Analytics.DTOs
{
    public class GetDeviceRealtimeActivityRequest
    {
        [Required]
        [MaxLength(100)]
        public string SystemID { get; set; } = string.Empty;
        
        [Range(1, 1440)] // 1 minute to 24 hours
        public int MinutesBack { get; set; } = 15;
    }

    public class CurrentActiveApplication
    {
        public string? ApplicationName { get; set; }
        public string? Project { get; set; }
        public string? File { get; set; }
        public string? FileCategory { get; set; }
        public int? ProcessID { get; set; }
        public DateTime? LogTimestamp { get; set; }
        public int? UsageTimeSeconds { get; set; }
        public int? SystemIdleTimeSeconds { get; set; }
    }

    public class RecentActivityItem
    {
        public string? ApplicationName { get; set; }
        public string? Project { get; set; }
        public string? File { get; set; }
        public string? FileCategory { get; set; }
        public int? ProcessID { get; set; }
        public DateTime? LogTimestamp { get; set; }
        public int? UsageTimeSeconds { get; set; }
        public int? SystemIdleTimeSeconds { get; set; }
        public string? Status { get; set; }
    }

    public class SessionSummary
    {
        public int ActivityCount { get; set; }
        public int UniqueApplications { get; set; }
        public int UniqueProjects { get; set; }
        public decimal? ActiveMinutes { get; set; }
        public decimal? IdleMinutes { get; set; }
        public DateTime? LastActivityTime { get; set; }
    }

    public class TopApplication
    {
        public string? ApplicationName { get; set; }
        public string? Project { get; set; }
        public string? FileCategory { get; set; }
        public decimal? MinutesUsed { get; set; }
        public int ActivityCount { get; set; }
        public DateTime? LastUsed { get; set; }
    }

    public class TopApplicationProject
    {
        public string? Project { get; set; }
        public decimal? MinutesUsed { get; set; }
        public int ActivityCount { get; set; }
        public DateTime? LastUsed { get; set; }
    }

    public class TopApplicationGrouped
    {
        public string? ApplicationName { get; set; }
        public string? FileCategory { get; set; }
        public decimal? TotalMinutesUsed { get; set; }
        public int TotalActivityCount { get; set; }
        public DateTime? LastUsed { get; set; }
        public List<TopApplicationProject> Projects { get; set; } = new();
    }

    public class SystemIdleLogEntry
    {
        public DateTime? IdleStart { get; set; }
        public DateTime? IdleEnd { get; set; }
        public int? IdleDurationSeconds { get; set; }
    }

    public class SystemIdleLogSummary
    {
        public int TotalIdlePeriods { get; set; }
        public decimal? TotalIdleMinutes { get; set; }
        public decimal? AverageIdleMinutes { get; set; }
        public decimal? LongestIdleMinutes { get; set; }
        public decimal? ShortestIdleMinutes { get; set; }
        public DateTime? FirstIdleStart { get; set; }
        public DateTime? LastIdleEnd { get; set; }
    }

    public class SystemIdleLogGrouped
    {
        public SystemIdleLogSummary Summary { get; set; } = new();
        public List<SystemIdleLogEntry> IdlePeriods { get; set; } = new();
    }

    public class DeviceRealtimeActivityResponse
    {
        public CurrentActiveApplication? CurrentActiveApplication { get; set; }
        public List<RecentActivityItem> RecentActivity { get; set; } = new();
        public SessionSummary? SessionSummary { get; set; }
        public List<TopApplicationGrouped> TopApplications { get; set; } = new();
        public SystemIdleLogGrouped SystemIdleLogs { get; set; } = new();
    }
}
