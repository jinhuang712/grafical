// An ID is always written with its name (AGENTS.md, "Rules for the documents"), so that a reader need not look it
// up and a renumbered ID is seen in every mention. This test fails on a checkpoint, a feature or a goal that prose
// names by its ID alone or under a name it does not have. `C4` is left out, since it also names a kind of diagram.

import { describe, expect, it } from "vitest";
import { documents, prose } from "./documents.ts";

/** The name each ID has, read from the heading that defines it. */
function names(): Map<string, string> {
  const out = new Map<string, string>();
  const heading = /^#{1,5} (CP[\d.]+|F[\d.]+|[OMBCTR]\d+): (.+)$/;
  for (const file of documents()) {
    if (!/^(plan\/(ROADMAP|GOALS)\.md|features\/.+\.md)$/.test(file)) continue;
    for (const { text } of prose(file)) {
      const m = heading.exec(text);
      if (m !== null) out.set(m[1] ?? "", m[2] ?? "");
    }
  }
  return out;
}

/** An ID on its own: no part of a path, of an anchor or of a longer word. */
const ID = /(?<![\w#/.-])(CP\d+(?:\.\d+)?|F\d+(?:\.\d+)*|[OMBTR]\d+|C[1-35-9])(?![\w-])(?!\.\d)/g;

describe("the IDs in the documents", () => {
  it("are each written with the name their heading gives", () => {
    const known = names();
    expect(known.size).toBeGreaterThan(100);
    const wrong: string[] = [];
    for (const file of documents()) {
      for (const { n, text } of prose(file)) {
        // A link's target holds a path and an anchor, never a mention.
        const line = text.replace(/\]\([^)]*\)/g, "]");
        for (const m of line.matchAll(ID)) {
          const id = m[1] ?? "";
          const name = known.get(id);
          const rest = line.slice(m.index + id.length);
          if (name === undefined) wrong.push(`${file}:${n}: ${id} is no ID of a heading`);
          else if (!rest.startsWith(`: ${name}`))
            wrong.push(`${file}:${n}: ${id} without ": ${name}"`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});
