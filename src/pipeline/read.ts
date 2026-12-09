// The commands that only read, carried to their end (CLI.md, show, check, render and view): a diagram that loaded is
// laid out once and checked here, and handed back as plain data for the command line to answer with.

import { drawing } from "../check/drawing.ts";
import type { Counts, Drawing } from "../check/drawn.ts";
import { warningsOf } from "../check/warnings.ts";
import { layout, layoutLanded } from "../layout/index.ts";
import type { Scene } from "../layout/scene/scene.ts";
import type { Diagram } from "../objects/diagram.ts";
import { renderPng, renderSvg } from "../render/index.ts";
import { createMeasurer } from "../text/index.ts";
import type { Measurer } from "../text/types.ts";
import type { Disk } from "./disk.ts";
import { checkedDiagram, inspect, isReport, kindsOf, type Report } from "./pipeline.ts";

/** What a read found in a diagram that was drawn: its problems, and the counts of its drawing. */
export interface Checked {
  report: Report;
  counts: Counts;
}

/** A render that wrote: the files in the order they were written, the warnings the file has and the counts. */
export interface Rendered extends Checked {
  files: string[];
}

/** The path of each picture a render is to write, and none for one it leaves out. */
export interface Pictures {
  svg?: string;
  png?: string;
}

/** A diagram as a window shows it: its picture, the SVG of it, the defects the agent owns and the counts. */
export interface Viewed extends Checked {
  scene: Scene;
  svg: string;
}

/** How a diagram is drawn: each node, edge and group as facts, with the counts. */
export async function drawingOf(d: Diagram): Promise<Drawing> {
  return drawing(d, layout(d, await createMeasurer()));
}

/**
 * What `check` finds in a diagram as it is in its file: a report alone when every write to it would be refused, or its
 * defects, warnings and counts. With `all`, the defects the engine owns too.
 */
export async function checkFile(d: Diagram, owners: "agent" | "all"): Promise<Report | Checked> {
  const landed = checkedDiagram(d);
  if (isReport(landed)) return landed;
  const m = await createMeasurer();
  const scene = layoutLanded(landed, m);
  const defects = inspect(d, scene, m, owners);
  const dr = drawing(d, scene);
  // A file with a defect is refused, as every write to it would be; its warnings and counts are still said.
  const report: Report = {
    ok: defects.length === 0,
    errors: [],
    defects,
    warnings: warningsOf(dr, d),
    kinds: kindsOf(d),
  };
  return { report, counts: dr.counts };
}

/**
 * Draws a diagram into the files named, the PNG at a scale. A picture that would draw wrong is not drawn: a refused
 * render writes nothing.
 */
export async function renderFile(
  disk: Disk,
  d: Diagram,
  out: Pictures,
  scale: number,
): Promise<Report | Rendered> {
  const m = await createMeasurer();
  const scene = layout(d, m);
  const defects = inspect(d, scene, m);
  if (defects.length > 0) return { ok: false, errors: [], defects, kinds: kindsOf(d) };
  const svg = renderSvg(scene);
  const files: string[] = [];
  if (out.svg !== undefined) {
    disk.write(out.svg, svg);
    files.push(out.svg);
  }
  if (out.png !== undefined) {
    disk.write(out.png, renderPng(svg, scale));
    files.push(out.png);
  }
  const dr = drawing(d, scene);
  const report: Report = { ok: true, errors: [], defects: [], warnings: warningsOf(dr, d) };
  return { files, report, counts: dr.counts };
}

/** Draws a diagram for a window, with the measurer the window keeps: a defect is listed and the picture still shown. */
export function viewFile(d: Diagram, m: Measurer): Viewed {
  const scene = layout(d, m);
  const report: Report = {
    ok: true,
    errors: [],
    defects: inspect(d, scene, m),
    kinds: kindsOf(d),
  };
  return { scene, svg: renderSvg(scene), report, counts: drawing(d, scene).counts };
}
