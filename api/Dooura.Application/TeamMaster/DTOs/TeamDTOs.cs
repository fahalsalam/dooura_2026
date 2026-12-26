namespace Dooura.Application.TeamMaster.DTOs
{
    /// <summary>Request for creating a team (Flag 200)</summary>
    public class CreateTeamRequest
    {
        public string TeamName { get; set; } = string.Empty;
        public List<int> MemberIds { get; set; } = new();
        public int? ManagerId { get; set; }
    }

    /// <summary>Request for updating a team (Flag 202)</summary>
    public class UpdateTeamRequest
    {
        public string? TeamName { get; set; }
        public List<int>? MemberIds { get; set; }
        /// <summary>Left unchanged when omitted.</summary>
        public int? ManagerId { get; set; }
    }
}
