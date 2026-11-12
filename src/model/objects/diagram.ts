// The diagram: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/diagram.ts and its difference in diff/diagram.ts.

import { z } from "zod";
import type { OpError } from "../../errors.ts";
import { STYLESHEET_SUFFIX, stylesheetProblem, THEMES } from "../../theme/themes.ts";
import {
  attribute,
  attributeFields,
  attributeNames,
  attributeWords,
  copyAttributes,
  type Held,
  takeAttributes,
  writtenAttributes,
} from "../attribute.ts";
import { styleNames, text } from "../fields.ts";
import { type Block, styles, take } from "../file/read.ts";
import { block, marks, quote } from "../file/write.ts";
import { one, resettable, STYLE, TEXT } from "../words.ts";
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
import type { Own, Style } from "./style.ts";
import {
  buildStyle,
  copyOwn,
  own,
  ownAttrs,
  ownFields,
  ownWords,
  styleSchema,
  takeOwn,
} from "./style.ts";
import type { DiagramText } from "./text.ts";
import { buildText, textSchema } from "./text.ts";
import type { TypeDef } from "./type.ts";
import { buildType, typeSchema } from "./type.ts";
import type { Wall } from "./wall.ts";
import { buildWall, wallSchema } from "./wall.ts";

export const FORMAT_VERSION = 1;

export interface DiagramTitle {
  /** From 0 to 1 across the picture: the title's own point at this fraction meets the width's. */
  at: number;
  side: "top" | "bottom";
}

/** How the engine sizes a node that has no size (specs/decisions, "Nodes sized to their text"). */
export const SIZINGS = ["auto", "fixed"] as const;
export type Sizing = (typeof SIZINGS)[number];

/** The diagram's attributes that are one value each, in the order of its block. */
export const DIAGRAM_FIELDS = {
  /** One sentence under the title (specs/decisions, "Curation stays with the agent"). */
  subtitle: attribute({ value: text, write: quote }),
  /** A footnote, such as "Not shown: …" (specs/decisions, "Curation stays with the agent"). */
  caption: attribute({ value: text, write: quote }),
  /** A built-in stylesheet's name, or a stylesheet's path relative to the file (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library"). Absent: the default. */
  stylesheet: attribute({ value: text, write: quote }),
  /** How edges are drawn. Absent: square corners, or the stylesheet's (specs/decisions, "Edges may be drawn square or round"). */
  lines: attribute({ value: z.enum(["round"]), words: resettable(z.enum(["square", "round"])) }),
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
};

type Table = typeof DIAGRAM_FIELDS;

export interface Diagram extends Own<"diagram">, Held<Table> {
  /** The format version (DESIGNS.md, "What `grafical` cannot fully read, it refuses"). */
  grafical: number;
  title: string;
  /** Where the title sits (specs/decisions, "A region's label sits at a fraction of a side"). Absent: top left. */
  titleAt?: DiagramTitle;
  /** "fixed": a node with no size is a medium box, whatever its text. Absent: auto (specs/decisions, "Nodes sized to their text"). */
  sizing?: "fixed";
  /** The styles the diagram marks, such as its spacing (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style?: string[];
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

const FIELDS = attributeFields(DIAGRAM_FIELDS);

// The order here is the order a file's problems are told in.
export const diagramSchema = z.strictObject({
  grafical: z.number().int().min(1),
  title: text,
  subtitle: FIELDS.subtitle,
  caption: FIELDS.caption,
  lines: FIELDS.lines,
  titleAt: z
    .strictObject({ at: z.number().min(0).max(1), side: z.enum(["top", "bottom"]) })
    .optional(),
  sizing: z.enum(SIZINGS).optional(),
  legendRun: FIELDS.legendRun,
  legendPlace: FIELDS.legendPlace,
  legendFrame: FIELDS.legendFrame,
  stylesheet: FIELDS.stylesheet,
  ...ownFields("diagram"),
  style: styleNames,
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
  // The order here is the order of the diagram's keys in `show --json`.
  if (p.sizing === "fixed") d.sizing = "fixed";
  copyAttributes<Table>(["lines", "legendRun", "legendPlace", "legendFrame"], p, d);
  if (p.titleAt !== undefined) d.titleAt = p.titleAt;
  copyAttributes<Table>(["stylesheet"], p, d);
  copyOwn("diagram", p, d);
  if (p.style !== undefined) d.style = [...p.style];
  if (p.types.length > 0) d.types = p.types.map(buildType);
  if (p.styles.length > 0) d.styles = p.styles.map(buildStyle);
  if (p.legend !== undefined) {
    const legend = buildLegend(p.legend);
    if (legend !== undefined) d.legend = legend;
  }
  copyAttributes<Table>(["subtitle", "caption"], p, d);
  if (p.groups.length > 0) d.groups = p.groups.map(buildGroup);
  if (p.nodes.length > 0) d.nodes = p.nodes.map(buildNode);
  if (p.lanes.length > 0) d.lanes = p.lanes.map(buildLane);
  if (p.columns.length > 0) d.columns = p.columns.map(buildColumn);
  if (p.walls.length > 0) d.walls = p.walls.map(buildWall);
  if (p.notes.length > 0) d.notes = p.notes.map(buildNote);
  if (p.texts.length > 0) d.texts = p.texts.map(buildText);
  return d;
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
export const DIAGRAM_ATTRS = [
  "format",
  "title",
  ...attributeNames(DIAGRAM_FIELDS),
  "style",
  "title-at",
  "title-side",
  "sizing",
  ...ownAttrs("diagram"),
];

/** The diagram's own block. */
export function writeDiagramBlock(d: Diagram): string[] {
  const held = writtenAttributes(DIAGRAM_FIELDS, d);
  return [
    block("diagram", undefined, [
      ["format", String(d.grafical)],
      ["title", quote(d.title)],
      held.subtitle,
      held.caption,
      held.stylesheet,
      ...own("diagram", d),
      ["style", marks(d.style)],
      held.lines,
      ["title-at", d.titleAt === undefined ? undefined : String(d.titleAt.at)],
      ["title-side", d.titleAt?.side],
      held.legendRun,
      held.legendPlace,
      held.legendFrame,
      ["sizing", d.sizing === "fixed" ? "fixed" : undefined],
    ]),
  ];
}

/** The diagram's block as the first fields of the plain object. */
export function readDiagramBlock(root: Block, out: Record<string, unknown>): void {
  if (root.attrs.has("title-at")) {
    out.titleAt = { at: Number(root.attrs.get("title-at")), side: root.attrs.get("title-side") };
  }
  take(root, { format: "grafical", title: "title", sizing: "sizing" }, out);
  takeAttributes(root, DIAGRAM_FIELDS, out);
  takeOwn(root, "diagram", out);
  styles(root, out);
}

const WORDS = attributeWords(DIAGRAM_FIELDS);

/** The operations on the diagram, by name, as the command line takes them, in the order the help lists the flags. */
export const DIAGRAM_OPS = {
  "diagram.set": one({
    title: TEXT,
    subtitle: WORDS.subtitle,
    caption: WORDS.caption,
    stylesheet: WORDS.stylesheet,
    style: STYLE,
    sizing: resettable(z.enum(SIZINGS)),
    lines: WORDS.lines,
    titleAt: resettable(z.number().min(0).max(1), true),
    titleSide: resettable(z.enum(["top", "bottom"])),
    legendRun: WORDS.legendRun,
    legendPlace: WORDS.legendPlace,
    legendFrame: WORDS.legendFrame,
    ...ownWords("diagram"),
  }),
};
