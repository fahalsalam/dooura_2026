import { describe, expect, it } from "vitest";

import { openTaskIdFromPath } from "@/lib/taskRoutes";

/**
 * This decides whether the floating timer (and the header chip) hide themselves
 * because you are already looking at the task they point to. The previous
 * implementation only recognised /app/task-management/:id, so on every other
 * task-detail route the widget stayed up and showed a second copy of the same
 * running clock.
 */
describe("openTaskIdFromPath", () => {
  it.each([
    ["/app/tasks/123", "123"],
    ["/app/tasks/project/4/123", "123"],
    ["/app/task-management/123", "123"],
    ["/app/task-management/project/4/123", "123"],
    ["/app/tasks/TASK-42", "TASK-42"],
  ])("recognises the task detail route %s", (path, expected) => {
    expect(openTaskIdFromPath(path)).toBe(expected);
  });

  it("ignores a trailing slash", () => {
    expect(openTaskIdFromPath("/app/tasks/123/")).toBe("123");
    expect(openTaskIdFromPath("/app/task-management/project/4/123/")).toBe("123");
  });

  it.each([
    ["/app/tasks", "the task list"],
    ["/app/tasks/project", "the project list, not a task"],
    ["/app/task-management/project", "the project list, not a task"],
    ["/app/dashboard", "an unrelated page"],
    ["/app/admin", "an unrelated page"],
    ["/app/tasks/project/4", "a project board"],
    ["/login", "outside the app shell"],
    ["/", "root"],
  ])("returns null for %s (%s)", (path) => {
    expect(openTaskIdFromPath(path)).toBeNull();
  });

  it("does not match deeper nested routes", () => {
    // e.g. a sub-tab under a task should not be mistaken for a task id
    expect(openTaskIdFromPath("/app/tasks/123/comments")).toBeNull();
  });
});
