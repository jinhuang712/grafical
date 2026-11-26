// The .grafical file holds the same facts as the YAML (specs/grafical-file.md).

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/index.ts";
import { parseGrafical, writeDiagram, writeGrafical } from "../../src/objects/io.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { row } from "../fixtures/build.ts";
import { generate } from "../fuzz/gen.ts";

const FIXTURES = join(import.meta.dirname, "..", "fixtures");
const saved = readdirSync(FIXTURES).filter((f) => f.endsWith(".grafical"));

function roundTrip(d: Diagram) {
  const text = writeGrafical(d);
  const back = readDiagram(text);
  expect(Array.isArray(back), text.slice(0, 200)).toBe(false);
  expect(writeDiagram(back as Diagram)).toBe(writeDiagram(d));
  expect(writeGrafical(back as Diagram)).toBe(text);
}

describe("the .grafical file", () => {
  it("holds every fixture with nothing lost", () => {
    for (const f of saved)
      roundTrip(readDiagram(readFileSync(join(FIXTURES, f), "utf8")) as Diagram);
  });

  it("holds random diagrams with nothing lost", async () => {
    const m = await createMeasurer();
    for (let seed = 1; seed <= 200; seed++) roundTrip(generate(seed, m).diagram);
    // About 18 s on the development machine and 76 s on the Ubuntu runner.
  }, 240_000);

  it("takes any text", () => {
    const d = readDiagram(readFileSync(join(FIXTURES, saved[0] as string), "utf8")) as Diagram;
    d.title = 'a: "b" \n 中文 🚀 { } <node>';
    roundTrip(d);
  });

  it("refuses an order that leaves out a member or names a stranger", () => {
    const head = '<diagram> {\n  format: 1\n  title: "T"\n}\n\n<layer> a {\n}\n\n';
    const order = (items: string) =>
      `<order> layers {\n  of: @diagram\n  items:\n    @a\n}\n\n<order> a-order {\n  of: @a\n  items:\n${items}}\n\n`;
    const node = (id: string, layer: string) =>
      `<node> ${id} {\n  type: @service\n  text: "X"\n  layer: @${layer}\n}\n\n`;
    expect(Array.isArray(parseGrafical(head + order("    @x\n") + node("x", "a")))).toBe(false);
    expect(
      Array.isArray(parseGrafical(head + order("    @x\n") + node("x", "a") + node("y", "a"))),
    ).toBe(true);
    expect(Array.isArray(parseGrafical(head + order("    @x\n    @y\n") + node("x", "a")))).toBe(
      true,
    );
  });

  it("refuses an order of the layers that leaves out a layer, names one twice or names none", () => {
    const head =
      '<diagram> {\n  format: 1\n  title: "T"\n}\n\n<layer> a {\n}\n\n<layer> b {\n}\n\n';
    const layers = (items: string) => `<order> layers {\n  of: @diagram\n  items:\n${items}}\n`;
    expect(Array.isArray(parseGrafical(head + layers("    @a\n    @b\n")))).toBe(false);
    expect(parseGrafical(head + layers("    @a\n"))).toMatchObject([
      { code: "bad-line", found: "<layer> b {", facts: { line: 9 } },
    ]);
    for (const items of ["    @a\n    @b\n    @a\n", "    @a\n    @b\n    @c\n"]) {
      expect(parseGrafical(head + layers(items))).toMatchObject([
        { code: "bad-line", facts: { line: 1 } },
      ]);
    }
  });

  it("reads a label as an object of its own, and refuses one on a node or a mark", () => {
    const head =
      '<diagram> {\n  format: 1\n  title: "T"\n}\n\n<layer> a {\n}\n\n' +
      "<order> layers {\n  of: @diagram\n  axis: down\n  items:\n    @a\n}\n\n" +
      "<order> a-order {\n  of: @a\n  axis: across\n  items:\n    @n\n}\n\n" +
      '<node> n {\n  text: "N"\n  layer: @a\n}\n\n';
    const label = (on: string) => `<label> ${on}-label {\n  on: @${on}\n  text: "Words"\n}\n`;
    expect(parseGrafical(head + label("a"))).toMatchObject({
      layers: [{ id: "a" }],
      labels: [{ on: "a", text: "Words" }],
    });
    const back = readDiagram(head + label("a"));
    expect(Array.isArray(back) ? undefined : back.labels).toEqual([{ on: "a", text: "Words" }]);
    expect(parseGrafical(head + label("n"))).toEqual([
      {
        code: "bad-value",
        index: 0,
        field: "label n-label.on",
        found: "n",
        facts: { allowed: ["an edge or a region"], line: 29 },
      },
    ]);
    const mark = '\n<mark> n-left {\n  on: @n\n  slot: left\n  text: "A"\n}\n';
    expect(parseGrafical(head + label("n-left") + mark)).toMatchObject([
      { code: "bad-value", field: "label n-left-label.on", found: "n-left" },
    ]);
  });

  it("reads a mark as an object of its own, on a node and in a slot, and refuses one on anything else", () => {
    const head =
      '<diagram> {\n  format: 1\n  title: "T"\n}\n\n<layer> a {\n}\n\n' +
      "<order> layers {\n  of: @diagram\n  axis: down\n  items:\n    @a\n}\n\n" +
      "<order> a-order {\n  of: @a\n  axis: across\n  items:\n    @n\n}\n\n" +
      '<node> n {\n  text: "N"\n  layer: @a\n}\n\n';
    const mark = (on: string) => `<mark> m {\n  on: @${on}\n  slot: left\n  text: "A"\n}\n`;
    const back = readDiagram(head + mark("n"));
    expect(Array.isArray(back) ? undefined : back.marks).toEqual([
      { on: "n", slot: "left", text: "A" },
    ]);
    for (const on of ["a", "m"]) {
      expect(parseGrafical(head + mark(on))).toMatchObject([
        { code: "bad-value", field: "mark m.on", found: on, facts: { allowed: ["a node"] } },
      ]);
    }
  });

  const FILE = [
    '<diagram> {\n  format: 1\n  title: "T"\n}\n\n<layer> a {\n}\n\n',
    "<order> layers {\n  of: @diagram\n  items:\n    @a\n}\n\n",
    "<order> a-order {\n  of: @a\n  items:\n    @node\n}\n\n",
    '<node> node {\n  type: @service\n  text: "X"\n  layer: @a\n}\n',
  ].join("");

  it("takes any word as an ID, and one set of facts gives one set of bytes", () => {
    const d = readDiagram(FILE);
    if (Array.isArray(d)) throw new Error(JSON.stringify(d));
    expect(row(d, 0)[0]?.id).toBe("node");
    roundTrip(d);
  });

  it("refuses an unknown attribute, on any sort", () => {
    expect(parseGrafical(FILE.replace('text: "X"\n', 'text: "X"\n  colour: red\n'))).toMatchObject([
      { code: "unknown-field", field: "node", found: "colour" },
    ]);
    expect(
      Array.isArray(parseGrafical(FILE.replace("<layer> a {\n", "<layer> a {\n  row-gap: 8\n"))),
    ).toBe(true);
  });

  it("refuses an attribute written twice, and a second diagram", () => {
    expect(
      Array.isArray(parseGrafical(FILE.replace('text: "X"\n', 'text: "X"\n  text: "Y"\n'))),
    ).toBe(true);
    expect(Array.isArray(parseGrafical(`${FILE}\n<diagram> {\n  title: "U"\n}\n`))).toBe(true);
  });

  it("refuses a reference to nothing", () => {
    const stray = (x: string) => readDiagram(FILE + x);
    expect(readDiagram(FILE.replace("layer: @a\n", "layer: @a\n  group: @nope\n"))).toMatchObject([
      { code: "unknown-group" },
    ]);
    expect(Array.isArray(stray('\n<label> l {\n  on: @nope\n  text: "L"\n}\n'))).toBe(true);
    expect(Array.isArray(stray("\n<mark> m {\n  on: @nope\n  slot: left\n}\n"))).toBe(true);
  });

  it("refuses what it cannot read", () => {
    expect(Array.isArray(parseGrafical("<diagram> {\n  title\n}\n"))).toBe(true);
    expect(Array.isArray(parseGrafical("<diagram> {\n"))).toBe(true);
    expect(Array.isArray(parseGrafical("<diagram> {\n}\n\n<thing> x {\n}\n"))).toBe(true);
  });
});
