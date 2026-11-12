// The roadmap states each checkpoint and each task twice: in the tree of its summary and in the checkpoint's own
// section. This test fails when the two differ in a status, a name or the order of the tasks.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROADMAP = join(import.meta.dirname, "..", "..", "plan", "ROADMAP.md");
const MARK = "✅|🚧|🟨|⬜|❌|❔";

/** A checkpoint as one of the two places states it: its mark, its name and its tasks, each `<mark> <name>`. */
interface Stated {
  mark: string | undefined;
  name: string;
  tasks: string[];
}

function read(): { tree: Map<string, Stated>; sections: Map<string, Stated> } {
  const tree = new Map<string, Stated>();
  const sections = new Map<string, Stated>();
  let inTree = false;
  let at: Stated | undefined;
  for (const line of readFileSync(ROADMAP, "utf8").split("\n")) {
    if (line === "## Summary") {
      inTree = true;
      continue;
    }
    if (inTree) {
      if (line.startsWith("## ")) inTree = false;
      const item = new RegExp(`^[│ ]*[├└]── (${MARK}) (.+)$`, "u").exec(line);
      if (item === null) {
        if (inTree) continue;
      } else {
        const [, mark, rest = ""] = item;
        const checkpoint = /^(CP[\d.]+): (.+?)(?: — .*)?$/.exec(rest);
        if (checkpoint === null) at?.tasks.push(`${mark} ${rest}`);
        else {
          at = { mark, name: checkpoint[2] ?? "", tasks: [] };
          tree.set(checkpoint[1] ?? "", at);
        }
        continue;
      }
    }
    const heading = /^#{2,3} (CP[\d.]+): (.+)$/.exec(line);
    if (heading !== null) {
      at = { mark: undefined, name: heading[2] ?? "", tasks: [] };
      sections.set(heading[1] ?? "", at);
      continue;
    }
    if (at === undefined || sections.size === 0) continue;
    const status = new RegExp(`^\\*\\*Status:\\*\\* (${MARK})`, "u").exec(line);
    if (status !== null && at.mark === undefined) at.mark = status[1];
    const task = new RegExp(`^- (${MARK}) ([^:]+):`, "u").exec(line);
    if (task !== null) at.tasks.push(`${task[1]} ${task[2]}`);
  }
  return { tree, sections };
}

describe("the roadmap's summary", () => {
  it("states every checkpoint and task as its section does", () => {
    const { tree, sections } = read();
    expect(tree.size).toBeGreaterThan(0);
    expect([...tree.keys()]).toEqual([...sections.keys()]);
    for (const [id, stated] of tree) expect(stated, id).toEqual(sections.get(id));
  });
});
