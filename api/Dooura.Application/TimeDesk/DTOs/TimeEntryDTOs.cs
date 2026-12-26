using System.ComponentModel.DataAnnotations;

namespace Dooura.Application.TimeDesk.DTOs
{
    public class StartTimeEntryRequest
    {
        [Required]
        public long SessionId { get; set; }
        [Required]
        public string EntryType { get; set; } = string.Empty; // 'break' or 'lunch'
        public DateTime? StartTime { get; set; }
        public string? Notes { get; set; }
    }

    public class EndTimeEntryRequest
    {
        [Required]
        public long SessionId { get; set; }
        [Required]
        public string EntryType { get; set; } = string.Empty; // 'break' or 'lunch'
        public DateTime? EndTime { get; set; }
    }

    public class TimeEntryResponse
    {
        public long TimeEntryId { get; set; }
        public long SessionId { get; set; }
        public string EntryType { get; set; } = string.Empty;
        public DateTime StartTime { get; set; }
        public DateTime? EndTime { get; set; }
        public long? Duration { get; set; }
        public bool IsActive { get; set; }
        public string? Notes { get; set; }
    }
}
