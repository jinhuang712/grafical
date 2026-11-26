import { describe, expect, it } from "vitest";
import { checkNotes, noteTargets } from "../../../src/operations/checks/notes.ts";
import { e, n, twoRows } from "../../fixtures/build.ts";

const rows = twoRows(
  [n("a", "A", "service", "m")],
  [n("b", "B", "service", "m")],
  [e("a", "b", "call")],
);
const base = {
  ...rows,
  groups: [{ id: "g" }],
  labels: [...(rows.labels ?? []), { on: "g", text: "G" }],
};

describe("checkNotes", () => {
  it("names the nodes, the groups and the edges a note may be about", () => {
    expect(noteTargets(base)).toEqual(["a", "b", "g", "a-b"]);
  });

  it("refuses a note about nothing, and a second note about one object", () => {
    const d = {
      ...base,
      notes: [
        { on: "nope", text: "x" },
        { on: "a-b", text: "1" },
        { on: "a-b", text: "2" },
      ],
    };
    const [unknown, again] = checkNotes(d, 0);
    expect(unknown).toMatchObject({ code: "unknown-node", field: "note note-1.on", found: "nope" });
    expect(again).toEqual({
      code: "duplicate-id",
      index: 0,
      field: "note note-3.on",
      found: "a-b",
      facts: { is: "note" },
    });
  });
});
