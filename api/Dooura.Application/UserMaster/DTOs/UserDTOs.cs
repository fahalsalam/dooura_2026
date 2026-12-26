namespace Dooura.Application.UserMaster.DTOs
{
    public class CreateUserRequest
    {
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public int RoleId { get; set; }
        public decimal HourlyRate { get; set; }
    public string? DeviceName { get; set; }
        public string? PortalUserEmail { get; set; }
        public string? PortalPassword { get; set; }
        /// <summary>Extra employee fields: phone, department, team, status, hireDate, address, manager, remuneration, otherOverheads, avatar, etc.</summary>
        public object? UserDetails { get; set; }
    }

    /// <summary>Same shape as CreateUserRequest.</summary>
    public class UpdateUserRequest
    {
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public int RoleId { get; set; }
        public decimal HourlyRate { get; set; }
        /// <summary>Optional. Portal login email.</summary>
        public string? PortalUserEmail { get; set; }
        /// <summary>Optional. Portal login password.</summary>
        public string? PortalPassword { get; set; }
        /// <summary>Extra employee fields: phone, department, team, status, hireDate, address, manager, remuneration, otherOverheads, avatar, etc.</summary>
        public object? UserDetails { get; set; }
    }

    public class UserResponse
    {
        public long ClientId { get; set; }
        public int UserId { get; set; }
        public string UserName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public decimal HourlyRate { get; set; }
        public object? UserDetails { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class UserOperationResult
    {
        public string Message { get; set; } = string.Empty;
        public int UserID { get; set; }
    }
}
