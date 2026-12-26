using System.Collections;
using System.Collections.Generic;
using System.Data.SqlClient;
using System.Text.Json;
using System.Text.Json.Serialization;
using Dooura.Application.Authentication.DTOs;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.EmployeeDashboard.DTOs;
using Dooura.Application.EmployeeDashboard.Interfaces;
using Dooura.Infrastructure.Common.Data;

namespace Dooura.Infrastructure.EmployeeDashboard.Services
{
    public class EmployeeDashboardService : IEmployeeDashboardService
    {
        private static readonly JsonSerializerOptions SpJsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
        };

        private readonly ITenantService _tenantService;

        public EmployeeDashboardService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        #region Employee Dashboard (SP_EmployeeDashboard: 800-807)

        public async Task<dynamic?> GetDashboardCardsAsync(long clientId, int userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildParameters(800, clientId, userId, null, null, includeStatus: false, status: null);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_EmployeeDashboard]", parameters);
        }

        // Performance panel — standalone SP (not a flag on the mega-SP). Aggregates
        // this week's timer focus hours + last-30-day completed tasks for the user.
        public async Task<dynamic?> GetEmployeePerformanceAsync(long clientId, int userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", userId)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_EmployeePerformance]", parameters);
        }

        public async Task<List<dynamic>> GetMyTasksAsync(long clientId, int userId, string? status)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildParameters(801, clientId, userId, null, null, includeStatus: true, status);

            try
            {
                return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_EmployeeDashboard]", parameters);
            }
            catch (SqlException ex) when (ex.Message.Contains("too many arguments specified", StringComparison.OrdinalIgnoreCase))
            {
                await using var fallbackConnection = new SqlConnection(tenantContext.ConnectionString);
                var fallbackRows = await SqlStoredProcedure.ExecuteQueryListDynamicAsync(
                    fallbackConnection,
                    "[dbo].[SP_EmployeeDashboard]",
                    BuildParameters(801, clientId, userId, null, null, includeStatus: false, status: null));

                if (string.IsNullOrWhiteSpace(status))
                    return fallbackRows;

                var filtered = new List<dynamic>();
                foreach (var row in fallbackRows)
                {
                    string? rowStatus;
                    if (TryGetStringValue(row, "status", out rowStatus)
                        && string.Equals(rowStatus, status, StringComparison.OrdinalIgnoreCase))
                    {
                        filtered.Add(row);
                    }
                }

                return filtered;
            }
        }

        public async Task<List<dynamic>> GetTasksOnReviewAsync(long clientId, int userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildParameters(806, clientId, userId, null, null, includeStatus: false, status: null);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_EmployeeDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetTasksOnReworkAsync(long clientId, int userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildParameters(807, clientId, userId, null, null, includeStatus: false, status: null);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_EmployeeDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetAssignedProjectsAsync(long clientId, int userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildParameters(802, clientId, userId, null, null, includeStatus: false, status: null);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_EmployeeDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetActivityStreamAsync(long clientId, int userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildParameters(803, clientId, userId, null, null, includeStatus: false, status: null);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_EmployeeDashboard]", parameters);
        }

        public async Task<dynamic?> GetTaskDetailAsync(long clientId, int taskId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildParameters(804, clientId, userId: 0, taskId, projectId, includeStatus: false, status: null);

            await connection.OpenAsync();
            await using var cmd = SqlStoredProcedure.CreateCommand(connection, "[dbo].[SP_EmployeeDashboard]", parameters);
            await using var reader = await cmd.ExecuteReaderAsync();

            var rowDict = await SqlStoredProcedure.ReadFirstRowAsDictionaryAsync(reader);
            if (rowDict == null)
                return null;

            if (IsSpNotFoundPayload(SqlStoredProcedure.ToExpando(rowDict)))
                return SqlStoredProcedure.ToExpando(rowDict);

            return SqlStoredProcedure.ToExpando(rowDict);
        }

        public async Task<List<dynamic>> GetNotificationsAsync(long clientId, int userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildParameters(805, clientId, userId, null, null, includeStatus: false, status: null);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_EmployeeDashboard]", parameters);
        }

        #endregion

        #region Team Manager Dashboard (SP_TeamManagerDashboard: 900-907)

        public async Task<dynamic?> GetTeamManagerCardsAsync(long clientId, int managerUserId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildTeamManagerParameters(900, clientId, managerUserId, projectId);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetTeamTasksBoardAsync(long clientId, int managerUserId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildTeamManagerParameters(901, clientId, managerUserId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetTeamTasksListAsync(long clientId, int managerUserId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildTeamManagerParameters(902, clientId, managerUserId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetTeamTasksGanttAsync(long clientId, int managerUserId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildTeamManagerParameters(903, clientId, managerUserId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetWeeklyWorkloadHeatmapAsync(long clientId, int managerUserId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildTeamManagerParameters(904, clientId, managerUserId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetTeamAlertsAsync(long clientId, int managerUserId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildTeamManagerParameters(905, clientId, managerUserId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetTeamPendingApprovalsAsync(long clientId, int managerUserId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildTeamManagerParameters(906, clientId, managerUserId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        public async Task<dynamic?> GetTeamProgressAsync(long clientId, int managerUserId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildTeamManagerParameters(907, clientId, managerUserId, projectId);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        #endregion

        #region Project Manager Dashboard (SP_ProjectManagerDashboard: 1000-1005)

        public async Task<dynamic?> GetProjectManagerCardsAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildProjectManagerParameters(1000, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectManagerDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetProjectPortfolioAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildProjectManagerParameters(1001, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectManagerDashboard]", parameters);
        }

        public async Task<dynamic?> GetProjectManagerDetailSummaryAsync(long clientId, int projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildProjectManagerParameters(1002, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectManagerDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetProjectManagerDetailTasksAsync(long clientId, int projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildProjectManagerParameters(1003, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectManagerDashboard]", parameters);
        }

        public async Task<dynamic?> GetProjectManagerDetailTaskStatusSummaryAsync(long clientId, int projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildProjectManagerParameters(1004, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectManagerDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetProjectManagerDetailBudgetChartAsync(long clientId, int projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildProjectManagerParameters(1005, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectManagerDashboard]", parameters);
        }

        #endregion

        #region Finance Dashboard (SP_FinanceDashboard: 1020-1025)

        public async Task<dynamic?> GetFinanceKpiCardsAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildFinanceDashboardParameters(1020, clientId, projectId, trendMonthCount: null);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_FinanceDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetFinanceLabourBudgetVsActualByProjectAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildFinanceDashboardParameters(1021, clientId, projectId, trendMonthCount: null);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_FinanceDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetFinanceEmployeeCostStructureAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildFinanceDashboardParameters(1022, clientId, projectId, trendMonthCount: null);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_FinanceDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetFinanceCostCenterSummaryAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildFinanceDashboardParameters(1023, clientId, projectId, trendMonthCount: null);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_FinanceDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetFinanceEmployeeProfitabilityAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildFinanceDashboardParameters(1024, clientId, projectId, trendMonthCount: null);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_FinanceDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetFinanceMonthlyLabourBudgetVsActualAsync(long clientId, int? projectId, int? trendMonthCount)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildFinanceDashboardParameters(1025, clientId, projectId, trendMonthCount);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_FinanceDashboard]", parameters);
        }

        #endregion

        #region Management Dashboard (SP_ManagementDashboard: 1100-1107)

        public async Task<dynamic?> GetManagementDashboardCardsAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildManagementDashboardParameters(1100, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ManagementDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetManagementProjectPortfolioAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildManagementDashboardParameters(1101, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ManagementDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetManagementEmployeeUtilizationAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildManagementDashboardParameters(1102, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ManagementDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetManagementDepartmentScorecardAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildManagementDashboardParameters(1103, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ManagementDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetManagementRiskAndActionItemsAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildManagementDashboardParameters(1104, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ManagementDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetManagementLabourBudgetStatusAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildManagementDashboardParameters(1105, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ManagementDashboard]", parameters);
        }

        public async Task<dynamic?> GetManagementFinancialSummaryAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildManagementDashboardParameters(1106, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ManagementDashboard]", parameters);
        }

        public async Task<List<dynamic>> GetManagementRevenueByQuarterAsync(long clientId, int? projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildManagementDashboardParameters(1107, clientId, projectId);
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ManagementDashboard]", parameters);
        }

        #endregion

        #region Admin / System Dashboard (SP_AdminSystemDashboard: 900-903, 910-913, 920-923)

        public async Task<dynamic?> GetAdminDashboardCardsAsync(long clientId, CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(900, clientId);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<dynamic?> GetClientSystemSettingsAsync(long clientId, CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(901, clientId);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<dynamic?> InsertClientSystemSettingsAsync(
            long clientId,
            ClientSystemSettingsUpsertRequest request,
            CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            var json = JsonSerializer.Serialize(request, SpJsonOptions);
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(902, clientId, jsonData: json);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<dynamic?> UpdateClientSystemSettingsAsync(
            long clientId,
            ClientSystemSettingsUpsertRequest request,
            CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            var json = JsonSerializer.Serialize(request, SpJsonOptions);
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(903, clientId, jsonData: json);
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<List<RoleMasterRow>> GetRolesAsync(long clientId, int? roleId = null, CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(910, clientId, roleId: roleId);
            return await SqlStoredProcedure.ExecuteQueryListAsync<RoleMasterRow>(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<RoleMutationResult?> CreateRoleAsync(CreateRoleRequest request, long clientId, CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            var json = JsonSerializer.Serialize(request, SpJsonOptions);
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(911, clientId, jsonData: json);
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<RoleMutationResult>(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<RoleMutationResult?> UpdateRoleAsync(int roleId, UpdateRoleRequest request, long clientId, CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            var payload = new Dictionary<string, object?> { ["roleId"] = roleId };
            if (request.RoleName != null)
                payload["roleName"] = request.RoleName;
            if (request.IsActive.HasValue)
                payload["isActive"] = request.IsActive.Value;
            if (request.DetailsJson != null)
                payload["detailsJson"] = request.DetailsJson;

            var json = JsonSerializer.Serialize(payload, SpJsonOptions);
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(912, clientId, jsonData: json, roleId: roleId);
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<RoleMutationResult>(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<RoleMutationResult?> DeleteRoleAsync(int roleId, long clientId, bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(913, clientId, roleId: roleId, isActive: isActive);
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<RoleMutationResult>(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<List<DepartmentMasterRow>> GetDepartmentsAsync(long clientId, CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(920, clientId);
            return await SqlStoredProcedure.ExecuteQueryListAsync<DepartmentMasterRow>(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<DepartmentMutationResult?> CreateDepartmentAsync(
            DepartmentUpsertRequest request,
            long clientId,
            CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            var payload = new Dictionary<string, object?>();
            if (!string.IsNullOrWhiteSpace(request.DepartmentName))
                payload["departmentName"] = request.DepartmentName;
            if (request.DepartmentDetailsJson != null)
                payload["departmentDetailsJson"] = request.DepartmentDetailsJson;
            if (request.IsActive.HasValue)
                payload["isActive"] = request.IsActive.Value;

            var json = JsonSerializer.Serialize(payload, SpJsonOptions);
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(921, clientId, jsonData: json);
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<DepartmentMutationResult>(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<DepartmentMutationResult?> UpdateDepartmentAsync(
            int departmentId,
            DepartmentUpsertRequest request,
            long clientId,
            CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            var payload = new Dictionary<string, object?> { ["departmentId"] = departmentId };
            if (!string.IsNullOrWhiteSpace(request.DepartmentName))
                payload["departmentName"] = request.DepartmentName;
            if (request.DepartmentDetailsJson != null)
                payload["departmentDetailsJson"] = request.DepartmentDetailsJson;
            if (request.IsActive.HasValue)
                payload["isActive"] = request.IsActive.Value;

            var json = JsonSerializer.Serialize(payload, SpJsonOptions);
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(922, clientId, jsonData: json);
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<DepartmentMutationResult>(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        public async Task<DepartmentMutationResult?> DeleteDepartmentAsync(
            int departmentId,
            long clientId,
            bool? isActive = null,
            CancellationToken cancellationToken = default)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId).ConfigureAwait(false);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            var payload = new Dictionary<string, object?> { ["departmentId"] = departmentId };
            var json = JsonSerializer.Serialize(payload, SpJsonOptions);
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = BuildAdminSystemDashboardParameters(923, clientId, jsonData: json, isActive: isActive);
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<DepartmentMutationResult>(
                connection, "[dbo].[SP_AdminSystemDashboard]", parameters, cancellationToken).ConfigureAwait(false);
        }

        #endregion

        #region Private Helpers

        private static SqlParameter[] BuildParameters(
            int flag,
            long clientId,
            int userId,
            int? taskId,
            int? projectId,
            bool includeStatus,
            string? status)
        {
            var parameters = new List<SqlParameter>
            {
                SqlStoredProcedure.InParam("@Flag", flag),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", userId <= 0 ? DBNull.Value : userId),
                SqlStoredProcedure.InParam("@TaskID", taskId.HasValue ? taskId.Value : DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : DBNull.Value)
            };

            if (includeStatus)
            {
                parameters.Add(SqlStoredProcedure.InParam("@Status", string.IsNullOrWhiteSpace(status) ? DBNull.Value : status));
            }

            return parameters.ToArray();
        }

        private static SqlParameter[] BuildTeamManagerParameters(
            int flag,
            long clientId,
            int managerUserId,
            int? projectId,
            int? taskId = null,
            string? jsonData = null)
        {
            return
            [
                SqlStoredProcedure.InParam("@Flag", flag),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ManagerUserID", managerUserId),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : DBNull.Value),
                SqlStoredProcedure.InParam("@TaskID", taskId.HasValue ? taskId.Value : DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", string.IsNullOrEmpty(jsonData) ? DBNull.Value : jsonData)
            ];
        }

        private static SqlParameter[] BuildProjectManagerParameters(
            int flag,
            long clientId,
            int? projectId)
        {
            return
            [
                SqlStoredProcedure.InParam("@Flag", flag),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : DBNull.Value)
            ];
        }

        private static SqlParameter[] BuildFinanceDashboardParameters(
            int flag,
            long clientId,
            int? projectId,
            int? trendMonthCount)
        {
            var months = trendMonthCount is > 0 and <= 24
                ? trendMonthCount.Value
                : 6;

            return
            [
                SqlStoredProcedure.InParam("@Flag", flag),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : DBNull.Value),
                SqlStoredProcedure.InParam("@TrendMonthCount", months)
            ];
        }

        private static SqlParameter[] BuildManagementDashboardParameters(
            int flag,
            long clientId,
            int? projectId)
        {
            return
            [
                SqlStoredProcedure.InParam("@Flag", flag),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : DBNull.Value)
            ];
        }

        private static SqlParameter[] BuildAdminSystemDashboardParameters(
            int flag,
            long clientId,
            string? jsonData = null,
            int? userId = null,
            int? roleId = null,
            bool? isActive = null)
        {
            return
            [
                SqlStoredProcedure.InParam("@Flag", flag),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", jsonData != null ? jsonData : DBNull.Value),
                SqlStoredProcedure.InParam("@UserID", userId.HasValue && userId.Value > 0 ? userId.Value : DBNull.Value),
                SqlStoredProcedure.InParam("@RoleId", roleId.HasValue ? roleId.Value : DBNull.Value),
                SqlStoredProcedure.InParam("@IsActive", isActive.HasValue ? isActive.Value : DBNull.Value)
            ];
        }

        private static bool TryGetStringValue(object row, string key, out string? value)
        {
            value = null;
            if (row is not IDictionary bag)
                return false;

            foreach (DictionaryEntry entry in bag)
            {
                if (!string.Equals(entry.Key?.ToString(), key, StringComparison.OrdinalIgnoreCase))
                    continue;

                value = entry.Value?.ToString();
                return true;
            }

            return false;
        }

        private static bool IsSpNotFoundPayload(object row)
        {
            if (row is not IDictionary id)
                return false;
            var msg = id.Contains("message") ? id["message"] : id.Contains("Message") ? id["Message"] : null;
            return msg != null
                   && msg.ToString()!.Contains("not found", StringComparison.OrdinalIgnoreCase);
        }

        #endregion
    }
}
