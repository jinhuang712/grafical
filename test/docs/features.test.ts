// A feature is stated in three places: the tree of FEATURES.md, the heading and the tree of its own file, and the
// roadmap's lists of what each checkpoint delivers. This test fails when two of them give a feature different names
// or words, and when a feature that is not built has no checkpoint (AGENTS.md, "Rules for the documents").

import { describe, expect, it } from "vitest";
import { documents, fenced, prose } from "./documents.ts";

const MARK = "✅|🚧|🟨|⬜|❌|❔";

interface Feature {
  mark: string | undefined;
  name: string;
  words: string | undefined;
}

/** The features as the tree of FEATURES.md states them. A note in brackets at the end of the words is the index's own. */
function index(): Map<string, Feature> {
  const out = new Map<string, Feature>();
  const item = new RegExp(
    `^[│ ]*[├└]── (?:(${MARK}) )?(F[\\d.]+): (.+?)(?: \\[.+?\\])?(?: — (.*))?$`,
    "u",
  );
  for (const { text } of fenced("FEATURES.md")) {
    const m = item.exec(text);
    if (m === null) continue;
    out.set(m[2] ?? "", { mark: m[1], name: m[3] ?? "", words: m[4]?.replace(/ \(.*\)$/, "") });
  }
  return out;
}

const files = () => documents().filter((file) => file.startsWith("features/"));

describe("the features", () => {
  it("have one name in the index and in the heading of their file", () => {
    const stated = index();
    expect(stated.size).toBeGreaterThan(0);
    const headings = new Map<string, string>();
    for (const file of files()) {
      for (const { text } of prose(file)) {
        const m = /^#{1,5} (F[\d.]+): (.+)$/.exec(text);
        if (m !== null) headings.set(m[1] ?? "", m[2] ?? "");
      }
    }
    expect([...headings.keys()].sort()).toEqual([...stated.keys()].sort());
    for (const [id, f] of stated) expect(headings.get(id), id).toBe(f.name);
  });

  it("have the index's name and words in the tree of their file", () => {
    const stated = index();
    const item = /^(?:[│ ]*[├└]── )?(F[\d.]+): (.+?)(?: — (.*))?$/;
    let seen = 0;
    for (const file of files()) {
      for (const { text } of fenced(file)) {
        const m = item.exec(text);
        if (m === null) continue;
        seen++;
        const f = stated.get(m[1] ?? "");
        expect(f?.name, m[1]).toBe(m[2]);
        if (m[3] !== undefined && f?.words !== undefined) expect(m[3], m[1]).toBe(f.words);
      }
    }
    expect(seen).toBe(stated.size);
  });

  it("have the index's name in the roadmap, and a checkpoint while they are not built", () => {
    const stated = index();
    const delivered = new Set<string>();
    let inside = false;
    for (const { text } of prose("plan/ROADMAP.md")) {
      if (text.startsWith("**")) inside = text.startsWith("**Delivers:**");
      const m = /^- \[(F[\d.]+): (.+?)\]\(/.exec(text);
      if (!inside || m === null) continue;
      delivered.add(m[1] ?? "");
      expect(stated.get(m[1] ?? "")?.name, m[1]).toBe(m[2]);
    }
    // A feature with parts is planned through its parts.
    const leaf = (id: string) => ![...stated.keys()].some((o) => o.startsWith(`${id}.`));
    const unplanned = [...stated]
      .filter(([id, f]) => f.mark !== "✅" && leaf(id) && !delivered.has(id))
      .map(([id, f]) => `${id}: ${f.name}`);
    expect(unplanned).toEqual([]);
  });
});
