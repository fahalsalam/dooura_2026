namespace Dooura.Application.CompanyWorkspace
{
    /// <summary>Tenant-wide read models for the admin dashboard and the company task list.</summary>
    public interface ICompanyWorkspaceService
    {
        Task<List<CompanyTaskRow>> GetTasksAsync(long clientId, CancellationToken ct = default);
        Task<List<CompanyThroughputRow>> GetThroughputAsync(long clientId, string range, CancellationToken ct = default);
        Task<List<CompanyProjectRow>> GetProjectsAsync(long clientId, int limit, CancellationToken ct = default);
    }

    public class CompanyTaskRow
    {
        public long TaskAid { get; set; }
        public int TaskId { get; set; }
        public string? Title { get; set; }
        public int? ProjectId { get; set; }
        public string? ProjectName { get; set; }
        public string? Status { get; set; }
        public string? Priority { get; set; }
        public DateTime? DueDate { get; set; }
        public decimal? EstimatedHours { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        /// <summary>Comma-separated names.</summary>
        public string? Assignees { get; set; }
        /// <summary>User ids of the assignees, comma separated.</summary>
        public string? AssigneeIds { get; set; }
    }

    public class CompanyThroughputRow
    {
        public string? Range { get; set; }
        public string? Caption { get; set; }
        public string? Label { get; set; }
        public int Created { get; set; }
        public int Completed { get; set; }
    }

    public class CompanyProjectRow
    {
        public int ProjectId { get; set; }
        public string? Name { get; set; }
        public string? Client { get; set; }
        public decimal Progress { get; set; }
        public string? Status { get; set; }
        public string? DueDate { get; set; }
        public int? OwnerUserId { get; set; }
        public string? OwnerName { get; set; }
        public string? OwnerInitials { get; set; }
    }
}
