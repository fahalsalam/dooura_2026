using Dooura.Application.Authentication.DTOs;
using Dooura.Application.EmployeeDashboard.DTOs;

namespace Dooura.Application.EmployeeDashboard.Interfaces
{
    public interface IEmployeeDashboardService
    {
        #region Employee Dashboard (SP_EmployeeDashboard: 800-807)

        Task<dynamic?> GetDashboardCardsAsync(long clientId, int userId);

        Task<dynamic?> GetEmployeePerformanceAsync(long clientId, int userId);

        Task<List<dynamic>> GetMyTasksAsync(long clientId, int userId, string? status);

        Task<List<dynamic>> GetTasksOnReviewAsync(long clientId, int userId);

        Task<List<dynamic>> GetTasksOnReworkAsync(long clientId, int userId);

        Task<List<dynamic>> GetAssignedProjectsAsync(long clientId, int userId);

        Task<List<dynamic>> GetActivityStreamAsync(long clientId, int userId);

        Task<dynamic?> GetTaskDetailAsync(long clientId, int taskId, int? projectId);

        Task<List<dynamic>> GetNotificationsAsync(long clientId, int userId);

        #endregion

        #region Team Manager Dashboard (SP_TeamManagerDashboard: 900-907)

        Task<dynamic?> GetTeamManagerCardsAsync(long clientId, int managerUserId, int? projectId);

        Task<List<dynamic>> GetTeamTasksBoardAsync(long clientId, int managerUserId, int? projectId);

        Task<List<dynamic>> GetTeamTasksListAsync(long clientId, int managerUserId, int? projectId);

        Task<List<dynamic>> GetTeamTasksGanttAsync(long clientId, int managerUserId, int? projectId);

        Task<List<dynamic>> GetWeeklyWorkloadHeatmapAsync(long clientId, int managerUserId, int? projectId);

        Task<List<dynamic>> GetTeamAlertsAsync(long clientId, int managerUserId, int? projectId);

        Task<List<dynamic>> GetTeamPendingApprovalsAsync(long clientId, int managerUserId, int? projectId);

        Task<dynamic?> GetTeamProgressAsync(long clientId, int managerUserId, int? projectId);

        #endregion

        #region Project Manager Dashboard (SP_ProjectManagerDashboard: 1000-1005)

        Task<dynamic?> GetProjectManagerCardsAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetProjectPortfolioAsync(long clientId, int? projectId);

        Task<dynamic?> GetProjectManagerDetailSummaryAsync(long clientId, int projectId);

        Task<List<dynamic>> GetProjectManagerDetailTasksAsync(long clientId, int projectId);

        Task<dynamic?> GetProjectManagerDetailTaskStatusSummaryAsync(long clientId, int projectId);

        Task<List<dynamic>> GetProjectManagerDetailBudgetChartAsync(long clientId, int projectId);

        #endregion

        #region Finance Dashboard (SP_FinanceDashboard: 1020-1025)

        Task<dynamic?> GetFinanceKpiCardsAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetFinanceLabourBudgetVsActualByProjectAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetFinanceEmployeeCostStructureAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetFinanceCostCenterSummaryAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetFinanceEmployeeProfitabilityAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetFinanceMonthlyLabourBudgetVsActualAsync(long clientId, int? projectId, int? trendMonthCount);

        #endregion

        #region Management Dashboard (SP_ManagementDashboard: 1100-1107)

        Task<dynamic?> GetManagementDashboardCardsAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetManagementProjectPortfolioAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetManagementEmployeeUtilizationAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetManagementDepartmentScorecardAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetManagementRiskAndActionItemsAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetManagementLabourBudgetStatusAsync(long clientId, int? projectId);

        Task<dynamic?> GetManagementFinancialSummaryAsync(long clientId, int? projectId);

        Task<List<dynamic>> GetManagementRevenueByQuarterAsync(long clientId, int? projectId);

        #endregion

        #region Admin / System Dashboard (SP_AdminSystemDashboard: 900-903, 910-913, 920-923)

        Task<dynamic?> GetAdminDashboardCardsAsync(long clientId, CancellationToken cancellationToken = default);

        Task<dynamic?> GetClientSystemSettingsAsync(long clientId, CancellationToken cancellationToken = default);

        Task<dynamic?> InsertClientSystemSettingsAsync(
            long clientId,
            ClientSystemSettingsUpsertRequest request,
            CancellationToken cancellationToken = default);

        Task<dynamic?> UpdateClientSystemSettingsAsync(
            long clientId,
            ClientSystemSettingsUpsertRequest request,
            CancellationToken cancellationToken = default);

        Task<List<RoleMasterRow>> GetRolesAsync(long clientId, int? roleId = null, CancellationToken cancellationToken = default);

        Task<RoleMutationResult?> CreateRoleAsync(CreateRoleRequest request, long clientId, CancellationToken cancellationToken = default);

        Task<RoleMutationResult?> UpdateRoleAsync(int roleId, UpdateRoleRequest request, long clientId, CancellationToken cancellationToken = default);

        Task<RoleMutationResult?> DeleteRoleAsync(int roleId, long clientId, bool? isActive = null, CancellationToken cancellationToken = default);

        Task<List<DepartmentMasterRow>> GetDepartmentsAsync(long clientId, CancellationToken cancellationToken = default);

        Task<DepartmentMutationResult?> CreateDepartmentAsync(
            DepartmentUpsertRequest request,
            long clientId,
            CancellationToken cancellationToken = default);

        Task<DepartmentMutationResult?> UpdateDepartmentAsync(
            int departmentId,
            DepartmentUpsertRequest request,
            long clientId,
            CancellationToken cancellationToken = default);

        Task<DepartmentMutationResult?> DeleteDepartmentAsync(
            int departmentId,
            long clientId,
            bool? isActive = null,
            CancellationToken cancellationToken = default);

        #endregion
    }
}
