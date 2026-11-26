// The diagram: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/diagram.ts, its difference in operations/diff/diagram.ts
// and its rules over the whole diagram in operations/checks/stylesheet.ts.

import { z } from "zod";
import type { Column } from "./column.ts";
import { buildColumn, columnSchema } from "./column.ts";
import type { Edge } from "./edge.ts";
import { buildEdge, DEFAULT_EDGE_KIND, edgeSchema } from "./edge.ts";
import { attribute, type Held, table } from "./file/attribute.ts";
import { text } from "./file/fields.ts";
import { type Block, take } from "./file/read.ts";
import { ownTable, STYLE_MARKS } from "./file/style-attributes.ts";
import { one, resettable, TEXT } from "./file/words.ts";
import { block, quote } from "./file/write.ts";
import type { Group } from "./group.ts";
import { buildGroup, groupSchema } from "./group.ts";
import { buildLabel, type Label, type LabelledSort, labelSchemaOf, saysAnything } from "./label.ts";
import type { Lane } from "./lane.ts";
import { buildLane, laneSchema } from "./lane.ts";
import type { Layer, LayerOrder } from "./layer.ts";
import { buildLayer, layerOrderSchema, layerSchema } from "./layer.ts";
import type { Legend } from "./legend.ts";
import { buildLegend, LEGEND_PLACES, LEGEND_RUNS, legendSchema } from "./legend.ts";
import { type SlotMark, slotMarkSchema } from "./mark.ts";
import { marksInFileOrder } from "./marks.ts";
import type { DiagramNode } from "./node.ts";
import { anyNodeSchema, buildNode } from "./node.ts";
import type { Note } from "./note.ts";
import { buildNote, noteSchema } from "./note.ts";
import type { Style } from "./style.ts";
import { buildStyle, styleSchema } from "./style.ts";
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
   * Where the title sits (specs/decisions, "A region's label sits at a fraction of a side"): `titleAt` runs from 0 to 1
   * across the picture, and the title's own point at this fraction meets the width's, on `titleSide`. A diagram holds
   * both or neither. Absent: top left.
   */
  titleAt: attribute({ value: z.number().min(0).max(1), number: true }),
  titleSide: attribute({ value: z.enum(["top", "bottom"]) }),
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

const DIAGRAM_ATTRIBUTES = table(DIAGRAM_FIELDS);

export interface Diagram extends Held<typeof DIAGRAM_FIELDS> {
  /** The format version (DESIGNS.md, "What `grafical` cannot fully read, it refuses"). */
  format: number;
  title: string;
  /** Types an agent defined, in creation order. Absent: none. */
  types?: TypeDef[];
  /** Named looks, in creation order. Absent: none. */
  styles?: Style[];
  /** The legend's words (specs/decisions, "The legend says only what the agent named"). */
  legend?: Legend;
  /** Ordered top to bottom. */
  layers: Layer[];
  /**
   * Every node. Those of a layer name it and run in its order across; those in no layer are each placed by steps from
   * another node, in creation order (specs/decisions, "Steps from another node"). Absent: none. Asked and changed
   * through objects/places.ts alone.
   */
  nodes?: DiagramNode[];
  /** The order across each layer's members that has any, nodes and texts both. Absent: none. Asked and changed through objects/places.ts alone. */
  orders?: LayerOrder[];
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
  /**
   * The labels on the edges and the regions, each naming what it is on, in the file's order of labels: those of the
   * layers, groups, lanes, columns, walls and edges, each in its list's order. Absent: none. Asked and changed through
   * objects/labels.ts alone.
   */
  labels?: Label[];
  /**
   * The marks on the nodes, each naming its node and its slot, in the file's order of marks: each node's in the order of
   * the slots, the nodes in the order of every node. Absent: none. Asked and changed through objects/marks.ts alone.
   */
  marks?: SlotMark[];
}

const diagramSchema = z.strictObject({
  format: z.number().int().min(1),
  title: text,
  ...DIAGRAM_ATTRIBUTES.schema,
  types: z.array(typeSchema).default([]),
  styles: z.array(styleSchema).default([]),
  legend: legendSchema.optional(),
  layers: z.array(layerSchema).default([]),
  nodes: z.array(anyNodeSchema).default([]),
  marks: z.array(slotMarkSchema).default([]),
  orders: z.array(layerOrderSchema).default([]),
  groups: z.array(groupSchema).default([]),
  lanes: z.array(laneSchema).default([]),
  columns: z.array(columnSchema).default([]),
  walls: z.array(wallSchema).default([]),
  notes: z.array(noteSchema).default([]),
  texts: z.array(textSchema).default([]),
  edges: z.array(edgeSchema).default([]),
  // Each label is checked by its owner's sort, which parseLabels finds.
  labels: z.array(z.unknown()).default([]),
});

/** A list of names as the values a schema's choice takes. */
const choice = (names: readonly string[]) => z.enum(names as [string, ...string[]]);

/**
 * The diagram's schema with the built-in types of edge and of group a theme declares, so that a file with a type of
 * neither is refused where the schema meets it, among its other faults and in their order: the theme, and not the
 * schema, gives the types.
 */
export function diagramSchemaOf(kinds: { edge: readonly string[]; group: readonly string[] }) {
  return diagramSchema
    .extend({
      groups: z.array(groupSchema.extend({ kind: choice(kinds.group).optional() })).default([]),
      edges: z
        .array(edgeSchema.extend({ kind: choice(kinds.edge).default(DEFAULT_EDGE_KIND) }))
        .default([]),
    })
    .superRefine((d, ctx) => {
      // A title's place and its side go together: a diagram that states one lacks the other, as a missing field.
      const lacks = (path: string, issue: object) =>
        ctx.addIssue({ ...issue, path: [path], input: undefined } as Parameters<
          typeof ctx.addIssue
        >[0]);
      if (d.titleAt !== undefined && d.titleSide === undefined)
        lacks("titleSide", { code: "invalid_value", values: ["top", "bottom"] });
      if (d.titleSide !== undefined && d.titleAt === undefined)
        lacks("titleAt", { code: "invalid_type", expected: "number" });
    });
}

type Parsed = z.output<typeof diagramSchema>;

/** The lists of a parsed file that hold the objects a label may be on, in the order an ID is looked for. */
const OWNER_LISTS: readonly [string, LabelledSort][] = [
  ["edges", "edge"],
  ["layers", "layer"],
  ["groups", "group"],
  ["lanes", "lane"],
  ["columns", "column"],
  ["walls", "wall"],
];

/** The sort of the object of a parsed file `raw` with the ID `id` that a label may be on, or nothing. */
export function ownerSort(raw: object, id: unknown): LabelledSort | undefined {
  const holds = (list: string) => {
    const xs = (raw as Record<string, unknown>)[list];
    return Array.isArray(xs) && xs.some((x) => (x as { id?: unknown } | null)?.id === id);
  };
  return OWNER_LISTS.find(([list]) => holds(list))?.[1];
}

/**
 * The labels of a parsed file `raw`, each checked by the schema of the sort of what it is on, with the issues of
 * those the schemas refuse, placed in the labels of `raw`. A label that says nothing is none.
 */
export function parseLabels(raw: object): { labels: Label[]; issues: z.core.$ZodIssue[] } {
  const list = (raw as { labels?: unknown }).labels;
  const labels: Label[] = [];
  const issues: z.core.$ZodIssue[] = [];
  if (!Array.isArray(list)) return { labels, issues };
  list.forEach((l: unknown, k) => {
    const on = (l as { on?: unknown } | null)?.on;
    const sort = ownerSort(raw, on);
    if (sort === undefined) {
      const input = on;
      issues.push({ code: "custom", path: ["labels", k, "on"], message: "label-on", input });
      return;
    }
    const r = labelSchemaOf(sort).safeParse(l);
    if (!r.success) {
      for (const issue of r.error.issues)
        issues.push({ ...issue, path: ["labels", k, ...issue.path] });
      return;
    }
    const label = buildLabel(r.data as Record<string, unknown>);
    if (saysAnything(label)) labels.push(label);
  });
  return { labels, issues };
}

/** The diagram a parsed file holds with its labels, as parseLabels gives them: each object builds itself, and this puts them in the diagram. */
export function build(p: Parsed, labels: readonly Label[] = []): Diagram {
  const d: Diagram = {
    format: p.format,
    title: p.title,
    layers: p.layers.map(buildLayer),
    edges: p.edges.map(buildEdge),
  };
  DIAGRAM_ATTRIBUTES.copy(p, d);
  buildLooks(p, d);
  buildPlaces(p, d);
  if (labels.length > 0) d.labels = [...labels];
  if (p.marks.length > 0) {
    d.marks = [...p.marks];
    marksInFileOrder(d);
  }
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

/** Puts in the diagram its groups, nodes and orders, lanes, columns, walls, notes and texts, each when it has any. */
function buildPlaces(p: Parsed, d: Diagram): void {
  if (p.groups.length > 0) d.groups = p.groups.map(buildGroup);
  if (p.nodes.length > 0) d.nodes = p.nodes.map(buildNode);
  const orders = buildOrders(p);
  if (orders.length > 0) d.orders = orders;
  if (p.lanes.length > 0) d.lanes = p.lanes.map(buildLane);
  if (p.columns.length > 0) d.columns = p.columns.map(buildColumn);
  if (p.walls.length > 0) d.walls = p.walls.map(buildWall);
  if (p.notes.length > 0) d.notes = p.notes.map(buildNote);
  if (p.texts.length > 0) d.texts = p.texts.map(buildText);
}

/**
 * The order across each layer's members, in the order of the layers: the order a parsed file gives where it lists a
 * text, and else the layer's nodes in the order they come.
 */
function buildOrders(p: Parsed): LayerOrder[] {
  return p.layers.flatMap((l) => {
    const stated = p.orders.find((o) => o.of === l.id)?.items;
    const items =
      stated ?? p.nodes.filter((n) => "layer" in n && n.layer === l.id).map((n) => n.id);
    return items.length === 0 ? [] : [{ of: l.id, items: [...items] }];
  });
}

/** The attributes the diagram's block may hold: anything else is refused (DESIGNS.md, "What `grafical` cannot fully read, it refuses"). */
export const DIAGRAM_ATTRS = ["format", "title", ...DIAGRAM_ATTRIBUTES.names];

/** The diagram's own block. */
export function writeDiagramBlock(d: Diagram): string[] {
  return [
    block("diagram", undefined, [
      ["format", String(d.format)],
      ["title", quote(d.title)],
      ...DIAGRAM_ATTRIBUTES.write(d),
    ]),
  ];
}

/** The diagram's block as the first fields of the plain object. */
export function readDiagramBlock(root: Block, out: Record<string, unknown>): void {
  take(root, { format: "format", title: "title" }, out);
  DIAGRAM_ATTRIBUTES.take(root, out);
}

/** The operations on the diagram, by name, as the command line takes them. */
export const DIAGRAM_OPS = {
  "diagram.set": one({ title: TEXT, ...DIAGRAM_ATTRIBUTES.words }),
};
