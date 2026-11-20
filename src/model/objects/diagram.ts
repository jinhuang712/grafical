// The diagram: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/diagram.ts and its difference in diff/diagram.ts.

import { z } from "zod";
import type { OpError } from "../../core/errors.ts";
import { STYLESHEET_SUFFIX, stylesheetProblem, THEMES } from "../../theme/themes.ts";
import {
  attribute,
  attributeFields,
  attributeNames,
  attributeWords,
  copyAttributes,
  type Held,
  takeAttributes,
  writeAttributes,
} from "../file/attribute.ts";
import { text } from "../file/fields.ts";
import { type Block, take } from "../file/read.ts";
import { one, resettable, resettableNumber, TEXT } from "../file/words.ts";
import { block, quote } from "../file/write.ts";
import type { Column } from "./column.ts";
import { buildColumn, columnSchema } from "./column.ts";
import type { Edge } from "./edge.ts";
import { buildEdge, edgeSchema } from "./edge.ts";
import type { Group } from "./group.ts";
import { buildGroup, groupSchema } from "./group.ts";
import type { Lane } from "./lane.ts";
import { buildLane, laneSchema } from "./lane.ts";
import type { Layer } from "./layer.ts";
import { buildLayer, layerSchema } from "./layer.ts";
import type { Legend } from "./legend.ts";
import { buildLegend, LEGEND_PLACES, LEGEND_RUNS, legendSchema } from "./legend.ts";
import type { DiagramNode } from "./node.ts";
import { buildNode, stepNodeSchema } from "./node.ts";
import type { Note } from "./note.ts";
import { buildNote, noteSchema } from "./note.ts";
import type { Style } from "./style.ts";
import { buildStyle, ownTable, STYLE_MARKS, styleSchema } from "./style.ts";
import type { DiagramText } from "./text.ts";
import { buildText, textSchema } from "./text.ts";
import type { TypeDef } from "./type.ts";
import { buildType, typeSchema } from "./type.ts";
import type { Wall } from "./wall.ts";
import { buildWall, wallSchema } from "./wall.ts";

export const FORMAT_VERSION = 1;

/** How the engine sizes a node that has no size (specs/decisions, "Nodes sized to their text"). */
export const SIZINGS = ["auto", "fixed"] as const;
export type Sizing = (typeof SIZINGS)[number];

/**
 * The diagram's attributes after its format and its title, in the order of its block, which is their order wherever
 * they are told (specs/decisions, "An attribute is declared once, and its order is its block's").
 */
export const DIAGRAM_FIELDS = {
  /** One sentence under the title (specs/decisions, "Curation stays with the agent"). */
  subtitle: attribute({ value: text, write: quote }),
  /** A footnote, such as "Not shown: …" (specs/decisions, "Curation stays with the agent"). */
  caption: attribute({ value: text, write: quote }),
  /** A built-in stylesheet's name, or a stylesheet's path relative to the file (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library"). Absent: the default. */
  stylesheet: attribute({ value: text, write: quote }),
  ...ownTable("diagram"),
  /** The styles the diagram marks, such as its spacing (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style: STYLE_MARKS,
  /** How edges are drawn. Absent: square corners, or the stylesheet's (specs/decisions, "Edges may be drawn square or round"). */
  lines: attribute({ value: z.enum(["round"]), words: resettable(z.enum(["square", "round"])) }),
  /**
   * Where the title sits (specs/decisions, "A region's label sits at a fraction of a side"): `at` runs from 0 to 1
   * across the picture, and the title's own point at this fraction meets the width's. Absent: top left.
   */
  titleAt: attribute({
    value: z.strictObject({ at: z.number().min(0).max(1), side: z.enum(["top", "bottom"]) }),
    flags: {
      titleAt: resettableNumber(z.number().min(0).max(1)),
      titleSide: resettable(z.enum(["top", "bottom"])),
    },
    lines: {
      names: ["title-at", "title-side"],
      write: (v) => [
        ["title-at", String(v.at)],
        ["title-side", v.side],
      ],
      read: (b) =>
        b.attrs.has("title-at")
          ? { at: Number(b.attrs.get("title-at")), side: b.attrs.get("title-side") }
          : undefined,
    },
  }),
  /** How the legend runs. Absent: a grid by kind (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
  legendRun: attribute({
    value: z.enum(["across", "down"]),
    words: resettable(z.enum(LEGEND_RUNS)),
  }),
  /** Where the legend sits. Absent: beside the title (specs/decisions, "A legend is a grid beside the title unless the agent states otherwise"). */
  legendPlace: attribute({
    value: z.enum(["under-title", "under-picture"]),
    words: resettable(z.enum(LEGEND_PLACES)),
  }),
  /** The legend is drawn in a light frame. Absent: no frame. */
  legendFrame: attribute({
    value: z.literal(true),
    words: resettable(z.enum(["on", "off"])),
    write: () => "true",
  }),
  /** "fixed": a node with no size is a medium box, whatever its text. Absent: auto (specs/decisions, "Nodes sized to their text"). */
  sizing: attribute({ value: z.enum(["fixed"]), words: resettable(z.enum(SIZINGS)) }),
};

export type DiagramTitle = NonNullable<Diagram["titleAt"]>;

export interface Diagram extends Held<typeof DIAGRAM_FIELDS> {
  /** The format version (DESIGNS.md, "What `grafical` cannot fully read, it refuses"). */
  grafical: number;
  title: string;
  /** Types an agent defined, in creation order. Absent: none. */
  types?: TypeDef[];
  /** Named looks, in creation order. Absent: none. */
  styles?: Style[];
  /** The legend's words (specs/decisions, "The legend says only what the agent named"). */
  legend?: Legend;
  /** Ordered top to bottom. */
  layers: Layer[];
  /** Nodes in no layer, each placed by steps from another node, in creation order (specs/decisions, "Steps from another node"). */
  nodes?: DiagramNode[];
  /** The systems, in creation order. Absent or empty: no groups. Members name their group (specs/decisions, "Layers unseen, groups as systems"). */
  groups?: Group[];
  /** The swimlanes. Lanes that run as columns go left to right in this order (specs/decisions, "Lanes run one way"). */
  lanes?: Lane[];
  /** Columns, left to right (specs/decisions, "Columns beside layers"). */
  columns?: Column[];
  /** Empty space between two sides, in creation order (specs/decisions, "Walls as space"). */
  walls?: Wall[];
  /** One note at most per node, group or edge, in creation order (specs/decisions, "Notes as callouts or footnotes"). */
  notes?: Note[];
  /** Words of the picture's own, in creation order (specs/decisions, "A text is the picture's own words, and a note is words about one object"). Absent or empty: none. */
  texts?: DiagramText[];
  /** Ordered: list order is creation order, and decides nothing visual. */
  edges: Edge[];
}

export const diagramSchema = z.strictObject({
  grafical: z.number().int().min(1),
  title: text,
  ...attributeFields(DIAGRAM_FIELDS),
  types: z.array(typeSchema).default([]),
  styles: z.array(styleSchema).default([]),
  legend: legendSchema.optional(),
  layers: z.array(layerSchema).default([]),
  nodes: z.array(stepNodeSchema).default([]),
  groups: z.array(groupSchema).default([]),
  lanes: z.array(laneSchema).default([]),
  columns: z.array(columnSchema).default([]),
  walls: z.array(wallSchema).default([]),
  notes: z.array(noteSchema).default([]),
  texts: z.array(textSchema).default([]),
  edges: z.array(edgeSchema).default([]),
});

type Parsed = z.output<typeof diagramSchema>;

/** The diagram a parsed file holds: each object builds itself, and this puts them in the diagram. */
export function build(p: Parsed): Diagram {
  const d: Diagram = {
    grafical: p.grafical,
    title: p.title,
    layers: p.layers.map(buildLayer),
    edges: p.edges.map(buildEdge),
  };
  copyAttributes(DIAGRAM_FIELDS, p, d);
  buildLooks(p, d);
  buildPlaces(p, d);
  return d;
}

/** Puts in the diagram what its objects look like: its types, its styles and its legend, each when it has any. */
function buildLooks(p: Parsed, d: Diagram): void {
  if (p.types.length > 0) d.types = p.types.map(buildType);
  if (p.styles.length > 0) d.styles = p.styles.map(buildStyle);
  if (p.legend !== undefined) {
    const legend = buildLegend(p.legend);
    if (legend !== undefined) d.legend = legend;
  }
}

/** Puts in the diagram its groups, placed nodes, lanes, columns, walls, notes and texts, each when it has any. */
function buildPlaces(p: Parsed, d: Diagram): void {
  if (p.groups.length > 0) d.groups = p.groups.map(buildGroup);
  if (p.nodes.length > 0) d.nodes = p.nodes.map(buildNode);
  if (p.lanes.length > 0) d.lanes = p.lanes.map(buildLane);
  if (p.columns.length > 0) d.columns = p.columns.map(buildColumn);
  if (p.walls.length > 0) d.walls = p.walls.map(buildWall);
  if (p.notes.length > 0) d.notes = p.notes.map(buildNote);
  if (p.texts.length > 0) d.texts = p.texts.map(buildText);
}

/** The stylesheet the diagram names must be one that exists. */
export function checkStylesheet(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  if (d.stylesheet !== undefined) {
    const problem = stylesheetProblem(d.stylesheet);
    if (problem !== undefined) {
      errors.push({
        code: problem,
        index,
        field: "stylesheet",
        found: d.stylesheet,
        facts: { allowed: [...Object.keys(THEMES), `<name>${STYLESHEET_SUFFIX}`] },
      });
    }
  }
  return errors;
}

/** The attributes the diagram's block may hold: anything else is refused (DESIGNS.md, "What `grafical` cannot fully read, it refuses"). */
export const DIAGRAM_ATTRS = ["format", "title", ...attributeNames(DIAGRAM_FIELDS)];

/** The diagram's own block. */
export function writeDiagramBlock(d: Diagram): string[] {
  return [
    block("diagram", undefined, [
      ["format", String(d.grafical)],
      ["title", quote(d.title)],
      ...writeAttributes(DIAGRAM_FIELDS, d),
    ]),
  ];
}

/** The diagram's block as the first fields of the plain object. */
export function readDiagramBlock(root: Block, out: Record<string, unknown>): void {
  take(root, { format: "grafical", title: "title" }, out);
  takeAttributes(root, DIAGRAM_FIELDS, out);
}

/** The operations on the diagram, by name, as the command line takes them. */
export const DIAGRAM_OPS = {
  "diagram.set": one({ title: TEXT, ...attributeWords(DIAGRAM_FIELDS) }),
};
