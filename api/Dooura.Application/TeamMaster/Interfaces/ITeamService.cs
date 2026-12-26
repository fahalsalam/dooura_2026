using Dooura.Application.TeamMaster.DTOs;

namespace Dooura.Application.TeamMaster.Interfaces
{
    public interface ITeamService
    {
        Task<int> CreateTeamAsync(CreateTeamRequest request, long clientId);
        Task<List<dynamic>> GetAllTeamsAsync(long clientId);
        Task<dynamic> UpdateTeamAsync(int teamId, UpdateTeamRequest request, long clientId);
        Task<dynamic> ToggleTeamStatusAsync(int teamId, long clientId, bool isActive);
    }
}
