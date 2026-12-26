import { describe, expect, it } from "vitest";
import type { AdminTask } from "@/types/adminTask";
import { fromTask, newTask, toCreateRequest, toUpdateRequest, validateTask, type TaskForm } from "./taskForm";

const filled: TaskForm = {
  ...newTask("7"),
  title: " Review (Q3): drawings ",
  description: "<p>Check them</p>",
  start: "2026-12-01",
  due: "2026-12-05",
  estimatedHours: "2.5",
  assigneeIds: ["4", "9"],
};

describe("validateTask", () => {
  it("accepts a complete task", () => expect(validateTask(filled)).toEqual({}));
  it("names every missing part", () =>
    expect(Object.keys(validateTask({ ...newTask(), start: null })).sort()).toEqual(["description", "due", "estimatedHours", "projectId", "start", "title"]));
  it("asks an old task only for what it had", () => {
    const old = { ...newTask(), title: "Old", start: null, due: "2026-12-05" };
    expect(validateTask({ ...old, priority: "high" }, old)).toEqual({});
    expect(Object.keys(validateTask({ ...old, due: null }, old))).toEqual(["due"]);
    expect(Object.keys(validateTask({ ...old, estimatedHours: "-1" }, old))).toEqual(["estimatedHours"]);
  });
  it("refuses a due date before the start and a description that would be lost", () => {
    const errors = validateTask({ ...filled, due: "2026-11-30", description: "x".repeat(4001) });
    expect(errors.due).toMatch(/before the start/);
    expect(errors.description).toMatch(/1 characters too long/);
  });
  it("checks extra fields", () =>
    expect(validateTask({ ...filled, fields: [{ id: "f", name: "PO", type: "text", required: true, value: "" }] })).toHaveProperty("f"));
});

describe("requests", () => {
  it("keeps the title as typed and the first person as the one responsible", () =>
    expect(toCreateRequest(filled)).toMatchObject({ title: "Review (Q3): drawings", projectId: 7, assigneeId: 4, selectedAssigneeIds: [4, 9], startDate: "2026-12-01", estimatedHours: 2.5 }));
  it("sends only what changed", () => {
    expect(toUpdateRequest(filled, filled, 3)).toEqual({ actorUserId: 3 });
    expect(toUpdateRequest({ ...filled, priority: "high" }, filled, 3)).toEqual({ actorUserId: 3, priority: "high" });
  });
  it("sends an empty list and 0 when nobody is left", () =>
    expect(toUpdateRequest({ ...filled, assigneeIds: [] }, filled, 3)).toEqual({ actorUserId: 3, assigneeId: 0, selectedAssigneeIds: [] }));
});

it("reads a stored task without moving its days or its own list", () => {
  const task = { title: "A", description: "", rawStatus: "site-check", priority: "high", startDate: new Date(2026, 11, 1), dueDate: new Date(2026, 11, 5), estimatedHours: 3, assignee: [{ id: "4" }, { id: 4 }], tags: ["x"], projectId: "0" };
  expect(fromTask(task as unknown as AdminTask, [])).toMatchObject({ status: "site-check", start: "2026-12-01", due: "2026-12-05", estimatedHours: "3", assigneeIds: ["4"], projectId: "", fields: [] });
});
