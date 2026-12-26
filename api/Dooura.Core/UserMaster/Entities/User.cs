namespace Dooura.Core.UserMaster.Entities
{
    public class User
    {
        public long ClientId { get; set; }
        public int UserId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string PasswordHash { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public decimal HourlyRate { get; set; }
        public string? UserDetailsJson { get; set; }
    }
}