using System;
using System.ComponentModel.DataAnnotations;

namespace Dooura.Application.TimeDesk.DTOs
{
    public class StartWorkSessionRequest
    {
        [Required]
        public long UserId { get; set; }
        public DateTime? CheckInTime { get; set; }
    }

    public class EndWorkSessionRequest
    {
        [Required]
        public long SessionId { get; set; }
        public DateTime? CheckOutTime { get; set; }
        public string? Notes { get; set; }
    }

    public class WorkSessionResponse
    {
        public long SessionId { get; set; }
        public long UserId { get; set; }
        public DateTime CheckInTime { get; set; }
        public DateTime? CheckOutTime { get; set; }
        public long? TotalWorkingTime { get; set; }
        public long? TotalBreakTime { get; set; }
        public long? TotalLunchTime { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? CurrentActivity { get; set; }
        public DateTime? CurrentActivityStartTime { get; set; }
        public DateTime SessionDate { get; set; }
        public string? Notes { get; set; }
    }
}
