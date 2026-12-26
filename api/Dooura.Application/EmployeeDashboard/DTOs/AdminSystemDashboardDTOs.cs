namespace Dooura.Application.EmployeeDashboard.DTOs
{
    public class ClientSystemSettingsUpsertRequest
    {
        public object? SystemConfigurationJson { get; set; }
        public object? NotificationSettingsJson { get; set; }
        public object? AuditLogJson { get; set; }
        public object? DepartmentsJson { get; set; }
        public object? TeamsJson { get; set; }
    }

    public class DepartmentUpsertRequest
    {
        public int? DepartmentId { get; set; }
        public string? DepartmentName { get; set; }
        public object? DepartmentDetailsJson { get; set; }
        public bool? IsActive { get; set; }
    }

    public class DepartmentMasterRow
    {
        public int DepartmentId { get; set; }
        public string DepartmentName { get; set; } = string.Empty;
        public string? DepartmentDetailsJson { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    public class DepartmentMutationResult
    {
        public int DepartmentId { get; set; }
        public string? Message { get; set; }
    }
}
