import { describe, it, expect } from "vitest";
import type { ApiProject } from "@/services/projectService";
import { mapApiProject } from "./utils";

/**
 * Builds an ApiProject like the one `GET /getAllProjects` / `getProjectDetailsByProjectId`
 * returns. `projectAId` is the surrogate identity PK; `projectId` is the business id
 * that every project endpoint (details / board / delete / assigned-users) is keyed by.
 */
function makeApiProject(overrides: Partial<ApiProject> = {}): ApiProject {
  const base = {
    projectAId: 10,
    projectId: 1,
    clientId: 1001,
    projectName: "LAUNDRY CLEANING APPLICATION",
    description: "LAUNDRY CLEANING APPLICATION FOR A DEMO CLIENT",
    status: "in-progress",
    priority: "low",
    clientName: "SCANNTEK IT SOLUTIONS",
    category: "Mobile APP",
    dueDateStart: null,
    dueDateEnd: null,
    estimatedCost: 1000,
    estimatedHours: 70,
    progress: 0,
    detailsJson: "{}",
    kanbanColumnsJson: "[]",
    createdAt: "2026-07-12T07:09:49.050Z",
    updatedAt: "2026-07-12T07:14:21.550Z",
    isPinned: false,
  };
  return { ...base, ...overrides } as unknown as ApiProject;
}

describe("mapApiProject – project id mapping", () => {
  it("uses the business projectId as the row id, NOT the surrogate projectAId", () => {
    // Regression for: create succeeds, but clicking the new project's row shows
    // "Project not found". After a data reset the surrogate (projectAId=10) and the
    // business id (projectId=1) diverge; navigation/detail/board/delete all query by
    // projectId, so the row id must be projectId — otherwise the app opens a project
    // that doesn't exist and 404s.
    const summary = mapApiProject(makeApiProject({ projectId: 1, projectAId: 10 }));

    expect(summary.id).toBe("1"); // projectId
    expect(summary.id).not.toBe("10"); // would be projectAId (the bug)
  });

  it("stays correct when projectId and projectAId happen to be equal", () => {
    const summary = mapApiProject(makeApiProject({ projectId: 7, projectAId: 7 }));
    expect(summary.id).toBe("7");
  });

  it("keeps the id as a string that round-trips back to the numeric projectId", () => {
    const summary = mapApiProject(makeApiProject({ projectId: 42, projectAId: 99 }));
    expect(summary.id).toBe("42");
    expect(Number(summary.id)).toBe(42);
  });
});
