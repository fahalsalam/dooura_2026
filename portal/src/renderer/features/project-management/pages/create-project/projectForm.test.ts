import { describe, expect, it } from "vitest";
import type { ProjectDetailsByIdRow } from "@/services/projectService";
import { EMPTY_PROJECT, fromProject, fromTemplate, parseDetails, toProjectRequest, toTemplateLayout, validateProject } from "./projectForm";

const row = (part: Partial<ProjectDetailsByIdRow>) =>
  ({ projectId: 7, projectName: "Site survey", description: "", status: "in-progress", priority: "high", dueDateStart: "2026-03-01T00:00:00", dueDateEnd: "2026-04-15T00:00:00", detailsJson: null, ...part }) as ProjectDetailsByIdRow;

describe("project form", () => {
  it("keeps everything when a project is opened and saved without changes", () => {
    const details = {
      somethingElse: { kept: true },
      assigneeIds: [{ id: 4, name: "Asha" }, 9, "12"],
      teamIds: ["1"],
      tags: ["Audit"],
      modules: [{ id: "m1", title: "Phase 1", submodules: [{ id: "s1", title: "Kick-off" }] }],
      subtasks: [{ id: "c1", title: "Get keys", completed: true }],
      customFields: [{ id: "f1", name: "PO number", type: "text", required: true, value: "PO-9" }],
      customTabs: [{ id: "t1", label: "Safety", fields: [{ id: "f2", name: "Permit", type: "checkbox", value: "true" }] }],
    };
    const request = toProjectRequest(fromProject(row({ status: "on-hold", detailsJson: JSON.stringify(details) }), []), details);
    expect(request).toMatchObject({ status: "on-hold", dueDateStart: "2026-03-01", dueDateEnd: "2026-04-15", assigneeIds: ["4", "9", "12"] });
    expect(request.details).toEqual({ ...details, assigneeIds: [4, 9, 12], teamIds: [1] });
  });

  it("reads values that older projects kept apart, and sections stored as names", () => {
    const form = fromProject(
      row({ detailsJson: JSON.stringify({ customFields: ["Budget code", { id: "a", name: "Floor", type: "number" }], customFieldValues: { "Budget code": "B1", a: "3" }, customTabs: ["Notes"], modules: ["Phase 1"] }) }),
      []
    );
    expect(form.fields.map((field) => [field.name, field.value])).toEqual([["Budget code", "B1"], ["Floor", "3"]]);
    expect(form.sections).toMatchObject([{ label: "Notes", fields: [] }]);
    expect(form.modules).toMatchObject([{ title: "Phase 1", submodules: [] }]);
  });

  it("shows a pending project as planning and survives broken details", () => {
    expect(fromProject(row({ status: "pending", detailsJson: "{" }), []).status).toBe("planning");
    expect(parseDetails("[1]")).toEqual({});
  });

  it("does not take sample dates and tags over from old templates", () => {
    const layout = { formDefaults: { tags: ["Website"], dueDateStart: "2024-01-12", status: "completed" } as object, modules: [], customFields: [], customTabs: [], subtasks: [] };
    expect(fromTemplate(layout)).toMatchObject({ tags: [], start: null, due: null, status: "completed" });
  });

  it("saves a template without values", () => {
    const layout = toTemplateLayout({ ...EMPTY_PROJECT, fields: [{ id: "f", name: "PO", type: "text", value: "x" }], checklist: [{ id: "c", title: " Keys ", completed: true }] });
    expect(layout.customFields).toEqual([{ id: "f", name: "PO", type: "text" }]);
    expect(layout.subtasks).toEqual([{ id: "c", title: "Keys", completed: false }]);
  });

  it("says what is wrong", () => {
    const stored = { ...EMPTY_PROJECT, name: "A", start: "2026-01-01", due: "2026-02-01" };
    expect(Object.keys(validateProject(EMPTY_PROJECT))).toEqual(["name"]);
    expect(validateProject({ ...stored, due: null }, stored)).toHaveProperty("due");
    expect(validateProject({ ...stored, due: "2025-12-31" })).toHaveProperty("due");
    expect(validateProject({ ...stored, estimatedHours: "-1", description: "x".repeat(4001) })).toMatchObject({ estimatedHours: expect.any(String), description: expect.stringContaining("1 characters") });
    expect(validateProject({ ...stored, fields: [{ id: "f", name: "PO", type: "text", required: true, value: " " }] })).toHaveProperty("f");
  });
});
