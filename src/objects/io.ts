// Parsing and writing the diagram file (FEATURES.md, "The diagram file"; DESIGNS.md, "What `grafical` cannot fully read,
// it refuses"). The .grafical file (specs/grafical-file.md): objects as blocks with one attribute on each line. It holds the same
// facts as the model, so reading builds the plain object that validateDiagram checks, and nothing is half read.
// Each object writes and reads its own blocks (src/objects/); this is the order they run in, and what no single
// object sees: the sorts and attributes a file may hold, and the objects that must name something that exists.

import type { OpError } from "../core/errors.ts";
import { readStyles, STYLE_ATTRS, writeStyles } from "./classes/style.ts";
import { readTypes, TYPE_ATTRS, writeTypes } from "./classes/type.ts";
import { DIAGRAM_ATTRS, type Diagram, readDiagramBlock, writeDiagramBlock } from "./diagram.ts";
import { EDGE_ATTRS, readEdges, writeEdges } from "./edges/edge.ts";
import { type Block, bad, parseBlocks, type Read, reading, value } from "./file/read.ts";
import { labelsOf } from "./labels.ts";
import { LEGEND_ATTRS, readLegend, writeLegend } from "./legend/legend.ts";
import { fileMarks } from "./marks.ts";
import { MARK_ATTRS, readMarks, strayMark, writeMarks } from "./nodes/mark.ts";
import { NODE_ATTRS, readNode, readPlacedNodes, writeNodes } from "./nodes/node.ts";
import { everyNode, membersIn } from "./places.ts";
import { COLUMN_ATTRS, readColumns, writeColumns } from "./regions/column.ts";
import { GROUP_ATTRS, readGroups, writeGroups } from "./regions/group.ts";
import { LANE_ATTRS, readLanes, writeLanes } from "./regions/lane.ts";
import {
  badOrder,
  LAYER_ATTRS,
  ORDER_ATTRS,
  readLayers,
  readOrders,
  writeLayers,
  writeOrders,
} from "./regions/layer.ts";
import { readWalls, WALL_ATTRS, writeWalls } from "./regions/wall.ts";
import { LABEL_ATTRS, readLabels, strayLabel, strayLook, writeLabels } from "./texts/label.ts";
import { NOTE_ATTRS, readNotes, writeNotes } from "./texts/note.ts";
import { readTexts, TEXT_ATTRS, writeTexts } from "./texts/text.ts";

/** The text of a .grafical file. */
export function writeDiagram(d: Diagram): string {
  return writeGrafical(d);
}

/** The diagram as a .grafical file. Blocks run in the file's fixed order, one set of facts giving one set of bytes. */
export function writeGrafical(d: Diagram): string {
  const blocks = [
    ...writeDiagramBlock(d),
    ...writeTypes(d.types),
    ...writeStyles(d.styles),
    ...writeLayers(d.layers),
    ...writeGroups(d.groups),
    ...writeLanes(d.lanes),
    ...writeColumns(d.columns),
    ...writeWalls(d.walls),
    ...writeOrders(d.layers, (l) => membersIn(d, l)),
    ...writeNodes(everyNode(d)),
    ...writeEdges(d.edges),
    ...writeLabels([...labelsOf(d).values()]),
    ...writeMarks(fileMarks(d)),
    ...writeNotes(d.notes),
    ...writeTexts(d.texts),
    ...writeLegend(d.legend),
  ];
  return `${blocks.join("\n\n")}\n`;
}

/** The attributes each sort may hold: anything else is refused (DESIGNS.md, "What `grafical` cannot fully read, it refuses"). */
export const ATTRS: Record<string, readonly string[]> = {
  diagram: DIAGRAM_ATTRS,
  type: TYPE_ATTRS,
  style: STYLE_ATTRS,
  layer: LAYER_ATTRS,
  group: GROUP_ATTRS,
  lane: LANE_ATTRS,
  column: COLUMN_ATTRS,
  wall: WALL_ATTRS,
  order: ORDER_ATTRS,
  node: NODE_ATTRS,
  edge: EDGE_ATTRS,
  label: LABEL_ATTRS,
  mark: MARK_ATTRS,
  note: NOTE_ATTRS,
  text: TEXT_ATTRS,
  legend: LEGEND_ATTRS,
};

/** The file's objects as the plain object of a diagram, for validateDiagram to check. */
export function parseGrafical(text: string): Record<string, unknown> | OpError[] {
  const blocks = parseBlocks(text);
  if (!Array.isArray(blocks)) return [blocks];
  const r = reading(text, blocks);
  const refused =
    unknownBlock(text, blocks) ??
    lookOfLabel(r) ??
    namesNothing(r) ??
    strayLabel(r) ??
    strayMark(r);
  if (refused !== undefined) return [refused];
  const root = r.of("diagram")[0];
  if (root === undefined) return [bad(text, 1)];
  return readObjects(r, root);
}

/** The refusal of a block of a sort the file does not hold, or of an attribute its sort does not take. */
function unknownBlock(text: string, blocks: readonly Block[]): OpError | undefined {
  const stray = blocks.find((b) => !Object.hasOwn(ATTRS, b.sort));
  if (stray !== undefined) return bad(text, stray.line);
  for (const b of blocks) {
    for (const [name, line] of b.at) {
      if (ATTRS[b.sort]?.includes(name)) continue;
      return { code: "unknown-field", index: 0, field: b.sort, found: name, facts: { line } };
    }
  }
  return undefined;
}

/** The refusal of a look of its own on a label that is not an edge's. */
function lookOfLabel(r: Read): OpError | undefined {
  const look = strayLook(r);
  if (look === undefined) return undefined;
  return {
    code: "unknown-field",
    index: 0,
    field: "label",
    found: look.name,
    facts: { line: look.line },
  };
}

/**
 * The refusal of a second diagram block, or of a label or a mark that names nothing and so would be dropped
 * (DESIGNS.md, "What `grafical` cannot fully read, it refuses").
 */
function namesNothing(r: Read): OpError | undefined {
  const second = r.of("diagram")[1];
  if (second !== undefined) return bad(r.text, second.line);
  const everyId = new Set(r.blocks.map((b) => b.id));
  for (const b of [...r.of("label"), ...r.of("mark")]) {
    const on = b.attrs.get("on");
    if (typeof on !== "string" || !everyId.has(value(on) as string)) return bad(r.text, b.line);
  }
  return undefined;
}

/**
 * The nodes of the layers, in the diagram's order of the layers, each layer's in the order its `<order>` lists them,
 * so that the nodes of the plain object run in each layer in order across.
 */
function readLayerNodes(r: Read, orders: Map<string, string[]>): Record<string, unknown>[] {
  const byId = new Map(r.of("node").map((b) => [b.id as string, b]));
  const texts = new Set(r.of("text").map((b) => b.id as string));
  return (orders.get("diagram") ?? []).flatMap((layer) =>
    (orders.get(layer) ?? [])
      .filter((id) => !texts.has(id))
      .map((id) => {
        const b = byId.get(id);
        return b === undefined ? { id, layer } : readNode(b);
      }),
  );
}

/**
 * The order of each layer whose order lists a text, in the diagram's order of the layers: the nodes' own order says
 * the rest (specs/decisions, "A text is the picture's own words, and a note is words about one object").
 */
function readTextOrders(r: Read, orders: Map<string, string[]>): Record<string, unknown>[] {
  const texts = new Set(r.of("text").map((b) => b.id as string));
  return (orders.get("diagram") ?? []).flatMap((of) => {
    const items = orders.get(of) ?? [];
    return items.some((id) => texts.has(id)) ? [{ of, items }] : [];
  });
}

/** Every object the file holds, read by its own reader, under the diagram block `root`. */
function readObjects(r: Read, root: Block): Record<string, unknown> | OpError[] {
  const out: Record<string, unknown> = {};
  readDiagramBlock(root, out);
  const orders = readOrders(r);
  out.layers = readLayers(r, orders);
  const line = badOrder(r, orders);
  if (line !== undefined) return [bad(r.text, line)];
  const nodes = [...readLayerNodes(r, orders), ...readPlacedNodes(r)];
  if (nodes.length > 0) out.nodes = nodes;
  const kept = readTextOrders(r, orders);
  if (kept.length > 0) out.orders = kept;
  out.groups = readGroups(r);
  out.lanes = readLanes(r);
  out.columns = readColumns(r);
  out.walls = readWalls(r);
  out.notes = readNotes(r);
  out.texts = readTexts(r);
  out.edges = readEdges(r);
  const labels = readLabels(r, orders.get("diagram") ?? []);
  if (labels.length > 0) out.labels = labels;
  const marks = readMarks(r);
  if (marks.length > 0) out.marks = marks;
  out.types = readTypes(r);
  out.styles = readStyles(r);
  const legend = readLegend(r);
  if (Array.isArray(legend)) return legend;
  if (legend !== undefined) out.legend = legend;
  return out;
}
