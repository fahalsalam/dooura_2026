using Dooura.Core.UserMaster.Entities;

namespace Dooura.Core.UserMaster.Interfaces
{
    public interface IUserRepository
    {
        Task<int> AddUserAsync(User user);
    }
}
