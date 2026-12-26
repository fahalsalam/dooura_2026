using Dooura.Application.ProjectMaster.DTOs;

namespace Dooura.Application.ProjectMaster.Interfaces
{
    public interface IProjectService
    {
        Task<dynamic?> CreateProjectAsync(CreateProjectRequest request, long clientId);
        Task<List<dynamic>> GetAllProjectsAsync(long clientId, string? searchProjectName = null);
        Task<dynamic?> DeleteProjectAsync(int projectId, long clientId);
        Task<dynamic?> UpdateProjectAsync(int projectId, UpdateProjectRequest request, long clientId);

        /// <summary>SP_ProjectMaster flag 504.</summary>
        Task<dynamic?> SetKanbanColumnsOrderAsync(UpdateKanbanColumnsOrderRequest request, long clientId);

        /// <summary>SP_ProjectMaster flag 505.</summary>
        Task<dynamic?> DeleteKanbanColumnAsync(int projectId, string columnId, long clientId);

        /// <summary>SP_ProjectMaster flag 506.</summary>
        Task<dynamic?> AddKanbanColumnAsync(PostProjectKanbanColumnRequest request, long clientId);

        /// <summary>SP_ProjectMaster flag 507 — Kanban columns JSON for one project.</summary>
        Task<dynamic?> GetProjectKanbanColumnsAsync(int projectId, long clientId);

        /// <summary>SP_ProjectMaster flag 508 — <c>DetailsJson</c> for one project (requires <c>ProjectID</c>).</summary>
        Task<dynamic?> GetProjectDetailsJsonAsync(int projectId, long clientId);

        /// <summary>SP_ProjectMaster flag 509 — update <c>IsPinned</c> for one project.</summary>
        Task<dynamic?> UpdateProjectPinAsync(UpdateProjectPinRequest request, long clientId);

        /// <summary>SP_ProjectMaster flag 510 — list project templates or one by id.</summary>
        Task<List<dynamic>> GetProjectTemplatesAsync(long clientId, int? projectTemplateId = null);

        /// <summary>SP_ProjectMaster flag 514 — list active project templates only.</summary>
        Task<List<dynamic>> GetActiveProjectTemplatesAsync(long clientId);

        /// <summary>SP_ProjectMaster flag 515 — get assigned users for one project.</summary>
        Task<List<dynamic>> GetProjectAssignedUsersAsync(long clientId, int projectId);

        /// <summary>SP_ProjectMaster flag 516 — get project details by id, or all when id is null.</summary>
        Task<List<dynamic>> GetProjectDetailsByProjectIdAsync(long clientId, int? projectId = null);

        /// <summary>SP_ProjectActivityLog — full activity/audit trail for one project (newest first).</summary>
        Task<List<dynamic>> GetProjectLogsAsync(long clientId, int projectId);

        /// <summary>SP_ProjectTimeSummary — logged-vs-estimated hours per task for one project.</summary>
        Task<List<dynamic>> GetProjectTimeSummaryAsync(long clientId, int projectId);

        /// <summary>SP_ProjectNotes — notes on one project, newest first.</summary>
        Task<List<dynamic>> GetProjectNotesAsync(long clientId, int projectId);

        /// <summary>SP_ProjectNotes — <paramref name="action"/> is add, update or delete. False when nothing was changed: no such note or project, or not the author.</summary>
        Task<bool> ChangeProjectNoteAsync(string action, long clientId, int projectId, int userId, bool isAdmin, long? noteId = null, string? text = null);

        /// <summary>SP_ProjectMaster flag 511 — add project template.</summary>
        Task<dynamic?> CreateProjectTemplateAsync(CreateProjectTemplateRequest request, long clientId);

        /// <summary>SP_ProjectMaster flag 512 — update project template.</summary>
        Task<dynamic?> UpdateProjectTemplateAsync(int projectTemplateId, UpdateProjectTemplateRequest request, long clientId);

        /// <summary>SP_ProjectMaster flag 513 — soft delete project template.</summary>
        Task<dynamic?> DeleteProjectTemplateAsync(int projectTemplateId, long clientId);

        // --- Project Category master (standalone SP_ProjectCategory) ---

        /// <summary>SP_ProjectCategory flag 1 — list all categories for the tenant.</summary>
        Task<List<dynamic>> GetProjectCategoriesAsync(long clientId);

        /// <summary>SP_ProjectCategory flag 2 — add a category; returns the new categoryId.</summary>
        Task<dynamic?> CreateProjectCategoryAsync(ProjectCategoryUpsertRequest request, long clientId);

        /// <summary>SP_ProjectCategory flag 3 — update a category by id.</summary>
        Task<dynamic?> UpdateProjectCategoryAsync(int categoryId, ProjectCategoryUpsertRequest request, long clientId);

        /// <summary>SP_ProjectCategory flag 4 — soft-delete a category by id.</summary>
        Task<dynamic?> DeleteProjectCategoryAsync(int categoryId, long clientId, bool? isActive);
    }
}
