// An issue is stated in three places: its heading in plan/ISSUES.md, the tree of that file's summary, and the list of
// what a checkpoint of the roadmap delivers (CONTRIBUTING.md, "The documents"). This test fails when two of them give
// an issue different names, and when an issue sits in no checkpoint or a checkpoint delivers an issue that is gone.

import { describe, expect, it } from "vitest";
import { fenced, prose } from "./documents.ts";

/** The issues as their headings name them. */
function headings(): Map<string, string> {
  const out = new Map<string, string>();
  for (const { text } of prose("plan/ISSUES.md")) {
    const m = /^## (I\d+): (.+)$/.exec(text);
    if (m !== null) out.set(m[1] ?? "", m[2] ?? "");
  }
  return out;
}

describe("the issues", () => {
  it("have one name in their heading and in the summary's tree", () => {
    const named = headings();
    expect(named.size).toBeGreaterThan(0);
    const tree = new Map<string, string>();
    for (const { text } of fenced("plan/ISSUES.md")) {
      const m = /^[│ ]*[├└]── (I\d+): (.+)$/.exec(text);
      if (m !== null) tree.set(m[1] ?? "", m[2] ?? "");
    }
    expect([...tree.keys()].sort()).toEqual([...named.keys()].sort());
    for (const [id, name] of named) expect(tree.get(id), id).toBe(name);
  });

  it("each sit in a checkpoint of the roadmap under the same name", () => {
    const named = headings();
    const delivered = new Map<string, string>();
    let inside = false;
    for (const { text } of prose("plan/ROADMAP.md")) {
      if (text.startsWith("**")) inside = text.startsWith("**Delivers:**");
      const m = /^- \[(I\d+): (.+?)\]\(ISSUES\.md#/.exec(text);
      if (inside && m !== null) delivered.set(m[1] ?? "", m[2] ?? "");
    }
    expect([...delivered.keys()].sort()).toEqual([...named.keys()].sort());
    for (const [id, name] of delivered) expect(named.get(id), id).toBe(name);
  });
});
