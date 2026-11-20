import { describe, expect, it } from "vitest";
import type { Group } from "../../../src/objects/group.ts";
import { checkGroups } from "../../../src/operations/checks/groups.ts";
import { n, twoRows } from "../../fixtures/build.ts";

const grouped = (groups: Group[], group?: string) => ({
  ...twoRows([n("a", "A", "service", "m", group === undefined ? {} : { group })], [], []),
  groups,
});
const codes = (groups: Group[], group?: string) =>
  checkGroups(grouped(groups, group), 0).map((x) => [x.code, x.field, x.found]);

describe("checkGroups", () => {
  it("takes groups three deep", () => {
    const deep = [
      { id: "g1", label: "1" },
      { id: "g2", label: "2", in: "g1" },
      { id: "g3", label: "3", in: "g2" },
    ];
    expect(codes(deep, "g3")).toEqual([]);
  });

  it("refuses a node or a group in a group that is not there", () => {
    expect(codes([{ id: "g", label: "G", in: "nope" }], "nada")).toEqual([
      ["unknown-group", "layers[0].nodes[0].group", "nada"],
      ["unknown-group", "groups[0].in", "nope"],
    ]);
  });

  it("refuses a group inside itself, and groups four deep", () => {
    const circle = [
      { id: "g1", label: "1", in: "g2" },
      { id: "g2", label: "2", in: "g1" },
    ];
    expect(codes(circle).map(([code]) => code)).toEqual(["group-cycle", "group-cycle"]);
    const deep = [
      { id: "g1", label: "1" },
      { id: "g2", label: "2", in: "g1" },
      { id: "g3", label: "3", in: "g2" },
      { id: "g4", label: "4", in: "g3" },
    ];
    expect(checkGroups(grouped(deep), 0)).toEqual([
      {
        code: "group-too-deep",
        index: 0,
        field: "groups[3].in",
        found: "g3",
        facts: { count: 4, max: 3, chain: ["g4", "g3", "g2", "g1"] },
      },
    ]);
  });
});
