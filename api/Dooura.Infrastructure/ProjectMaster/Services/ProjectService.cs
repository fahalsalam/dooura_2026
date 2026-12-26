using System.Data.SqlClient;
using System.Text.Json;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.ProjectMaster.DTOs;
using Dooura.Application.ProjectMaster.Interfaces;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using Newtonsoft.Json.Serialization;
using Dooura.Infrastructure.Common.Data;

namespace Dooura.Infrastructure.ProjectMaster.Services
{
    public class ProjectService : IProjectService
    {
        private static readonly JsonSerializerSettings SpJsonSettings = new()
        {
            ContractResolver = new CamelCasePropertyNamesContractResolver(),
            NullValueHandling = NullValueHandling.Ignore,
            DateFormatString = "yyyy-MM-dd"
        };

        private readonly ITenantService _tenantService;

        public ProjectService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<dynamic?> CreateProjectAsync(CreateProjectRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonConvert.SerializeObject(BuildCreatePayload(request), SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 500),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<List<dynamic>> GetAllProjectsAsync(long clientId, string? searchProjectName = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 501),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@SearchProjectName", searchProjectName)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<dynamic?> DeleteProjectAsync(int projectId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 502),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<dynamic?> UpdateProjectAsync(int projectId, UpdateProjectRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonConvert.SerializeObject(BuildUpdatePayload(request), SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 503),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        // ---- Project Category master (standalone SP_ProjectCategory) --------------

        public async Task<List<dynamic>> GetProjectCategoriesAsync(long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1),
                SqlStoredProcedure.InParam("@ClientID", clientId)
            };
            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectCategory]", parameters);
        }

        public async Task<dynamic?> CreateProjectCategoryAsync(ProjectCategoryUpsertRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            var json = JsonConvert.SerializeObject(new
            {
                categoryName = request.CategoryName,
                categoryDetailsJson = request.CategoryDetailsJson,
                isActive = request.IsActive
            }, SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 2),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectCategory]", parameters);
        }

        public async Task<dynamic?> UpdateProjectCategoryAsync(int categoryId, ProjectCategoryUpsertRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            var json = JsonConvert.SerializeObject(new
            {
                categoryId,
                categoryName = request.CategoryName,
                categoryDetailsJson = request.CategoryDetailsJson,
                isActive = request.IsActive
            }, SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 3),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectCategory]", parameters);
        }

        public async Task<dynamic?> DeleteProjectCategoryAsync(int categoryId, long clientId, bool? isActive)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 4),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@CategoryId", categoryId),
                SqlStoredProcedure.InParam("@IsActive", (object?)isActive ?? DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectCategory]", parameters);
        }

        private static JObject BuildCreatePayload(CreateProjectRequest request)
        {
            var o = new JObject();
            var assigneeIds = ExtractIds(request.AssigneeIds);
            var teamIds = ExtractIds(request.TeamIds);
            var assigneeRaw = request.AssigneeIds != null ? ToJArrayFromObjectList(request.AssigneeIds) : null;
            var teamRaw = request.TeamIds != null ? ToJArrayFromObjectList(request.TeamIds) : null;
            if (request.ProjectName != null)
                o["projectName"] = request.ProjectName;
            if (request.Name != null)
                o["name"] = request.Name;
            if (request.Description != null)
                o["description"] = request.Description;
            if (request.Status != null)
                o["status"] = request.Status;
            if (request.Priority != null)
                o["priority"] = request.Priority;
            if (request.ClientName != null)
                o["clientName"] = request.ClientName;
            if (request.Category != null)
                o["category"] = request.Category;
            if (request.DueDateStart.HasValue)
                o["dueDateStart"] = request.DueDateStart.Value.ToString("yyyy-MM-dd");
            if (request.DueDateEnd.HasValue)
                o["dueDateEnd"] = request.DueDateEnd.Value.ToString("yyyy-MM-dd");
            if (request.EstimatedCost.HasValue)
                o["estimatedCost"] = request.EstimatedCost.Value;
            if (request.EstimatedHours.HasValue)
                o["estimatedHours"] = request.EstimatedHours.Value;

            if (request.Details is JsonElement d0
                && d0.ValueKind == JsonValueKind.Object
                && !string.IsNullOrWhiteSpace(d0.GetRawText())
                && d0.GetRawText() != "{}")
            {
                o["details"] = JToken.Parse(d0.GetRawText());
            }
            else
            {
                var details = new JObject();
                if (request.AssigneeIds != null)
                {
                    details["assigneeIds"] = HasObjectEntries(request.AssigneeIds) && assigneeRaw != null
                        ? assigneeRaw
                        : JToken.FromObject(assigneeIds);
                }
                if (request.TeamIds != null)
                {
                    details["teamIds"] = HasObjectEntries(request.TeamIds) && teamRaw != null
                        ? teamRaw
                        : JToken.FromObject(teamIds);
                }
                if (request.Tags != null)
                    details["tags"] = JToken.FromObject(request.Tags);
                if (request.Modules != null)
                    details["modules"] = ToJArrayFromObjectList(request.Modules);
                if (request.CustomFields != null)
                    details["customFields"] = ToJArrayFromObjectList(request.CustomFields);
                if (request.CustomTabs != null)
                    details["customTabs"] = ToJArrayFromObjectList(request.CustomTabs);

                if (details.HasValues)
                    o["details"] = details;
            }
            if (request.AssigneeIds != null)
                o["assigneeIds"] = JToken.FromObject(assigneeIds);
            if (request.TeamIds != null)
                o["teamIds"] = JToken.FromObject(teamIds);
            if (request.Tags != null)
                o["tags"] = JToken.FromObject(request.Tags);
            if (request.Modules != null)
                o["modules"] = ToJArrayFromObjectList(request.Modules);
            if (request.CustomFields != null)
                o["customFields"] = ToJArrayFromObjectList(request.CustomFields);
            if (request.CustomTabs != null)
                o["customTabs"] = ToJArrayFromObjectList(request.CustomTabs);
            if (request.Columns != null)
                o["columns"] = JToken.Parse(JsonConvert.SerializeObject(request.Columns, SpJsonSettings));

            return o;
        }

        private static JObject BuildUpdatePayload(UpdateProjectRequest request)
        {
            var o = new JObject();
            var assigneeIds = ExtractIds(request.AssigneeIds);
            var teamIds = ExtractIds(request.TeamIds);
            var assigneeRaw = request.AssigneeIds != null ? ToJArrayFromObjectList(request.AssigneeIds) : null;
            var teamRaw = request.TeamIds != null ? ToJArrayFromObjectList(request.TeamIds) : null;
            if (request.ProjectName != null)
                o["projectName"] = request.ProjectName;
            if (request.Name != null)
                o["name"] = request.Name;
            if (request.Description != null)
                o["description"] = request.Description;
            if (request.Status != null)
                o["status"] = request.Status;
            if (request.Priority != null)
                o["priority"] = request.Priority;
            if (request.ClientName != null)
                o["clientName"] = request.ClientName;
            if (request.Category != null)
                o["category"] = request.Category;
            if (request.DueDateStart.HasValue)
                o["dueDateStart"] = request.DueDateStart.Value.ToString("yyyy-MM-dd");
            if (request.DueDateEnd.HasValue)
                o["dueDateEnd"] = request.DueDateEnd.Value.ToString("yyyy-MM-dd");
            if (request.EstimatedCost.HasValue)
                o["estimatedCost"] = request.EstimatedCost.Value;
            if (request.EstimatedHours.HasValue)
                o["estimatedHours"] = request.EstimatedHours.Value;

            if (request.Details is JsonElement d1
                && d1.ValueKind == JsonValueKind.Object
                && !string.IsNullOrWhiteSpace(d1.GetRawText())
                && d1.GetRawText() != "{}")
            {
                o["details"] = JToken.Parse(d1.GetRawText());
            }
            else if (request.AssigneeIds != null || request.TeamIds != null || request.Tags != null
                     || request.Modules != null || request.CustomFields != null || request.CustomTabs != null)
            {
                var details = new JObject();
                if (request.AssigneeIds != null)
                {
                    details["assigneeIds"] = HasObjectEntries(request.AssigneeIds) && assigneeRaw != null
                        ? assigneeRaw
                        : JToken.FromObject(assigneeIds);
                }
                if (request.TeamIds != null)
                {
                    details["teamIds"] = HasObjectEntries(request.TeamIds) && teamRaw != null
                        ? teamRaw
                        : JToken.FromObject(teamIds);
                }
                if (request.Tags != null)
                    details["tags"] = JToken.FromObject(request.Tags);
                if (request.Modules != null)
                    details["modules"] = ToJArrayFromObjectList(request.Modules);
                if (request.CustomFields != null)
                    details["customFields"] = ToJArrayFromObjectList(request.CustomFields);
                if (request.CustomTabs != null)
                    details["customTabs"] = ToJArrayFromObjectList(request.CustomTabs);

                if (details.HasValues)
                    o["details"] = details;
            }
            if (request.AssigneeIds != null)
                o["assigneeIds"] = JToken.FromObject(assigneeIds);
            if (request.TeamIds != null)
                o["teamIds"] = JToken.FromObject(teamIds);
            if (request.Tags != null)
                o["tags"] = JToken.FromObject(request.Tags);
            if (request.Modules != null)
                o["modules"] = ToJArrayFromObjectList(request.Modules);
            if (request.CustomFields != null)
                o["customFields"] = ToJArrayFromObjectList(request.CustomFields);
            if (request.CustomTabs != null)
                o["customTabs"] = ToJArrayFromObjectList(request.CustomTabs);
            if (request.Columns != null)
                o["columns"] = JToken.Parse(JsonConvert.SerializeObject(request.Columns, SpJsonSettings));

            return o;
        }

        public async Task<dynamic?> SetKanbanColumnsOrderAsync(UpdateKanbanColumnsOrderRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonConvert.SerializeObject(
                new { columns = request.Columns },
                SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 504),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", request.ProjectId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<dynamic?> DeleteKanbanColumnAsync(int projectId, string columnId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonConvert.SerializeObject(new { columnId }, SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 505),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<dynamic?> AddKanbanColumnAsync(PostProjectKanbanColumnRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            object payload;
            if (request.Columns is { Count: > 0 })
                payload = new { columns = request.Columns };
            else
                payload = new { columnId = request.ColumnId, order = request.Order, title = request.Title };

            var json = JsonConvert.SerializeObject(payload, SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 506),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", request.ProjectId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<dynamic?> GetProjectKanbanColumnsAsync(int projectId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 507),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<dynamic?> GetProjectDetailsJsonAsync(int projectId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 508),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<dynamic?> UpdateProjectPinAsync(UpdateProjectPinRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonConvert.SerializeObject(new { isPinned = request.IsPinned }, SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 509),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", request.ProjectId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<List<dynamic>> GetProjectTemplatesAsync(long clientId, int? projectTemplateId = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 510),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectTemplateId)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<List<dynamic>> GetActiveProjectTemplatesAsync(long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 514),
                SqlStoredProcedure.InParam("@ClientID", clientId)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<List<dynamic>> GetProjectAssignedUsersAsync(long clientId, int projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 515),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<List<dynamic>> GetProjectDetailsByProjectIdAsync(long clientId, int? projectId = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 516),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId.HasValue ? projectId.Value : DBNull.Value)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<List<dynamic>> GetProjectLogsAsync(long clientId, int projectId)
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
                SqlStoredProcedure.InParam("@ProjectID", projectId)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectActivityLog]", parameters);
        }

        public async Task<List<dynamic>> GetProjectTimeSummaryAsync(long clientId, int projectId)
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
                SqlStoredProcedure.InParam("@ProjectID", projectId)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectTimeSummary]", parameters);
        }

        public async Task<List<dynamic>> GetProjectNotesAsync(long clientId, int projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Action", "list"),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_ProjectNotes]", parameters);
        }

        public async Task<bool> ChangeProjectNoteAsync(string action, long clientId, int projectId, int userId, bool isAdmin, long? noteId = null, string? text = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Action", action),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@UserID", userId),
                SqlStoredProcedure.InParam("@IsAdmin", isAdmin),
                SqlStoredProcedure.InParam("@NoteId", noteId),
                SqlStoredProcedure.InParam("@Text", text)
            };

            var result = await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectNotes]", parameters);
            return Convert.ToInt32(((IDictionary<string, object?>)result!)["changed"]) > 0;
        }

        public async Task<dynamic?> CreateProjectTemplateAsync(CreateProjectTemplateRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var payload = new JObject
            {
                ["projectJson"] = JToken.Parse(request.ProjectJson.GetRawText())
            };
            if (request.IsActive.HasValue)
            {
                payload["isActive"] = request.IsActive.Value;
            }

            var json = JsonConvert.SerializeObject(payload, SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 511),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<dynamic?> UpdateProjectTemplateAsync(int projectTemplateId, UpdateProjectTemplateRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var payload = new JObject();
            if (request.ProjectJson.HasValue)
            {
                payload["projectJson"] = JToken.Parse(request.ProjectJson.Value.GetRawText());
            }
            if (request.IsActive.HasValue)
            {
                payload["isActive"] = request.IsActive.Value;
            }

            var json = JsonConvert.SerializeObject(payload, SpJsonSettings);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 512),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectTemplateId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        public async Task<dynamic?> DeleteProjectTemplateAsync(int projectTemplateId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 513),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ProjectID", projectTemplateId)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_ProjectMaster]", parameters);
        }

        /// <summary>
        /// ASP.NET Core deserializes JSON objects inside <see cref="List{Object}"/> as <see cref="JsonElement"/>.
        /// Newtonsoft's <c>JToken.FromObject</c> on those yields garbage like <c>{"ValueKind":1}</c>.
        /// </summary>
        private static JArray ToJArrayFromObjectList(IReadOnlyList<object> items)
        {
            var arr = new JArray();
            foreach (var item in items)
                arr.Add(ToJTokenCoercingJsonElement(item));
            return arr;
        }

        private static JToken ToJTokenCoercingJsonElement(object? value)
        {
            if (value == null)
                return JValue.CreateNull();
            if (value is JsonElement je)
                return JToken.Parse(je.GetRawText());
            return JToken.FromObject(value);
        }

        private static List<int> ExtractIds(IReadOnlyList<object>? items)
        {
            var ids = new List<int>();
            if (items == null)
                return ids;

            foreach (var item in items)
            {
                switch (item)
                {
                    case null:
                        continue;
                    case int i:
                        ids.Add(i);
                        break;
                    case long l when l is >= int.MinValue and <= int.MaxValue:
                        ids.Add((int)l);
                        break;
                    case string s when int.TryParse(s, out var parsed):
                        ids.Add(parsed);
                        break;
                    case JsonElement je:
                    {
                        if (je.ValueKind == JsonValueKind.Number && je.TryGetInt32(out var idNum))
                        {
                            ids.Add(idNum);
                            break;
                        }

                        if (je.ValueKind == JsonValueKind.String && int.TryParse(je.GetString(), out var idStr))
                        {
                            ids.Add(idStr);
                            break;
                        }

                        if (je.ValueKind == JsonValueKind.Object && je.TryGetProperty("id", out var idProp))
                        {
                            if (idProp.ValueKind == JsonValueKind.Number && idProp.TryGetInt32(out var idObjNum))
                            {
                                ids.Add(idObjNum);
                                break;
                            }

                            if (idProp.ValueKind == JsonValueKind.String &&
                                int.TryParse(idProp.GetString(), out var idObjStr))
                            {
                                ids.Add(idObjStr);
                                break;
                            }
                        }

                        break;
                    }
                }
            }

            return ids;
        }

        private static bool HasObjectEntries(IReadOnlyList<object> items)
        {
            foreach (var item in items)
            {
                if (item is JsonElement je && je.ValueKind == JsonValueKind.Object)
                    return true;
            }

            return false;
        }
    }
}
