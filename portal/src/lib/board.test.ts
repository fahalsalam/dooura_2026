import { describe, expect, it } from "vitest";
import { boardLists, isStatusList, listForStatus, moveTargets, newListId } from "./board";

const stock = [
  { id: "to-do", title: "To-do" },
  { id: "in-progress", title: "In-progress" },
  { id: "completed", title: "Completed" },
];
const titles = (lists: Array<{ title: string }>) => lists.map((list) => list.title);

describe("boardLists", () => {
  it("uses the standard lists when the project has none", () => {
    expect(titles(boardLists([], []))).toEqual(["To do", "In progress", "In review", "Rework", "Completed"]);
  });

  it("keeps names the project chose and its own lists", () => {
    const lists = boardLists([{ id: "to-do", title: "Backlog" }, { id: "client-check", title: "Client check" }, ...stock.slice(1)], []);
    expect(titles(lists)).toEqual(["Backlog", "Client check", "In progress", "In review", "Rework", "Completed"]);
  });

  it("adds a list for a status that has tasks but no list, once", () => {
    const lists = boardLists(stock, ["Cancelled", "on-hold", "OnHold", "InProgress"]);
    expect(titles(lists).slice(-3)).toEqual(["Completed", "On hold", "Cancelled"]);
  });

  it("brings back To do when it was deleted but tasks still need it", () => {
    expect(boardLists(stock.slice(1), ["pending"])[0].title).toBe("To do");
  });
});

describe("listForStatus", () => {
  const lists = boardLists([...stock, { id: "client-check", title: "Client check" }], ["on-hold"]);

  it.each([
    ["InProgress", "in-progress"],
    ["In Progress", "in-progress"],
    ["pending", "to-do"],
    ["overdue", "to-do"],
    ["review", "on-review"],
    ["on-hold", "on-hold"],
    ["client-check", "client-check"],
    ["a-deleted-list", "to-do"],
    [undefined, "to-do"],
  ])("puts %s in %s", (raw, expected) => {
    expect(listForStatus(lists, raw)).toBe(expected);
  });
});

it("offers On hold and Cancelled as move targets without repeating them", () => {
  const ids = moveTargets(boardLists(stock, ["on-hold"])).map((list) => list.id);
  expect(ids.filter((id) => id === "on-hold")).toHaveLength(1);
  expect(ids).toContain("cancelled");
});

describe("lists added by a project", () => {
  it("never reuses the id of a list or a status", () => {
    expect(newListId("Client check", [])).toBe("client-check");
    expect(newListId("Client check", ["client-check"])).toBe("client-check-2");
    expect(newListId("On hold", [])).toBe("on-hold-2");
    expect(newListId("ग्राहक", ["list"])).toBe("list-2");
  });

  it("knows which lists stand for a status", () => {
    expect(isStatusList("to-do")).toBe(true);
    expect(isStatusList("client-check")).toBe(false);
  });
});
