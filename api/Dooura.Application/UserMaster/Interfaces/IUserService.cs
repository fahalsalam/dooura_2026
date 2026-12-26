using Dooura.Application.UserMaster.DTOs;

namespace Dooura.Application.UserMaster.Interfaces
{
    /// <param name="UserId">The new Dooura employee id.</param>
    public sealed record CreateUserOutcome(int UserId);

    /// <param name="Result">The raw SP_Masters row, kept so existing callers still see it.</param>
    public sealed record UpdateUserOutcome(int UserId, dynamic? Result);

    public interface IUserService
    {
        Task<CreateUserOutcome> CreateUserAsync(CreateUserRequest request, long clientId);
        Task<List<dynamic>> GetAllUsersAsync(
            long clientId,
            string? employeeName = null,
            string? email = null,
            string? department = null,
            decimal? hourlyRate = null);
        Task<dynamic?> GetUserByIdAsync(int userId, long clientId);
        Task<UpdateUserOutcome> UpdateUserAsync(int userId, UpdateUserRequest request, long clientId);
        Task<dynamic> ToggleUserStatusAsync(int userId, long clientId, bool isActive);
    }
}