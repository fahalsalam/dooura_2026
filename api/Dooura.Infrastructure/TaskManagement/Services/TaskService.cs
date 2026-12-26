using System.Collections;
using System.Data.SqlClient;
using System.Dynamic;
using System.Text.Json;
using System.Text.Json.Serialization;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.TaskManagement.DTOs;
using Dooura.Application.TaskManagement.Interfaces;
using Dooura.Infrastructure.Common.Data;

namespace Dooura.Infrastructure.TaskManagement.Services
{
    public class TaskService : ITaskService
    {
        private static readonly JsonSerializerOptions SpJsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
        };

        private readonly ITenantService _tenantService;

        public TaskService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<dynamic?> CreateTaskAsync(CreateTaskRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonSerializer.Serialize(request, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 600),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", request.ProjectId),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TaskManagement]", parameters);
        }

        public async Task<dynamic?> UpdateTaskAsync(int taskId, UpdateTaskRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonSerializer.Serialize(request, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 601),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", taskId),
                SqlStoredProcedure.InParam("@ProjectID", DBNull.Value),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TaskManagement]", parameters);
        }

        public async Task<List<dynamic>> GetTasksByProjectAsync(long clientId, int projectId, string? tag = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var trimmedTag = string.IsNullOrWhiteSpace(tag) ? null : tag.Trim();
            object jsonData = trimmedTag is null
                ? DBNull.Value
                : JsonSerializer.Serialize(new { tag = trimmedTag }, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 602),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", jsonData)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TaskManagement]", parameters);
        }

        public async Task<List<dynamic>> GetAssignedTasksAsync(long clientId, int userId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 603),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", DBNull.Value),
                SqlStoredProcedure.InParam("@UserID", userId),
                SqlStoredProcedure.InParam("@JsonData", DBNull.Value)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TaskManagement]", parameters);
        }

        public async Task<dynamic?> UpdateTaskStatusByAssigneeAsync(int taskId, int employeeUserId, UpdateTaskStatusByAssigneeRequest request, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonSerializer.Serialize(request, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 604),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", taskId),
                SqlStoredProcedure.InParam("@ProjectID", DBNull.Value),
                SqlStoredProcedure.InParam("@UserID", employeeUserId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TaskManagement]", parameters);
        }

        public async Task<dynamic?> DeleteTaskAsync(int taskId, long clientId)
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
                SqlStoredProcedure.InParam("@TaskID", taskId)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_DeleteTask]", parameters);
        }

        public async Task<dynamic?> GetTaskByIdAsync(int taskId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 605),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", taskId),
                SqlStoredProcedure.InParam("@ProjectID", DBNull.Value),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", DBNull.Value)
            };

            await connection.OpenAsync();
            await using var cmd = SqlStoredProcedure.CreateCommand(connection, "[dbo].[SP_TaskManagement]", parameters);
            await using var reader = await cmd.ExecuteReaderAsync();

            var taskDict = await SqlStoredProcedure.ReadFirstRowAsDictionaryAsync(reader);
            if (taskDict == null)
                return null;

            if (IsSpNotFoundPayload(SqlStoredProcedure.ToExpando(taskDict)))
                return SqlStoredProcedure.ToExpando(taskDict);

            await reader.NextResultAsync();
            var history = await SqlStoredProcedure.ReadAllRowsAsDictionaryAsync(reader);
            await reader.NextResultAsync();
            var comments = await SqlStoredProcedure.ReadAllRowsAsDictionaryAsync(reader);
            await reader.NextResultAsync();
            var timerEntries = await SqlStoredProcedure.ReadAllRowsAsDictionaryAsync(reader);

            dynamic result = new ExpandoObject();
            var bag = (IDictionary<string, object?>)result;
            bag["task"] = SqlStoredProcedure.ToExpando(taskDict);
            bag["history"] = history.Select(SqlStoredProcedure.ToExpando).ToList();
            bag["comments"] = comments.Select(SqlStoredProcedure.ToExpando).ToList();
            bag["timerEntries"] = timerEntries.Select(SqlStoredProcedure.ToExpando).ToList();
            return result;
        }

        public async Task<List<dynamic>> GetInProgressTasksByProjectAsync(long clientId, int projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 606),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", DBNull.Value)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TaskManagement]", parameters);
        }

        public async Task<dynamic?> CreateTaskCommentAsync(CreateTaskCommentRequest request, long clientId, int authorUserId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonSerializer.Serialize(new
            {
                contentHtml = request.ContentHtml,
                contentText = request.ContentText,
                mentions = request.Mentions,
                attachments = request.Attachments
            }, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 700),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", request.TaskId),
                SqlStoredProcedure.InParam("@ProjectID", request.ProjectId),
                SqlStoredProcedure.InParam("@UserID", authorUserId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TaskComments]", parameters);
        }

        public async Task<dynamic?> GetTaskCommentsAsync(int taskId, long clientId, int? projectId = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 701),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", taskId),
                SqlStoredProcedure.InParam("@ProjectID", projectId ?? (object)DBNull.Value),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", DBNull.Value)
            };

            var rows = await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TaskComments]", parameters);

            if (rows.Count == 1 && IsSpNotFoundPayload(rows[0]))
                return rows[0];

            return rows;
        }

        public async Task<dynamic?> CreateTaskMeetingAsync(CreateTaskMeetingRequest request, long clientId, int organizerUserId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var primaryTaskId = request.TaskIds?
                .Where(id => id > 0)
                .Distinct()
                .FirstOrDefault();

            var json = JsonSerializer.Serialize(new
            {
                title = request.Title,
                meetingDate = request.MeetingDate.Date.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture),
                meetingTime = request.MeetingTime,
                meetingUrl = request.MeetingUrl,
                notes = request.Notes,
                taskIds = request.TaskIds
            }, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 710),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", primaryTaskId.HasValue && primaryTaskId.Value > 0 ? primaryTaskId.Value : DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", request.ProjectId ?? (object)DBNull.Value),
                SqlStoredProcedure.InParam("@MeetingID", DBNull.Value),
                SqlStoredProcedure.InParam("@UserID", organizerUserId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TaskMeetings]", parameters);
        }

        public async Task<dynamic?> UpdateTaskMeetingAsync(long meetingId, UpdateTaskMeetingRequest request, long clientId, int actorUserId, int projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonSerializer.Serialize(new
            {
                title = request.Title,
                taskIds = request.TaskIds,
                meetingDate = request.MeetingDate.HasValue
                    ? request.MeetingDate.Value.Date.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture)
                    : null,
                meetingTime = request.MeetingTime,
                meetingUrl = request.MeetingUrl,
                notes = request.Notes
            }, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 711),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@MeetingID", meetingId),
                SqlStoredProcedure.InParam("@UserID", actorUserId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TaskMeetings]", parameters);
        }

        public async Task<dynamic?> GetTaskMeetingsAsync(long clientId, int? projectId = null, int? taskId = null, List<int>? taskIds = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var validTaskIds = taskIds?
                .Where(id => id > 0)
                .Distinct()
                .ToList();

            object jsonData = DBNull.Value;
            if (validTaskIds is { Count: > 0 })
            {
                jsonData = JsonSerializer.Serialize(new { taskIds = validTaskIds }, SpJsonOptions);
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 712),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", taskId.HasValue ? taskId.Value : DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId ?? (object)DBNull.Value),
                SqlStoredProcedure.InParam("@MeetingID", DBNull.Value),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", jsonData)
            };

            var rows = await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TaskMeetings]", parameters);

            if (rows.Count == 1 && IsSpNotFoundPayload(rows[0]))
                return rows[0];

            return rows;
        }

        public async Task<dynamic?> DeleteTaskMeetingAsync(long meetingId, long clientId, int actorUserId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 713),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", DBNull.Value),
                SqlStoredProcedure.InParam("@MeetingID", meetingId),
                SqlStoredProcedure.InParam("@UserID", actorUserId),
                SqlStoredProcedure.InParam("@JsonData", DBNull.Value)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TaskMeetings]", parameters);
        }

        public async Task<dynamic?> PostTaskTimerActionAsync(PostTaskTimerActionRequest request, long clientId, int actorUserId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonSerializer.Serialize(new
            {
                action = request.Action.Trim().ToLowerInvariant(),
                note = request.Note,
                occurredAt = request.OccurredAt,
                startTime = request.StartTime,
                endTime = request.EndTime,
                subtaskId = string.IsNullOrWhiteSpace(request.SubtaskId) ? null : request.SubtaskId
            }, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 720),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", request.TaskId),
                SqlStoredProcedure.InParam("@ProjectID", request.ProjectId),
                SqlStoredProcedure.InParam("@UserID", actorUserId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TaskTimerLog]", parameters);
        }

        public async Task<dynamic?> SetSubtaskCompletedAsync(SetSubtaskCompletedRequest request, long clientId, int actorUserId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonSerializer.Serialize(new
            {
                subtaskId = request.SubtaskId,
                completed = request.Completed,
                occurredAt = DateTime.UtcNow.ToString("o")
            }, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 730),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", request.TaskId),
                SqlStoredProcedure.InParam("@ProjectID", request.ProjectId),
                SqlStoredProcedure.InParam("@UserID", actorUserId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TaskSubtask]", parameters);
        }

        public async Task<List<dynamic>> GetTaskTimerLogAsync(int taskId, int projectId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 721),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", taskId),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", DBNull.Value)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TaskTimerLog]", parameters);
        }

        public async Task<dynamic?> GetProjectOverviewAsync(int projectId, long clientId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 607),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", DBNull.Value)
            };

            await connection.OpenAsync();
            await using var cmd = SqlStoredProcedure.CreateCommand(connection, "[dbo].[SP_TaskManagement]", parameters);
            await using var reader = await cmd.ExecuteReaderAsync();

            var summaryDict = await SqlStoredProcedure.ReadFirstRowAsDictionaryAsync(reader);
            dynamic result = new ExpandoObject();
            var bag = (IDictionary<string, object?>)result;
            bag["summary"] = summaryDict != null ? SqlStoredProcedure.ToExpando(summaryDict) : new ExpandoObject();

            if (await reader.NextResultAsync())
            {
                var scheduledTasks = await SqlStoredProcedure.ReadAllRowsAsDictionaryAsync(reader);
                bag["scheduledTasks"] = scheduledTasks.Select(SqlStoredProcedure.ToExpando).ToList();
            }
            else
            {
                bag["scheduledTasks"] = new List<dynamic>();
            }

            return result;
        }

        public async Task<List<dynamic>> GetProjectTaskTagsAsync(long clientId, int projectId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 608),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", DBNull.Value)
            };

            return await SqlStoredProcedure.ExecuteQueryListDynamicAsync(connection, "[dbo].[SP_TaskManagement]", parameters);
        }

        public async Task<dynamic?> GetTaskPerformanceChartAsync(long clientId, int? projectId = null, int? year = null, int? month = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            object jsonData = JsonSerializer.Serialize(new
            {
                projectId,
                year,
                month
            }, SpJsonOptions);

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 609),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@TaskID", DBNull.Value),
                SqlStoredProcedure.InParam("@ProjectID", projectId ?? (object)DBNull.Value),
                SqlStoredProcedure.InParam("@UserID", DBNull.Value),
                SqlStoredProcedure.InParam("@JsonData", jsonData)
            };

            await connection.OpenAsync();
            await using var cmd = SqlStoredProcedure.CreateCommand(connection, "[dbo].[SP_TaskManagement]", parameters);
            await using var reader = await cmd.ExecuteReaderAsync();

            var weekRows = await SqlStoredProcedure.ReadAllRowsAsDictionaryAsync(reader);

            var monthRows = new List<Dictionary<string, object?>>();
            if (await reader.NextResultAsync())
                monthRows = await SqlStoredProcedure.ReadAllRowsAsDictionaryAsync(reader);

            var yearRows = new List<Dictionary<string, object?>>();
            if (await reader.NextResultAsync())
                yearRows = await SqlStoredProcedure.ReadAllRowsAsDictionaryAsync(reader);

            dynamic result = new ExpandoObject();
            var bag = (IDictionary<string, object?>)result;
            bag["week"] = weekRows.Select(SqlStoredProcedure.ToExpando).ToList();
            bag["month"] = monthRows.Select(SqlStoredProcedure.ToExpando).ToList();
            bag["year"] = yearRows.Select(SqlStoredProcedure.ToExpando).ToList();
            return result;
        }

        public async Task<dynamic?> ApproveTaskReviewAsync(int taskId, int projectId, long clientId, int managerUserId)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 908),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ManagerUserID", managerUserId),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@TaskID", taskId),
                SqlStoredProcedure.InParam("@JsonData", DBNull.Value)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        public async Task<dynamic?> RejectTaskReviewAsync(int taskId, int projectId, long clientId, int managerUserId, string commentText)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid)
            {
                throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            }

            var json = JsonSerializer.Serialize(new { commentText }, SpJsonOptions);
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 909),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@ManagerUserID", managerUserId),
                SqlStoredProcedure.InParam("@ProjectID", projectId),
                SqlStoredProcedure.InParam("@TaskID", taskId),
                SqlStoredProcedure.InParam("@JsonData", json)
            };

            return await SqlStoredProcedure.ExecuteQuerySingleDynamicAsync(connection, "[dbo].[SP_TeamManagerDashboard]", parameters);
        }

        private static bool IsSpNotFoundPayload(object row)
        {
            if (row is not IDictionary id)
                return false;
            var msg = id.Contains("message") ? id["message"] : id.Contains("Message") ? id["Message"] : null;
            return msg != null
                   && msg.ToString()!.Contains("not found", StringComparison.OrdinalIgnoreCase);
        }
    }
}
