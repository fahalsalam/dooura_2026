using System.Text.Json;
using System.Text.Json.Serialization;

namespace Dooura.Application.AgentGateway.DTOs
{
    /// <summary>Request body the agent POSTs to /api/sync/{table}: { "table": "...", "rows": [ ... ] }.</summary>
    public class AgentSyncBody
    {
        public string? Table { get; set; }
        [JsonPropertyName("rows")]
        public JsonElement Rows { get; set; }
    }

    public class AgentSyncResult
    {
        public int Inserted { get; set; }
        public int Received { get; set; }
        public string? Message { get; set; }
    }

    public class AgentActiveTask
    {
        public string? TaskId { get; set; }
        public string? TaskName { get; set; }
    }

    /// <summary>Internal row shape for resolving the agent key.</summary>
    public class AgentKeyRow
    {
        public long ClientId { get; set; }
        public bool IsActive { get; set; }
    }

    public class AgentMappingDto
    {
        public long MapId { get; set; }
        public string WindowsLogin { get; set; } = string.Empty;
        public int? UserId { get; set; }
        public string? UserName { get; set; }
        public string? Email { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    public class AgentDeviceDto
    {
        public long DeviceId { get; set; }
        public string MachineId { get; set; } = string.Empty;
        public string? Hostname { get; set; }
        public DateTime FirstSeen { get; set; }
        public DateTime LastSeen { get; set; }
    }

    /// <summary>
    /// One command the portal hands the agent via /api/agent-self/commands/pending.
    /// Currently only "update_config" carrying the screenshot interval.
    /// </summary>
    public class AgentCommandDto
    {
        public long Id { get; set; }
        public string Command { get; set; } = string.Empty;
        public int ScreenCaptureIntervalSeconds { get; set; }
    }

    public class MapUserRequest
    {
        public string WindowsLogin { get; set; } = string.Empty;
        public int? UserId { get; set; }
    }

    /// <summary>Metadata written alongside an uploaded screenshot image.</summary>
    public class AgentScreenshotBlob
    {
        public long ClientId { get; set; }
        public string MachineId { get; set; } = string.Empty;
        public long SourceRowId { get; set; }
        public string BlobUrl { get; set; } = string.Empty;
        public string? UserName { get; set; }
        public int? Width { get; set; }
        public int? Height { get; set; }
        public string? ImageFormat { get; set; }
        public long? ImageSizeBytes { get; set; }
        public string? WindowCaption { get; set; }
        public string? CaptureContext { get; set; }
        public string? TaskId { get; set; }
        public string? TaskName { get; set; }
        public DateTime? EventTime { get; set; }
    }
}
