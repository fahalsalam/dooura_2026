using Dooura.API.Common.Extensions;
using Dooura.API.Common.Security;
using Dooura.Application.Common.Interfaces;
using Dooura.Application.ProjectMaster.DTOs;
using Dooura.Application.ProjectMaster.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Text.Json;

namespace Dooura.API.Controllers
{
    [ApiController]
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/")]
    [Authorize]
    public class ProjectsController : ControllerBase
    {
        private readonly IProjectService _projectService;
        private readonly ITenantService _tenantService;

        public ProjectsController(
            IProjectService projectService,
            ITenantService tenantService)
        {
            _projectService = projectService;
            _tenantService = tenantService;
        }

        /// <summary>SP_ProjectMaster flag 500 — create project.</summary>
        [HttpPost("postProject")]
        public async Task<IActionResult> CreateProject([FromBody] CreateProjectRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token or invalid format." });
                }

                var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
                if (!tenantContext.IsValid)
                {
                    return this.ApiBadRequest("Invalid tenant",
                        new List<string> { $"No valid tenant found for ClientId: {clientId}" });
                }

                var result = await _projectService.CreateProjectAsync(request, clientId);
                return this.ApiCreated((object?)result, "Project created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create project");
            }
        }

        // ---- Project Category master (SP_ProjectCategory) -----------------------

        /// <summary>SP_ProjectCategory flag 1 — list categories for the tenant.</summary>
        [HttpGet("getProjectCategories")]
        public async Task<IActionResult> GetProjectCategories()
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var rows = await _projectService.GetProjectCategoriesAsync(clientId);
                return this.ApiSuccess(rows, "Project categories retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project categories");
            }
        }

        /// <summary>SP_ProjectCategory flag 2 — create a category.</summary>
        [HttpPost("postProjectCategory")]
        public async Task<IActionResult> PostProjectCategory([FromBody] ProjectCategoryUpsertRequest request)
        {
            try
            {
                if (request is null || string.IsNullOrWhiteSpace(request.CategoryName))
                    return this.ApiBadRequest("Validation failed", new List<string> { "categoryName is required." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _projectService.CreateProjectCategoryAsync(request, clientId);
                return this.ApiCreated((object?)result, "Project category created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create project category");
            }
        }

        /// <summary>SP_ProjectCategory flag 3 — update a category by id.</summary>
        [HttpPut("putProjectCategory/{categoryId:int}")]
        public async Task<IActionResult> PutProjectCategory([FromRoute] int categoryId, [FromBody] ProjectCategoryUpsertRequest request)
        {
            try
            {
                if (request is null)
                    return this.ApiBadRequest("Request body is required.", new List<string> { "Body cannot be null." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _projectService.UpdateProjectCategoryAsync(categoryId, request, clientId);
                return this.ApiSuccess((object?)result, "Project category updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update project category");
            }
        }

        /// <summary>SP_ProjectCategory flag 4 — soft-delete a category by id.</summary>
        [HttpDelete("deleteProjectCategory/{categoryId:int}")]
        public async Task<IActionResult> DeleteProjectCategory([FromRoute] int categoryId, [FromQuery] bool? isActive)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var result = await _projectService.DeleteProjectCategoryAsync(categoryId, clientId, isActive);
                return this.ApiSuccess((object?)result, "Project category deleted successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete project category");
            }
        }

        /// <summary>SP_ProjectMaster flag 501 — list projects for tenant (optional <c>searchProjectName</c> filter).</summary>
        [HttpGet("getAllProjects")]
        public async Task<IActionResult> GetAllProjects([FromQuery] string? searchProjectName = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var projects = await _projectService.GetAllProjectsAsync(clientId, searchProjectName);
                // The project budget is for admins and people who can edit it.
                if (!await RolePermissions.UserCanAsync(HttpContext, "projectmanagement", "edit"))
                    RolePermissions.RemoveFields(projects, "estimatedCost");
                return this.ApiSuccess(projects, "Projects retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve projects");
            }
        }

        /// <summary>SP_ProjectMaster flag 503 — update project.</summary>
        [HttpPut("putProject")]
        public async Task<IActionResult> UpdateProject([FromHeader] int projectId, [FromBody] UpdateProjectRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.UpdateProjectAsync(projectId, request, clientId);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString()
                        ?? "Project updated successfully";
                    if (message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                    return ControllerBaseExtensions.ApiSuccess(this, result, message);
                }
                catch
                {
                    return ControllerBaseExtensions.ApiSuccess(this, result, "Project updated successfully");
                }
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update project");
            }
        }

        /// <summary>SP_ProjectMaster flag 502 — soft delete project (sets <c>IsActive</c> to 0).</summary>
        [HttpDelete("deleteProject")]
        public async Task<IActionResult> DeleteProject([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "projectId query parameter is required and must be positive." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.DeleteProjectAsync(projectId, clientId);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString()
                        ?? "Project deleted successfully";
                    if (message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                    return ControllerBaseExtensions.ApiSuccess(this, result, message);
                }
                catch
                {
                    return ControllerBaseExtensions.ApiSuccess(this, result, "Project deleted successfully");
                }
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete project");
            }
        }

        /// <summary>SP_ProjectMaster flag 507 — Kanban column config (<c>kanbanColumnsJson</c>) for one project.</summary>
        [HttpGet("getProjectKanbanColumns")]
        public async Task<IActionResult> GetProjectKanbanColumns([FromQuery] int projectId)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.GetProjectKanbanColumnsAsync(projectId, clientId);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (!string.IsNullOrEmpty(message) && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                }
                catch
                {
                    // Result shape is project row, not { message }
                }

                return ControllerBaseExtensions.ApiSuccess(this, result, "Kanban columns retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve Kanban columns");
            }
        }

        /// <summary>SP_ProjectMaster flag 508 — <c>DetailsJson</c> for one project (<c>projectId</c> required).</summary>
        [HttpGet("getProjectDetailsJson")]
        public async Task<IActionResult> GetProjectDetailsJson([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "projectId query parameter is required and must be positive." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.GetProjectDetailsJsonAsync(projectId, clientId);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString();
                    if (!string.IsNullOrEmpty(message) && message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                }
                catch
                {
                    // Result shape is project row, not { message }
                }

                return ControllerBaseExtensions.ApiSuccess(this, result, "Project details retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project details");
            }
        }

        /// <summary>SP_ProjectMaster flag 509 — update <c>IsPinned</c> for one project.</summary>
        [HttpPut("putProjectPin")]
        public async Task<IActionResult> PutProjectPin([FromBody] UpdateProjectPinRequest request)
        {
            try
            {
                if (request.ProjectId <= 0)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "ProjectId is required and must be positive." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.UpdateProjectPinAsync(request, clientId);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString()
                        ?? "Project pin updated successfully";
                    if (message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }

                    return ControllerBaseExtensions.ApiSuccess(this, result, message);
                }
                catch
                {
                    return ControllerBaseExtensions.ApiSuccess(this, result, "Project pin updated successfully");
                }
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update project pin");
            }
        }

        /// <summary>
        /// SP_ProjectMaster flag 506 — merge one or more Kanban columns into <c>KanbanColumnsJson</c>.
        /// Body: single column (<c>columnId</c>, <c>order</c>, optional <c>title</c>) or <c>columns</c>: [ ... ].
        /// </summary>
        [HttpPost("postProjectKanbanColumn")]
        public async Task<IActionResult> PostProjectKanbanColumn([FromBody] PostProjectKanbanColumnRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.AddKanbanColumnAsync(request, clientId);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString()
                        ?? "Kanban column saved successfully";
                    if (message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }

                    return ControllerBaseExtensions.ApiSuccess(this, result, message);
                }
                catch
                {
                    return ControllerBaseExtensions.ApiSuccess(this, result, "Kanban column saved successfully");
                }
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to save Kanban column");
            }
        }

        /// <summary>SP_ProjectMaster flag 504 — replace Kanban column order for a project.</summary>
        [HttpPut("putProjectKanbanColumnsOrder")]
        public async Task<IActionResult> PutProjectKanbanColumnsOrder([FromBody] UpdateKanbanColumnsOrderRequest request)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.SetKanbanColumnsOrderAsync(request, clientId);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString()
                        ?? "Kanban columns order saved successfully";
                    if (message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                    return ControllerBaseExtensions.ApiSuccess(this, result, message);
                }
                catch
                {
                    return ControllerBaseExtensions.ApiSuccess(this, result, "Kanban columns order saved successfully");
                }
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to save Kanban column order");
            }
        }

        /// <summary>SP_ProjectMaster flag 505 — remove one Kanban column by id; remaining columns re-numbered.</summary>
        [HttpDelete("projectKanbanColumn")]
        public async Task<IActionResult> DeleteProjectKanbanColumn([FromQuery] int projectId, [FromQuery] string columnId)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                if (string.IsNullOrWhiteSpace(columnId))
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "columnId query parameter is required." });
                }

                var result = await _projectService.DeleteKanbanColumnAsync(projectId, columnId, clientId);

                try
                {
                    var message = ((dynamic?)result)?.message?.ToString()
                        ?? ((dynamic?)result)?.Message?.ToString()
                        ?? "Kanban column removed successfully";
                    if (message.Contains("not found", StringComparison.OrdinalIgnoreCase))
                    {
                        return ControllerBaseExtensions.ApiNotFound(this, message);
                    }
                    return ControllerBaseExtensions.ApiSuccess(this, result, message);
                }
                catch
                {
                    return ControllerBaseExtensions.ApiSuccess(this, result, "Kanban column removed successfully");
                }
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to remove Kanban column");
            }
        }

        /// <summary>SP_ProjectMaster flag 510 — list project templates, optionally by <c>projectTemplateId</c>.</summary>
        [HttpGet("getProjectTemplates")]
        public async Task<IActionResult> GetProjectTemplates([FromQuery] int? projectTemplateId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.GetProjectTemplatesAsync(clientId, projectTemplateId);
                return this.ApiSuccess(result, "Project templates retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project templates");
            }
        }

        /// <summary>SP_ProjectMaster flag 514 — list active project templates only.</summary>
        [HttpGet("getActiveProjectTemplates")]
        public async Task<IActionResult> GetActiveProjectTemplates()
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.GetActiveProjectTemplatesAsync(clientId);
                return this.ApiSuccess(result, "Active project templates retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve active project templates");
            }
        }

        /// <summary>SP_ProjectMaster flag 515 — get assigned users list for one project.</summary>
        [HttpGet("getProjectAssignedUsers")]
        public async Task<IActionResult> GetProjectAssignedUsers([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "projectId query parameter is required and must be positive." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.GetProjectAssignedUsersAsync(clientId, projectId);
                return this.ApiSuccess(result, "Project assigned users retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project assigned users");
            }
        }

        /// <summary>SP_ProjectMaster flag 516 — get project details by id, or all when id is null.</summary>
        [HttpGet("getProjectDetailsByProjectId")]
        public async Task<IActionResult> GetProjectDetailsByProjectId([FromQuery] int? projectId = null)
        {
            try
            {
                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.GetProjectDetailsByProjectIdAsync(clientId, projectId);
                if (!await RolePermissions.UserCanAsync(HttpContext, "projectmanagement", "edit"))
                    RolePermissions.RemoveFields(result, "estimatedCost");
                return this.ApiSuccess(result, "Project details retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project details");
            }
        }

        /// <summary>SP_ProjectActivityLog — full activity/audit trail for one project (newest first).</summary>
        [HttpGet("getProjectLogs")]
        public async Task<IActionResult> GetProjectLogs([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "projectId query parameter is required and must be positive." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.GetProjectLogsAsync(clientId, projectId);
                return this.ApiSuccess(result, "Project logs retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project logs");
            }
        }

        /// <summary>SP_ProjectTimeSummary — logged-vs-estimated hours per task for one project.</summary>
        [HttpGet("getProjectTimeSummary")]
        public async Task<IActionResult> GetProjectTimeSummary([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "projectId query parameter is required and must be positive." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.GetProjectTimeSummaryAsync(clientId, projectId);
                return this.ApiSuccess(result, "Project time summary retrieved successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project time summary");
            }
        }

        /// <summary>SP_ProjectNotes — notes on one project, newest first.</summary>
        [HttpGet("getProjectNotes")]
        public async Task<IActionResult> GetProjectNotes([FromQuery] int projectId)
        {
            try
            {
                if (projectId <= 0)
                    return this.ApiBadRequest("Invalid request", new List<string> { "projectId query parameter is required and must be positive." });

                if (!TryGetClientId(out var clientId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId not found in JWT token." });

                var rows = await _projectService.GetProjectNotesAsync(clientId, projectId);
                return this.ApiSuccess(rows, "Project notes retrieved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to retrieve project notes");
            }
        }

        [HttpPost("addProjectNote")]
        public Task<IActionResult> AddProjectNote([FromQuery] int projectId, [FromBody] ProjectNoteRequest request) =>
            ChangeProjectNote("add", projectId, null, request.Text);

        [HttpPut("updateProjectNote")]
        public Task<IActionResult> UpdateProjectNote([FromQuery] int projectId, [FromBody] ProjectNoteRequest request) =>
            ChangeProjectNote("update", projectId, request.NoteId, request.Text);

        [HttpDelete("deleteProjectNote")]
        public Task<IActionResult> DeleteProjectNote([FromQuery] int projectId, [FromQuery] long noteId) =>
            ChangeProjectNote("delete", projectId, noteId, null);

        /// <summary>Notes can be changed by their author and by company admins (the RequireCompanyAdmin rule).</summary>
        private async Task<IActionResult> ChangeProjectNote(string action, int projectId, long? noteId, string? text)
        {
            try
            {
                if (projectId <= 0 || (action != "add" && noteId is null or <= 0))
                    return this.ApiBadRequest("Invalid request", new List<string> { "projectId and noteId must be positive." });

                if (!TryGetClientId(out var clientId) || !int.TryParse(User.FindFirst("UserId")?.Value, out var userId))
                    return this.ApiBadRequest("Invalid token", new List<string> { "ClientId or UserId not found in JWT token." });

                var isAdmin = User.FindFirst("RoleId")?.Value == "1"
                    || string.Equals(User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value, "Admin", StringComparison.OrdinalIgnoreCase);

                var changed = await _projectService.ChangeProjectNoteAsync(action, clientId, projectId, userId, isAdmin, noteId, text?.Trim());
                if (!changed)
                    return ControllerBaseExtensions.ApiNotFound(this, action == "add" ? "Project not found" : "Note not found, or it belongs to someone else");

                return this.ApiSuccess((object?)new { projectId, noteId }, "Project note saved successfully");
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to save project note");
            }
        }

        /// <summary>SP_ProjectMaster flag 511 — add project template.</summary>
        [HttpPost("postProjectTemplate")]
        public async Task<IActionResult> CreateProjectTemplate([FromBody] CreateProjectTemplateRequest request)
        {
            try
            {
                if (request.ProjectJson.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "ProjectJson is required." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.CreateProjectTemplateAsync(request, clientId);
                return this.ApiCreated((object?)result, "Project template created successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to create project template");
            }
        }

        /// <summary>SP_ProjectMaster flag 512 — update project template.</summary>
        [HttpPut("putProjectTemplate")]
        public async Task<IActionResult> UpdateProjectTemplate([FromQuery] int projectTemplateId, [FromBody] UpdateProjectTemplateRequest request)
        {
            try
            {
                if (projectTemplateId <= 0)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "projectTemplateId query parameter is required and must be positive." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.UpdateProjectTemplateAsync(projectTemplateId, request, clientId);
                return this.ApiSuccess((object?)result, "Project template updated successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to update project template");
            }
        }

        /// <summary>SP_ProjectMaster flag 513 — soft delete project template (sets <c>IsActive</c> to 0).</summary>
        [HttpDelete("deleteProjectTemplate")]
        public async Task<IActionResult> DeleteProjectTemplate([FromQuery] int projectTemplateId)
        {
            try
            {
                if (projectTemplateId <= 0)
                {
                    return this.ApiBadRequest("Invalid request",
                        new List<string> { "projectTemplateId query parameter is required and must be positive." });
                }

                if (!TryGetClientId(out var clientId))
                {
                    return this.ApiBadRequest("Invalid token",
                        new List<string> { "ClientId not found in JWT token." });
                }

                var result = await _projectService.DeleteProjectTemplateAsync(projectTemplateId, clientId);
                return this.ApiSuccess((object?)result, "Project template deleted successfully");
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("Invalid tenant"))
            {
                return this.ApiBadRequest("Tenant configuration error", new List<string> { ex.Message });
            }
            catch (Exception ex)
            {
                return this.ApiException(ex, "Failed to delete project template");
            }
        }

        private bool TryGetClientId(out long clientId)
        {
            clientId = 0;
            var claim = User.FindFirst("ClientId")?.Value;
            return !string.IsNullOrEmpty(claim) && long.TryParse(claim, out clientId);
        }

    }
}
