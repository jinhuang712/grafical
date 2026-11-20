// Reading and writing the diagram file (FEATURES.md, "The diagram file"; DESIGNS.md, "What `grafical` cannot fully read,
// it refuses"). The .grafical file (specs/grafical-file.md): objects as blocks with one attribute on each line. It holds the same
// facts as the model, so reading builds the plain object that validateDiagram checks, and nothing is half read.
// Each object writes and reads its own blocks (model/objects/); this is the order they run in, and what no single
// object sees: the sorts and attributes a file may hold, and the objects that must name something that exists.

import type { OpError } from "../core/errors.ts";
import { type Block, bad, parseBlocks, type Read, reading, value } from "./file/read.ts";
import { COLUMN_ATTRS, readColumns, writeColumns } from "./objects/column.ts";
import {
  DIAGRAM_ATTRS,
  type Diagram,
  readDiagramBlock,
  writeDiagramBlock,
} from "./objects/diagram.ts";
import { EDGE_ATTRS, readEdges, writeEdges } from "./objects/edge.ts";
import { GROUP_ATTRS, readGroups, writeGroups } from "./objects/group.ts";
import { LABEL_ATTRS, strayLook, writeLabels } from "./objects/label.ts";
import { LANE_ATTRS, readLanes, writeLanes } from "./objects/lane.ts";
import {
  badOrder,
  LAYER_ATTRS,
  ORDER_ATTRS,
  readLayers,
  readOrders,
  writeLayers,
  writeOrders,
} from "./objects/layer.ts";
import { LEGEND_ATTRS, readLegend, writeLegend } from "./objects/legend.ts";
import { MARK_ATTRS, readMarks, writeMarks } from "./objects/mark.ts";
import { everyNode, NODE_ATTRS, readPlacedNodes, writeNodes } from "./objects/node.ts";
import { NOTE_ATTRS, readNotes, writeNotes } from "./objects/note.ts";
import { readStyles, STYLE_ATTRS, writeStyles } from "./objects/style.ts";
import { readTexts, TEXT_ATTRS, writeTexts } from "./objects/text.ts";
import { readTypes, TYPE_ATTRS, typed, writeTypes } from "./objects/type.ts";
import { readWalls, WALL_ATTRS, writeWalls } from "./objects/wall.ts";
import type { Outside } from "./outside.ts";
import { validateDiagram } from "./schema.ts";

/** A diagram from the text of a .grafical file, told what lies outside it, or the errors that refuse it. */
export function readDiagram(text: string, out: Outside): Diagram | OpError[] {
  const plain = parseGrafical(text);
  return Array.isArray(plain) ? plain : validateDiagram(plain, out);
}

/** The text of a .grafical file. */
export function writeDiagram(d: Diagram): string {
  return writeGrafical(d);
}

/** The diagram as a .grafical file. Blocks run in the file's fixed order, one set of facts giving one set of bytes. */
export function writeGrafical(d: Diagram): string {
  const blocks = [
    ...writeDiagramBlock(d),
    ...writeTypes(d),
    ...writeStyles(d),
    ...writeLayers(d),
    ...writeGroups(d),
    ...writeLanes(d),
    ...writeColumns(d),
    ...writeWalls(d),
    ...writeOrders(d),
    ...writeNodes(d),
    ...writeEdges(d),
    ...writeLabels(d),
    ...writeMarks(everyNode(d)),
    ...writeNotes(d),
    ...writeTexts(d),
    ...writeLegend(d),
  ];
  return `${blocks.join("\n\n")}\n`;
}

/** The attributes each sort may hold: anything else is refused (DESIGNS.md, "What `grafical` cannot fully read, it refuses"). */
const ATTRS: Record<string, readonly string[]> = {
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
  const r = reading(text, blocks, typed);
  const refused = unknownBlock(text, blocks) ?? lookOfLabel(r) ?? namesNothing(r);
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

/** Every object the file holds, read by its own reader, under the diagram block `root`. */
function readObjects(r: Read, root: Block): Record<string, unknown> | OpError[] {
  const out: Record<string, unknown> = {};
  readDiagramBlock(root, out);
  const marksOn = readMarks(r);
  const orders = readOrders(r);
  out.layers = readLayers(r, orders, marksOn);
  const line = badOrder(r, orders);
  if (line !== undefined) return [bad(r.text, line)];
  const placed = readPlacedNodes(r, marksOn);
  if (placed.length > 0) out.nodes = placed;
  out.groups = readGroups(r);
  out.lanes = readLanes(r);
  out.columns = readColumns(r);
  out.walls = readWalls(r);
  out.notes = readNotes(r);
  out.texts = readTexts(r);
  out.edges = readEdges(r);
  out.types = readTypes(r);
  out.styles = readStyles(r);
  const legend = readLegend(r);
  if (Array.isArray(legend)) return legend;
  if (legend !== undefined) out.legend = legend;
  return out;
}
