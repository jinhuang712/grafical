import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/diagram.ts";
import { nodesIn } from "../../src/objects/places.ts";
import { diskAt } from "../../src/pipeline/disk.ts";
import { isReport } from "../../src/pipeline/pipeline.ts";
import { checkFile, drawingOf, renderFile, viewFile } from "../../src/pipeline/read.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { row } from "../fixtures/build.ts";
import { tiny } from "../fixtures/diagrams.ts";

const dir = mkdtempSync(join(tmpdir(), "grafical-pipeline-read-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const disk = diskAt(dir);

/** The tiny diagram with a label too long for its fixed node: a defect the agent owns. */
function overflowing(): Diagram {
  const d = structuredClone(tiny);
  d.sizing = "fixed";
  const node = row(d, 0)[0];
  if (node === undefined) throw new Error("the tiny diagram has no node");
  node.text = "a label far too long for a node of a fixed size to hold on its lines ".repeat(4);
  return d;
}

/** The tiny diagram with an edge to a node that is not there: every write to it would be refused. */
function dangling(): Diagram {
  const d = structuredClone(tiny);
  const edge = d.edges[0];
  if (edge === undefined) throw new Error("the tiny diagram has no edge");
  edge.to = "nowhere";
  return d;
}

describe("the commands that only read, carried to their end", () => {
  it("gives how a diagram is drawn, with a record for each node and the counts", async () => {
    const dr = await drawingOf(tiny);
    const nodes = tiny.layers.flatMap((l) => nodesIn(tiny, l));
    expect(dr.nodes.map((n) => n.id).sort()).toEqual(nodes.map((n) => n.id).sort());
    expect(dr.counts.nodes).toBe(nodes.length);
    expect(dr.counts.edges).toBe(tiny.edges.length);
  });

  it("checks a sound diagram and hands back its counts with no defect", async () => {
    const c = await checkFile(tiny, "agent");
    if (isReport(c)) throw new Error(`refused: ${JSON.stringify(c)}`);
    expect(c.report).toMatchObject({ ok: true, errors: [], defects: [] });
    expect(c.counts.edges).toBe(tiny.edges.length);
  });

  it("checks a diagram with a defect and still hands back its counts", async () => {
    const c = await checkFile(overflowing(), "agent");
    if (isReport(c)) throw new Error(`refused: ${JSON.stringify(c)}`);
    expect(c.report.ok).toBe(false);
    expect(c.report.defects.length).toBeGreaterThan(0);
    expect(c.report.defects.every((x) => x.source === "already in the file")).toBe(true);
    expect(c.counts.nodes).toBeGreaterThan(0);
  });

  it("hands back a report alone for a diagram that every write would refuse", async () => {
    const c = await checkFile(dangling(), "agent");
    if (!isReport(c)) throw new Error("not refused");
    expect(c.ok).toBe(false);
    expect(c.errors.length).toBeGreaterThan(0);
    expect(c.errors.every((e) => e.source === "already in the file")).toBe(true);
  });

  it("renders only the pictures named, in the order SVG then PNG", async () => {
    const both = { svg: join(dir, "both.svg"), png: join(dir, "both.png") };
    const r = await renderFile(disk, tiny, both, 1);
    if (isReport(r)) throw new Error(`refused: ${JSON.stringify(r)}`);
    expect(r.files).toEqual([both.svg, both.png]);
    expect(readFileSync(both.svg, "utf8").startsWith("<svg")).toBe(true);
    expect(readFileSync(both.png).subarray(1, 4).toString()).toBe("PNG");
    expect(r.report).toMatchObject({ ok: true, defects: [] });

    const only = await renderFile(disk, tiny, { png: join(dir, "only.png") }, 1);
    if (isReport(only)) throw new Error("refused");
    expect(only.files).toEqual([join(dir, "only.png")]);
    expect(existsSync(join(dir, "only.svg"))).toBe(false);
  });

  it("refuses to render a diagram with a defect and writes nothing", async () => {
    const out = { svg: join(dir, "refused.svg"), png: join(dir, "refused.png") };
    const r = await renderFile(disk, overflowing(), out, 1);
    if (!isReport(r)) throw new Error("not refused");
    expect(r.defects.length).toBeGreaterThan(0);
    expect(existsSync(out.svg) || existsSync(out.png)).toBe(false);
  });

  it("draws a diagram for a window with its defects listed and its picture still shown", async () => {
    const m = await createMeasurer();
    const sound = viewFile(tiny, m);
    expect(sound.svg.startsWith("<svg")).toBe(true);
    expect(sound.scene.width).toBeGreaterThan(0);
    expect(sound.report.defects).toEqual([]);

    const wrong = viewFile(overflowing(), m);
    expect(wrong.report.defects.length).toBeGreaterThan(0);
    expect(wrong.svg.startsWith("<svg")).toBe(true);
  });
});
