using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Dooura.Application.ProjectMaster.DTOs
{
    /// <summary>
    /// SP_ProjectCategory add/update payload — the project "Category" master
    /// (mtbl_ProjectCategoryMaster). CategoryId is 0/ignored on create.
    /// </summary>
    public class ProjectCategoryUpsertRequest
    {
        [JsonPropertyName("categoryId")]
        public int CategoryId { get; set; }

        [Required]
        [JsonPropertyName("categoryName")]
        public string CategoryName { get; set; } = string.Empty;

        [JsonPropertyName("categoryDetailsJson")]
        public string? CategoryDetailsJson { get; set; }

        [JsonPropertyName("isActive")]
        public bool IsActive { get; set; } = true;
    }

    /// <summary>One Kanban column in display order (stored in <c>KanbanColumnsJson</c>).</summary>
    public class KanbanColumnOrderItem
    {
        [JsonPropertyName("columnId")]
        public string ColumnId { get; set; } = string.Empty;

        public int Order { get; set; }

        [JsonPropertyName("title")]
        public string? Title { get; set; }
    }

    /// <summary>
    /// SP_ProjectMaster flag 506 — <c>postProjectKanbanColumn</c>.
    /// Send either a single column (<c>columnId</c>, <c>order</c>, optional <c>title</c>) or a non-empty <c>columns</c> array (same fields per item).
    /// </summary>
    public class PostProjectKanbanColumnRequest : IValidatableObject
    {
        [Required]
        public int ProjectId { get; set; }

        /// <summary>When non-empty, each row is merged like a single 506 call (batch).</summary>
        public List<KanbanColumnOrderItem>? Columns { get; set; }

        [JsonPropertyName("columnId")]
        public string? ColumnId { get; set; }

        [Range(1, int.MaxValue, ErrorMessage = "order must be a positive integer.")]
        public int Order { get; set; }

        [JsonPropertyName("title")]
        public string? Title { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (Columns is { Count: > 0 })
            {
                for (var i = 0; i < Columns.Count; i++)
                {
                    var c = Columns[i];
                    if (string.IsNullOrWhiteSpace(c.ColumnId))
                    {
                        yield return new ValidationResult("columnId is required for each columns entry.",
                            [$"{nameof(Columns)}[{i}].{nameof(KanbanColumnOrderItem.ColumnId)}"]);
                    }

                    if (c.Order < 1)
                    {
                        yield return new ValidationResult("order must be a positive integer for each columns entry.",
                            [$"{nameof(Columns)}[{i}].{nameof(KanbanColumnOrderItem.Order)}"]);
                    }
                }

                yield break;
            }

            if (string.IsNullOrWhiteSpace(ColumnId))
            {
                yield return new ValidationResult(
                    "Either a non-empty columns array or columnId is required.",
                    [nameof(ColumnId)]);
            }

            if (Order < 1)
            {
                yield return new ValidationResult("order must be a positive integer.", [nameof(Order)]);
            }
        }
    }

    /// <summary>SP_ProjectMaster flag 504 — body matches <c>putProjectKanbanColumnsOrder</c>.</summary>
    public class UpdateKanbanColumnsOrderRequest
    {
        [Required]
        public int ProjectId { get; set; }

        [Required]
        public List<KanbanColumnOrderItem> Columns { get; set; } = new();
    }

    /// <summary>SP_ProjectMaster flag 509 — update project pin state.</summary>
    public class UpdateProjectPinRequest
    {
        [Required]
        public int ProjectId { get; set; }

        [Required]
        public bool IsPinned { get; set; }
    }

    /// <summary>Request body for SP_ProjectMaster flag 500 (create).</summary>
    public class CreateProjectRequest
    {
        public string? ProjectName { get; set; }
        public string? Name { get; set; }
        public string? Description { get; set; }
        public string? Status { get; set; }
        public string? Priority { get; set; }
        public string? ClientName { get; set; }
        public string? Category { get; set; }
        public DateTime? DueDateStart { get; set; }
        public DateTime? DueDateEnd { get; set; }
        public decimal? EstimatedCost { get; set; }
        public decimal? EstimatedHours { get; set; }

        public List<object>? AssigneeIds { get; set; }
        public List<object>? TeamIds { get; set; }
        public List<string>? Tags { get; set; }
        public List<object>? Modules { get; set; }
        public List<object>? CustomFields { get; set; }
        public List<object>? CustomTabs { get; set; }

        /// <summary>When set, sent as <c>details</c>; SP uses it in place of top-level detail arrays.</summary>
        public JsonElement? Details { get; set; }

        /// <summary>Optional Kanban order; serialized as <c>columns</c> in SP flag 500.</summary>
        public List<KanbanColumnOrderItem>? Columns { get; set; }
    }

    /// <summary>Partial update for SP_ProjectMaster flag 503. Omitted properties are not sent.</summary>
    public class UpdateProjectRequest
    {
        public string? ProjectName { get; set; }
        public string? Name { get; set; }
        public string? Description { get; set; }
        public string? Status { get; set; }
        public string? Priority { get; set; }
        public string? ClientName { get; set; }
        public string? Category { get; set; }
        public DateTime? DueDateStart { get; set; }
        public DateTime? DueDateEnd { get; set; }
        public decimal? EstimatedCost { get; set; }
        public decimal? EstimatedHours { get; set; }

        public List<object>? AssigneeIds { get; set; }
        public List<object>? TeamIds { get; set; }
        public List<string>? Tags { get; set; }
        public List<object>? Modules { get; set; }
        public List<object>? CustomFields { get; set; }
        public List<object>? CustomTabs { get; set; }

        public JsonElement? Details { get; set; }

        /// <summary>When set, replaces <c>KanbanColumnsJson</c> (SP 503).</summary>
        public List<KanbanColumnOrderItem>? Columns { get; set; }
    }

    /// <summary>Body of addProjectNote (text only) and updateProjectNote. The author comes from the token.</summary>
    public class ProjectNoteRequest
    {
        public long? NoteId { get; set; }

        [Required]
        [StringLength(4000)]
        public string Text { get; set; } = string.Empty;
    }

    /// <summary>Request body for SP_ProjectMaster flag 511 (add project template).</summary>
    public class CreateProjectTemplateRequest
    {
        [Required]
        public JsonElement ProjectJson { get; set; }

        public bool? IsActive { get; set; }
    }

    /// <summary>Request body for SP_ProjectMaster flag 512 (update project template).</summary>
    public class UpdateProjectTemplateRequest
    {
        public JsonElement? ProjectJson { get; set; }

        public bool? IsActive { get; set; }
    }
}
