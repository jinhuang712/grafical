// A style's attributes set on the object itself, read from and written to a file (DECISIONS.md, "Every attribute of a style may be set on the object itself").

import { describe, expect, it } from "vitest";
import { writeGrafical } from "../../src/objects/io.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";
import { go, replayedFiles } from "../fixtures/apply.ts";
import { BASE } from "./own.shared.ts";

describe("the file", () => {
  const full = go(
    BASE,
    { op: "diagram.set", rowGap: "48", marginTop: "40" },
    { op: "layer.set", ids: ["a"], marginBottom: "8" },
    { op: "node.set", ids: ["x"], fill: "#ffeeee", border: "#cc0000", borderWidth: "2" },
    { op: "node.set", ids: ["x"], style: "blue", like: "w" },
    { op: "group.set", ids: ["g"], fill: "#eeeeff", marginLeft: "16" },
    { op: "edge.set", ids: ["x-y"], color: "#0969da", style: "blue" },
    { op: "label.set", ids: ["x-y"], fill: "#ffffff", borderWidth: "1" },
    { op: "lane.set", ids: ["team"], label: "Team", fill: "#fafafa" },
    { op: "column.set", ids: ["c"], marginLeft: "4" },
  );

  it("writes what an object holds before its like and its style, and reads it back byte for byte", () => {
    const text = writeGrafical(full);
    expect(text).toMatch(
      /<node> x \{[^}]*fill: #ffeeee\n {2}border: #cc0000\n {2}border-width: 2\n {2}like: @w\n {2}style: @blue\n\}/,
    );
    expect(text).toMatch(/<diagram> \{[^}]*margin-top: 40\n {2}row-gap: 48\n\}/);
    expect(text).toMatch(/<edge> x-y \{[^}]*color: #0969da\n {2}style: @blue\n\}/);
    expect(text).toMatch(/<label> x-y-label \{[^}]*fill: #ffffff\n {2}border-width: 1\n\}/);
    const back = readDiagram(text);
    if (Array.isArray(back)) throw new Error(JSON.stringify(back));
    expect(writeGrafical(back)).toBe(text);
  });

  it("refuses an attribute the sort does not hold", () => {
    const text = writeGrafical(full);
    const colored = text.replace("  color: #0969da\n", "  fill: #0969da\n");
    const r = readDiagram(colored);
    expect(Array.isArray(r) && r[0]?.code).toBe("unknown-field");
    const groupLabel = text.replace('  text: "G"\n', '  text: "G"\n  fill: #ffffff\n');
    const g = readDiagram(groupLabel);
    expect(Array.isArray(g) && g[0]?.code).toBe("unknown-field");
    // A style is a look too, and only an edge's label marks one.
    const styled = readDiagram(text.replace('  text: "G"\n', '  text: "G"\n  style: @blue\n'));
    expect(Array.isArray(styled) && styled[0]).toMatchObject({
      code: "unknown-field",
      found: "style",
    });
  });

  it("diff says each as a command, and the commands give the file again", () => {
    expect(replayedFiles(BASE, full)).toEqual([full, full, BASE].map(writeGrafical));
  });
});
